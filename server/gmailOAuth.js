import crypto from 'node:crypto';
import { db, getAppConfig, getUserSetting, seedUserWorkspace } from './db.js';
import { encryptSecret, decryptSecret } from './crypto.js';
import { parseBankEmail } from './parser.js';
import { getAppUrl } from './env.js';

const SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/gmail.readonly',
].join(' ');

// In-memory CSRF state store with 15-minute TTL (safe for multiple concurrent users!)
const pendingStates = new Map();

function pruneStates() {
  const now = Date.now();
  for (const [k, v] of pendingStates.entries()) {
    if (now - v.createdAt > 15 * 60 * 1000) pendingStates.delete(k);
  }
}

export function isGoogleOAuthConfigured() {
  return Boolean(getAppConfig('google_client_id', '') && getAppConfig('google_client_secret', ''));
}

export function getGoogleRedirectUri(req = null) {
  return `${getAppUrl(req)}/api/auth/google/callback`;
}

export function buildGoogleAuthUrl(req) {
  const clientId = getAppConfig('google_client_id', '').trim();
  const clientSecret = getAppConfig('google_client_secret', '').trim();
  if (!clientId || !clientSecret) {
    throw new Error(
      'Google OAuth belum dikonfigurasi oleh pemilik server (GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET).'
    );
  }

  pruneStates();
  const state = crypto.randomBytes(18).toString('hex');
  const redirectUri = getGoogleRedirectUri(req);
  pendingStates.set(state, { createdAt: Date.now(), redirectUri });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPES,
    access_type: 'offline',
    prompt: 'consent',
    include_granted_scopes: 'true',
    state,
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

/**
 * Handles Google OAuth callback, creates/updates user in SQLite, stores encrypted tokens, and returns user row.
 */
export async function handleGoogleCallback(req) {
  const { code, state, error } = req.query || {};
  if (error) {
    throw new Error(`Sign in dengan Google dibatalkan: ${error}`);
  }
  if (!code) {
    throw new Error('Kode otorisasi Google tidak ditemukan.');
  }

  const stateEntry = state ? pendingStates.get(String(state)) : null;
  if (!stateEntry) {
    throw new Error('Sesi login Google kedaluwarsa. Silakan klik "Sign in with Google" lagi.');
  }
  pendingStates.delete(String(state));

  const clientId = getAppConfig('google_client_id', '').trim();
  const clientSecret = getAppConfig('google_client_secret', '').trim();

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: String(code),
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: stateEntry.redirectUri,
      grant_type: 'authorization_code',
    }),
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.error_description || tokenData.error || 'Gagal menukar token Google OAuth.');
  }

  // Fetch user profile (sub, email, name, picture)
  const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  const profile = await userInfoRes.json();
  if (!userInfoRes.ok || !profile?.email) {
    throw new Error('Gagal mengambil profil akun Google.');
  }

  const expiryMs = Date.now() + Number(tokenData.expires_in || 3600) * 1000;
  const encAccess = encryptSecret(tokenData.access_token);
  const encRefresh = tokenData.refresh_token ? encryptSecret(tokenData.refresh_token) : null;

  // Upsert user by google_sub or email
  let user = db
    .prepare('SELECT * FROM users WHERE google_sub = ? OR email = ?')
    .get(profile.sub || '', profile.email.toLowerCase());

  if (!user) {
    const info = db
      .prepare(
        `INSERT INTO users (google_sub, email, name, avatar_url, is_demo_user, google_access_token, google_refresh_token, google_token_expiry)
         VALUES (?, ?, ?, ?, 0, ?, ?, ?)`
      )
      .run(
        profile.sub || null,
        profile.email.toLowerCase(),
        profile.name || profile.email.split('@')[0],
        profile.picture || '',
        encAccess,
        encRefresh || '',
        expiryMs
      );
    const userId = Number(info.lastInsertRowid);
    seedUserWorkspace(userId, profile.name || profile.email.split('@')[0]);
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
  } else {
    db.prepare(
      `UPDATE users
       SET google_sub = COALESCE(?, google_sub),
           name = ?,
           avatar_url = ?,
           is_demo_user = 0,
           google_access_token = ?,
           google_refresh_token = CASE WHEN ? IS NOT NULL THEN ? ELSE google_refresh_token END,
           google_token_expiry = ?,
           last_login_at = datetime('now')
       WHERE id = ?`
    ).run(
      profile.sub || null,
      profile.name || user.name,
      profile.picture || user.avatar_url,
      encAccess,
      encRefresh,
      encRefresh,
      expiryMs,
      user.id
    );
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
  }

  return user;
}

export function isUserGoogleConnected(userId) {
  const row = db.prepare('SELECT google_refresh_token FROM users WHERE id = ?').get(userId);
  return Boolean(row?.google_refresh_token && isGoogleOAuthConfigured());
}

export function disconnectUserGoogle(userId) {
  db.prepare(
    `UPDATE users SET google_access_token = '', google_refresh_token = '', google_token_expiry = 0 WHERE id = ?`
  ).run(userId);
}

async function getValidUserAccessToken(userId) {
  const user = db
    .prepare('SELECT google_access_token, google_refresh_token, google_token_expiry FROM users WHERE id = ?')
    .get(userId);

  if (!user) throw new Error('User tidak ditemukan.');

  const accessToken = decryptSecret(user.google_access_token);
  const refreshToken = decryptSecret(user.google_refresh_token);
  const expiry = Number(user.google_token_expiry || 0);

  if (accessToken && Date.now() < expiry - 120_000) {
    return accessToken;
  }

  if (!refreshToken) {
    throw new Error('Akses Gmail belum aktif. Silakan klik "Sign in with Google" lagi untuk memberi izin baca Gmail.');
  }

  const clientId = getAppConfig('google_client_id', '').trim();
  const clientSecret = getAppConfig('google_client_secret', '').trim();

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      client_id: clientId,
      client_secret: clientSecret,
      refresh_token: refreshToken,
      grant_type: 'refresh_token',
    }),
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || 'Token Google kedaluwarsa. Silakan login ulang dengan Google.');
  }

  const newExpiry = Date.now() + Number(data.expires_in || 3600) * 1000;
  db.prepare('UPDATE users SET google_access_token = ?, google_token_expiry = ? WHERE id = ?').run(
    encryptSecret(data.access_token),
    newExpiry,
    userId
  );

  return data.access_token;
}

