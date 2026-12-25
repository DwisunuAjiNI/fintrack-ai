import crypto from 'node:crypto';
import { queryOne, execute, getAppConfig, getUserSetting, seedUserWorkspace } from './db.js';
import { encryptSecret, decryptSecret } from './crypto.js';
import { parseBankEmail } from './parser.js';
import { getAppUrl } from './env.js';

// 1-click Google Sign-In + Read-Only Gmail access for automatic bank email tracking
const SCOPES = [
  'openid',
  'email',
  'profile',
  'https://www.googleapis.com/auth/gmail.readonly',
].join(' ');

/**
 * Stateless signed OAuth state token (HMAC-SHA256) so it works seamlessly across Vercel serverless instances!
 */
function signOAuthState(payload) {
  const secret = process.env.ENCRYPTION_KEY || process.env.GOOGLE_CLIENT_SECRET || 'fintrack-oauth-state-secret';
  const data = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  return `${data}.${sig}`;
}

function verifyOAuthState(stateStr) {
  if (!stateStr || !stateStr.includes('.')) return null;
  const [data, sig] = stateStr.split('.');
  const secret = process.env.ENCRYPTION_KEY || process.env.GOOGLE_CLIENT_SECRET || 'fintrack-oauth-state-secret';
  const expected = crypto.createHmac('sha256', secret).update(data).digest('base64url');
  if (sig !== expected) return null;
  try {
    const payload = JSON.parse(Buffer.from(data, 'base64url').toString('utf8'));
    if (Date.now() - Number(payload.ts || 0) > 15 * 60 * 1000) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function isGoogleOAuthConfigured() {
  const [id, secret] = await Promise.all([
    getAppConfig('google_client_id', ''),
    getAppConfig('google_client_secret', ''),
  ]);
  return Boolean(id && secret);
}

export function getGoogleRedirectUri(req = null) {
  return `${getAppUrl(req)}/api/auth/google/callback`;
}

export async function buildGoogleAuthUrl(req) {
  const clientId = (await getAppConfig('google_client_id', '')).trim();
  const clientSecret = (await getAppConfig('google_client_secret', '')).trim();
  if (!clientId || !clientSecret) {
    throw new Error('Google OAuth belum dikonfigurasi (GOOGLE_CLIENT_ID & GOOGLE_CLIENT_SECRET).');
  }

  const redirectUri = getGoogleRedirectUri(req);
  const platform = req.query?.platform === 'android' ? 'android' : 'web';
  const state = signOAuthState({ redirectUri, platform, ts: Date.now(), nonce: crypto.randomBytes(8).toString('hex') });

  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: SCOPES,
    access_type: 'offline',
    include_granted_scopes: 'true',
    prompt: 'consent select_account',
    state,
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

export async function handleGoogleCallback(req) {
  const { code, state, error } = req.query || {};
  if (error) throw new Error(`Sign in dengan Google dibatalkan: ${error}`);
  if (!code) throw new Error('Kode otorisasi Google tidak ditemukan.');

  const verified = verifyOAuthState(String(state || ''));
  if (!verified?.redirectUri) {
    throw new Error('Sesi login Google kedaluwarsa. Silakan klik "Sign in with Google" lagi.');
  }

  const clientId = (await getAppConfig('google_client_id', '')).trim();
  const clientSecret = (await getAppConfig('google_client_secret', '')).trim();

  const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      code: String(code),
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: verified.redirectUri,
      grant_type: 'authorization_code',
    }),
  });

  const tokenData = await tokenRes.json();
  if (!tokenRes.ok || !tokenData.access_token) {
    throw new Error(tokenData.error_description || tokenData.error || 'Gagal menukar token Google OAuth.');
  }

  const userInfoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
  });
  const profile = await userInfoRes.json();
  if (!userInfoRes.ok || !profile?.email) {
    throw new Error('Gagal mengambil profil akun Google.');
  }

  const now = new Date().toISOString();
  const expiryMs = Date.now() + Number(tokenData.expires_in || 3600) * 1000;
  const encAccess = encryptSecret(tokenData.access_token);
  const encRefresh = tokenData.refresh_token ? encryptSecret(tokenData.refresh_token) : null;

  let user = await queryOne('SELECT * FROM users WHERE google_sub = ? OR email = ?', [
    profile.sub || '',
    profile.email.toLowerCase(),
  ]);

  if (!user) {
    const info = await execute(
      `INSERT INTO users (google_sub, email, name, avatar_url, is_demo_user, google_access_token, google_refresh_token, google_token_expiry, created_at, last_login_at)
       VALUES (?, ?, ?, ?, 0, ?, ?, ?, ?, ?) RETURNING id`,
      [
        profile.sub || null,
        profile.email.toLowerCase(),
        profile.name || profile.email.split('@')[0],
        profile.picture || '',
        encAccess,
        encRefresh || '',
        expiryMs,
        now,
        now,
      ]
    );
    const userId = Number(info.lastInsertRowid);
    await seedUserWorkspace(userId, profile.name || profile.email.split('@')[0]);
    user = await queryOne('SELECT * FROM users WHERE id = ?', [userId]);
  } else {
    const nextRefresh = encRefresh || user.google_refresh_token || '';
    await execute(
      `UPDATE users
       SET google_sub = COALESCE(?, google_sub),
           name = ?,
           avatar_url = ?,
           is_demo_user = 0,
           google_access_token = ?,
           google_refresh_token = ?,
           google_token_expiry = ?,
           last_login_at = ?
       WHERE id = ?`,
      [
        profile.sub || user.google_sub || null,
        profile.name || user.name,
        profile.picture || user.avatar_url,
        encAccess,
        nextRefresh,
        expiryMs,
        now,
        user.id,
      ]
    );
    user = await queryOne('SELECT * FROM users WHERE id = ?', [user.id]);
  }

  return { user, platform: verified.platform || 'web' };
}