function decodeBase64Url(str = '') {
  if (!str) return '';
  const b64 = str.replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(b64, 'base64').toString('utf8');
}

function extractBodyFromPayload(payload) {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) {
    return decodeBase64Url(payload.body.data);
  }
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) {
        return decodeBase64Url(part.body.data);
      }
      if (part.parts) {
        const nested = extractBodyFromPayload(part);
        if (nested) return nested;
      }
    }
    for (const part of payload.parts) {
      if (part.mimeType === 'text/html' && part.body?.data) {
        return decodeBase64Url(part.body.data)
          .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, ' ')
          .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, ' ')
          .replace(/<[^>]+>/g, '\n')
          .replace(/&nbsp;/g, ' ')
          .replace(/\n{3,}/g, '\n\n')
          .trim();
      }
    }
  }
  if (payload.body?.data) {
    return decodeBase64Url(payload.body.data)
      .replace(/<[^>]+>/g, '\n')
      .replace(/&nbsp;/g, ' ')
      .trim();
  }
  return '';
}

function getHeader(headers = [], name) {
  const h = headers.find((x) => x.name?.toLowerCase() === name.toLowerCase());
  return h?.value || '';
}

export async function syncUserGmailViaOAuth(userId, insertParsedTransaction, mode = 'gmail_oauth') {
  const startedAt = new Date().toISOString();
  const daysBack = Math.max(1, Math.min(365, Number(getUserSetting(userId, 'sync_days_back', '90')) || 90));
  let emailsScanned = 0;
  let newTransactions = 0;
  let duplicatesSkipped = 0;

  try {
    const token = await getValidUserAccessToken(userId);
    const query = `(from:jago.com OR from:bankmandiri.co.id OR subject:"Bank Jago" OR subject:"Livin") newer_than:${daysBack}d`;

    const messageIds = [];
    let pageToken = '';
    while (messageIds.length < 300) {
      const url = new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages');
      url.searchParams.set('q', query);
      url.searchParams.set('maxResults', '100');
      if (pageToken) url.searchParams.set('pageToken', pageToken);

      const listRes = await fetch(url, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const listData = await listRes.json();
      if (!listRes.ok) {
        throw new Error(listData?.error?.message || 'Gagal membaca daftar email dari Gmail API.');
      }

      if (Array.isArray(listData.messages)) {
        for (const m of listData.messages) messageIds.push(m.id);
      }
      if (!listData.nextPageToken) break;
      pageToken = listData.nextPageToken;
    }

    for (let i = 0; i < messageIds.length; i += 8) {
      const batch = messageIds.slice(i, i + 8);
      const fetched = await Promise.all(
        batch.map(async (id) => {
          const r = await fetch(
            `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(id)}?format=full`,
            { headers: { Authorization: `Bearer ${token}` } }
          );
          if (!r.ok) return null;
          return r.json();
        })
      );

      for (const msg of fetched) {
        if (!msg) continue;
        emailsScanned++;
        try {
          const headers = msg.payload?.headers || [];
          const from = getHeader(headers, 'From');
          const subject = getHeader(headers, 'Subject');
          const dateHdr = getHeader(headers, 'Date');
          const rfcMsgId = getHeader(headers, 'Message-ID') || `gmail-api-${msg.id}`;
          const bodyText = extractBodyFromPayload(msg.payload) || msg.snippet || '';
          const dateVal = msg.internalDate ? new Date(Number(msg.internalDate)) : dateHdr ? new Date(dateHdr) : new Date();

          const tx = await parseBankEmail(userId, {
            messageId: rfcMsgId,
            from,
            subject,
            text: bodyText,
            date: dateVal,
          });

          if (tx) {
            const res = insertParsedTransaction(userId, tx);
            if (res.inserted) newTransactions++;
            else if (res.duplicate) duplicatesSkipped++;
          }
        } catch {
          // Skip malformed message
        }
      }
    }

    const message =
      newTransactions > 0
        ? `Gmail Sync selesai! Memindai ${emailsScanned} email bank dan menambahkan ${newTransactions} transaksi baru.`
        : `Memindai ${emailsScanned} email bank. Semua transaksi kamu sudah up-to-date (${duplicatesSkipped} sudah tercatat).`;

    db.prepare(`
      INSERT INTO sync_logs (user_id, mode, status, emails_scanned, new_transactions, duplicates_skipped, message, started_at, finished_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(userId, mode, 'success', emailsScanned, newTransactions, duplicatesSkipped, message, startedAt, new Date().toISOString());

    return {
      ok: true,
      emails_scanned: emailsScanned,
      new_transactions: newTransactions,
      duplicates_skipped: duplicatesSkipped,
      message,
    };
  } catch (err) {
    const message = err?.message || 'Gagal sinkronisasi via Gmail API.';
    db.prepare(`
      INSERT INTO sync_logs (user_id, mode, status, emails_scanned, new_transactions, duplicates_skipped, message, started_at, finished_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(userId, mode, 'error', emailsScanned, newTransactions, duplicatesSkipped, message, startedAt, new Date().toISOString());
    return { ok: false, message };
  }
}