export async function isUserGoogleConnected(userId) {
  const row = await queryOne('SELECT google_refresh_token FROM users WHERE id = ?', [userId]);
  return Boolean(row?.google_refresh_token && (await isGoogleOAuthConfigured()));
}

export async function disconnectUserGoogle(userId) {
  await execute(
    `UPDATE users SET google_access_token = '', google_refresh_token = '', google_token_expiry = 0 WHERE id = ?`,
    [userId]
  );
}

async function getValidUserAccessToken(userId) {
  const user = await queryOne(
    'SELECT google_access_token, google_refresh_token, google_token_expiry FROM users WHERE id = ?',
    [userId]
  );
  if (!user) throw new Error('User tidak ditemukan.');

  const accessToken = decryptSecret(user.google_access_token);
  const refreshToken = decryptSecret(user.google_refresh_token);
  const expiry = Number(user.google_token_expiry || 0);

  if (accessToken && Date.now() < expiry - 120_000) return accessToken;
  if (!refreshToken) throw new Error('Akses Gmail belum aktif. Silakan klik "Sign in with Google" lagi.');

  const clientId = (await getAppConfig('google_client_id', '')).trim();
  const clientSecret = (await getAppConfig('google_client_secret', '')).trim();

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
  await execute('UPDATE users SET google_access_token = ?, google_token_expiry = ? WHERE id = ?', [
    encryptSecret(data.access_token),
    newExpiry,
    userId,
  ]);
  return data.access_token;
}

function decodeBase64Url(str = '') {
  if (!str) return '';
  return Buffer.from(str.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8');
}

function extractBodyFromPayload(payload) {
  if (!payload) return '';
  if (payload.mimeType === 'text/plain' && payload.body?.data) return decodeBase64Url(payload.body.data);
  if (Array.isArray(payload.parts)) {
    for (const part of payload.parts) {
      if (part.mimeType === 'text/plain' && part.body?.data) return decodeBase64Url(part.body.data);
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
    return decodeBase64Url(payload.body.data).replace(/<[^>]+>/g, '\n').replace(/&nbsp;/g, ' ').trim();
  }
  return '';
}

function getHeader(headers = [], name) {
  const h = headers.find((x) => x.name?.toLowerCase() === name.toLowerCase());
  return h?.value || '';
}

export async function syncUserGmailViaOAuth(userId, insertParsedTransaction, mode = 'gmail_oauth') {
  const startedAt = new Date().toISOString();
  const daysBack = Math.max(1, Math.min(365, Number(await getUserSetting(userId, 'sync_days_back', '90')) || 90));
  let emailsScanned = 0;
  let newTransactions = 0;
  let duplicatesSkipped = 0;

  try {
    const token = await getValidUserAccessToken(userId);
    const query = `(from:jago.com OR from:bankmandiri.co.id OR from:mandiri OR from:bca.co.id OR from:btn.co.id OR from:bri.co.id OR from:bni.co.id OR from:bankbsi.co.id OR subject:"Bank Jago" OR subject:"Livin" OR subject:"Mandiri" OR subject:"BCA" OR subject:"myBCA" OR subject:"BTN" OR subject:"BRImo" OR subject:"wondr" OR subject:"BYOND") newer_than:${daysBack}d`;

    const messageIds = [];
    let pageToken = '';
    while (messageIds.length < 300) {
      const url = new URL('https://gmail.googleapis.com/gmail/v1/users/me/messages');
      url.searchParams.set('q', query);
      url.searchParams.set('maxResults', '100');
      if (pageToken) url.searchParams.set('pageToken', pageToken);

      const listRes = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const listData = await listRes.json();
      if (!listRes.ok) throw new Error(listData?.error?.message || 'Gagal membaca daftar email dari Gmail API.');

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
          return r.ok ? r.json() : null;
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

          const tx = await parseBankEmail(userId, { messageId: rfcMsgId, from, subject, text: bodyText, date: dateVal });
          if (tx) {
            const res = await insertParsedTransaction(userId, tx);
            if (res.inserted) newTransactions++;
            else if (res.duplicate) duplicatesSkipped++;
          }
        } catch {
          // skip malformed
        }
      }
    }

    const message =
      newTransactions > 0
        ? `Gmail Sync selesai! Memindai ${emailsScanned} email bank dan menambahkan ${newTransactions} transaksi baru.`
        : `Memindai ${emailsScanned} email bank. Semua transaksi kamu sudah up-to-date (${duplicatesSkipped} sudah tercatat).`;

    await execute(
      `INSERT INTO sync_logs (user_id, mode, status, emails_scanned, new_transactions, duplicates_skipped, message, started_at, finished_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, mode, 'success', emailsScanned, newTransactions, duplicatesSkipped, message, startedAt, new Date().toISOString()]
    );

    return { ok: true, emails_scanned: emailsScanned, new_transactions: newTransactions, duplicates_skipped: duplicatesSkipped, message };
  } catch (err) {
    const message = err?.message || 'Gagal sinkronisasi via Gmail API.';
    await execute(
      `INSERT INTO sync_logs (user_id, mode, status, emails_scanned, new_transactions, duplicates_skipped, message, started_at, finished_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userId, mode, 'error', emailsScanned, newTransactions, duplicatesSkipped, message, startedAt, new Date().toISOString()]
    );
    return { ok: false, message };
  }
}
