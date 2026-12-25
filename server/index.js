import './env.js';
import crypto from 'node:crypto';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getAppUrl } from './env.js';
import {
  queryOne,
  queryAll,
  execute,
  ensureDatabaseReady,
  ensureDefaultBanksForUser,
  getAllUserSettingsPublic,
  getUserSetting,
  setUserSetting,
  setAppConfig,
  DB_ENGINE,
  DB_PATH,
} from './db.js';
import {
  getUserFromRequest,
  requireAuth,
  createSession,
  setSessionCookie,
  clearSessionCookie,
  createDemoGuestUser,
} from './auth.js';
import { getDashboardData } from './analytics.js';
import { generateAgentInsights, askFinanceAgent } from './aiAgent.js';
import { buildDedupeHash, parseBankEmail, parsePushNotification } from './parser.js';
import {
  syncGmailForUser,
  syncAllConnectedUsers,
  testGmailConnection,
  runDemoGmailSync,
  insertParsedTransaction,
  isUserSyncRunning,
  startAutoSyncScheduler,
} from './gmailSync.js';
import {
  buildGoogleAuthUrl,
  handleGoogleCallback,
  disconnectUserGoogle,
  isGoogleOAuthConfigured,
  getGoogleRedirectUri,
} from './gmailOAuth.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DIST_DIR = path.join(__dirname, '..', 'dist');
const PORT = Number(process.env.PORT) || 3456;

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));

// Ensure DB schema is ready on every cold start (essential for Vercel Serverless)
app.use(async (req, res, next) => {
  try {
    await ensureDatabaseReady();
    next();
  } catch (err) {
    console.error('DB init error:', err);
    res.status(500).json({
      error: `Database belum siap (${DB_ENGINE}): ${err.message}. Pastikan Postgres/Database sudah dihubungkan di Vercel Storage.`,
    });
  }
});

// Health check
app.get('/api/health', async (req, res) => {
  res.json({
    ok: true,
    multi_user: true,
    db_engine: DB_ENGINE,
    google_oauth_ready: await isGoogleOAuthConfigured(),
    time: new Date().toISOString(),
  });
});

// Vercel Cron endpoint for background Gmail auto-sync
app.get('/api/cron/sync', async (req, res) => {
  try {
    const cronSecret = process.env.CRON_SECRET;
    if (cronSecret && req.headers.authorization !== `Bearer ${cronSecret}`) {
      return res.status(401).json({ error: 'Unauthorized' });
    }
    const results = await syncAllConnectedUsers();
    res.json({ ok: true, synced_users: results.length, results });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
});

// ============================================================
// PUBLIC AUTH & OAUTH ROUTES
// ============================================================

app.get('/api/auth/me', async (req, res) => {
  try {
    const [user, oauthReady] = await Promise.all([getUserFromRequest(req), isGoogleOAuthConfigured()]);
    res.json({
      authenticated: Boolean(user),
      user,
      google_oauth_ready: oauthReady,
      db_engine: DB_ENGINE,
      redirect_uri: getGoogleRedirectUri(req),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/google/upload-json', async (req, res) => {
  try {
    const isLocal = String(req.get('host') || '').includes('localhost') || String(req.get('host') || '').includes('127.0.0.1');
    if ((await isGoogleOAuthConfigured()) && !isLocal) {
      return res.status(403).json({ ok: false, message: 'OAuth sudah dikonfigurasi melalui server environment.' });
    }
    const raw = req.body?.json;
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const creds = parsed?.web || parsed?.installed || parsed;
    if (!creds?.client_id || !creds?.client_secret) {
      return res.status(400).json({
        ok: false,
        message: 'File JSON tidak valid. Pastikan itu file OAuth Client JSON dari Google Cloud Console.',
      });
    }
    await setAppConfig('google_client_id', String(creds.client_id).trim());
    await setAppConfig('google_client_secret', String(creds.client_secret).trim());
    res.json({
      ok: true,
      message: 'Google OAuth berhasil diaktifkan! Sekarang semua pengguna tinggal klik "Sign in with Google".',
    });
  } catch {
    res.status(400).json({ ok: false, message: 'Gagal membaca file JSON.' });
  }
});

app.get('/api/auth/google/start', async (req, res) => {
  try {
    const authUrl = await buildGoogleAuthUrl(req);
    res.redirect(authUrl);
  } catch (err) {
    res.redirect(`/?auth_error=${encodeURIComponent(err.message)}`);
  }
});

app.get('/api/auth/google/callback', async (req, res) => {
  try {
    const { user, platform } = await handleGoogleCallback(req);
    const session = await createSession(user.id);
    if (platform === 'android') {
      const webhookToken = await getOrCreateWebhookToken(user.id);
      const deepLink = `fintrack://auth?session=${encodeURIComponent(session.token)}&webhook_token=${encodeURIComponent(webhookToken)}`;
      return res.type('html').send(`<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Kembali ke FinTrack AI...</title>
<meta http-equiv="refresh" content="0;url=${deepLink}">
<style>body{font-family:-apple-system,sans-serif;display:flex;min-height:100vh;align-items:center;justify-content:center;background:#f2f2f7;margin:0;padding:24px;text-align:center}.btn{display:inline-block;margin-top:16px;padding:14px 24px;background:#007aff;color:#fff;text-decoration:none;border-radius:16px;font-weight:700}</style>
</head><body><div><h2>Login Berhasil!</h2><p>Membuka kembali aplikasi FinTrack AI...</p><a class="btn" href="${deepLink}">Buka FinTrack AI</a></div>
<script>window.location.href=${JSON.stringify(deepLink)};</script></body></html>`);
    }
    setSessionCookie(res, req, session.token);
    res.redirect('/?google_auth=success');
  } catch (err) {
    res.redirect(`/?auth_error=${encodeURIComponent(err.message)}`);
  }
});

// Exchanges the deep-linked session token inside the Android WebView to set the HttpOnly cookie
app.get('/api/auth/android-session', async (req, res) => {
  try {
    const token = String(req.query.session || '').trim();
    if (!token) return res.redirect('/?auth_error=Token+sesi+tidak+ditemukan');
    const row = await queryOne('SELECT token, expires_at FROM sessions WHERE token = ?', [token]);
    if (!row || new Date(row.expires_at).getTime() < Date.now()) {
      return res.redirect('/?auth_error=Sesi+login+sudah+kedaluwarsa');
    }
    setSessionCookie(res, req, row.token);
    res.redirect('/?google_auth=success');
  } catch (err) {
    res.redirect(`/?auth_error=${encodeURIComponent(err.message)}`);
  }
});

app.post('/api/auth/demo', async (req, res) => {
  try {
    const user = await createDemoGuestUser();
    await runDemoGmailSync(user.id);
    const session = await createSession(user.id);
    setSessionCookie(res, req, session.token);
    res.json({ ok: true, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  await clearSessionCookie(res, req);
  res.json({ ok: true });
});

app.post('/api/auth/google/disconnect', requireAuth, async (req, res) => {
  await disconnectUserGoogle(req.user.id);
  res.json({ ok: true, message: 'Akses Gmail Google diputuskan.' });
});

// Privacy Policy & Terms (Google OAuth Verification & Limited Use Compliant)
app.get('/privacy', (req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Privacy Policy — FinTrack</title>
<style>body{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;max-width:740px;margin:48px auto;padding:0 20px;color:#1c1c1e;line-height:1.65;background:#f2f2f7}.card{background:#fff;padding:32px;border-radius:24px;box-shadow:0 4px 20px rgba(0,0,0,.05)}h1,h2{margin-top:0}a{color:#7C5CFA}</style>
</head><body><div class="card">
<h1>Privacy Policy — FinTrack</h1>
<p>FinTrack respects your financial privacy and is committed to protecting your personal data.</p>
<ul>
<li><strong>Read-Only Gmail Access (<code>gmail.readonly</code>):</strong> FinTrack requests read-only access solely to scan banking transaction notification emails (such as Bank Jago, Livin' by Mandiri, BCA, BTN, BRI, BNI, and BSI) and automatically record your personal income and expenses. We never send, modify, or delete any emails.</li>
<li><strong>Data Isolation &amp; Encryption:</strong> Every user workspace is strictly isolated. Google OAuth tokens are encrypted at rest using AES-256-GCM.</li>
<li><strong>No Sale of Data &amp; No AI Model Training:</strong> Your financial and Gmail data is never sold, shared with third parties for advertising, or used to develop, improve, or train generalized AI/ML models.</li>
<li><strong>Full Control &amp; Revocation:</strong> You may disconnect your Google account or delete your data at any time from Settings or your Google Account permissions page.</li>
</ul>
<h2>Google API Services User Data Policy (Limited Use Disclosure)</h2>
<p>FinTrack's use and transfer to any other app of information received from Google APIs will adhere to the <a href="https://developers.google.com/terms/api-services-user-data-policy" target="_blank" rel="noreferrer">Google API Services User Data Policy</a>, including the Limited Use requirements.</p>
<p><a href="/">← Back to FinTrack</a></p>
</div></body></html>`);
});

app.get('/terms', (req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Terms of Service — FinTrack</title>
<style>body{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;max-width:740px;margin:48px auto;padding:0 20px;color:#1c1c1e;line-height:1.65;background:#f2f2f7}.card{background:#fff;padding:32px;border-radius:24px;box-shadow:0 4px 20px rgba(0,0,0,.05)}h1{margin-top:0}a{color:#7C5CFA}</style>
</head><body><div class="card">
<h1>Terms of Service — FinTrack</h1>
<p>FinTrack is a personal finance tracking and budgeting tool that parses bank transaction notifications to help you monitor your cashflow and spending limits.</p>
<p>AI insights and summaries are provided for personal informational purposes only and do not constitute official financial, investment, or tax advice.</p>
<p><a href="/">← Back to FinTrack</a></p>
</div></body></html>`);
});

// ============================================================
// PHONE NOTIFICATION WEBHOOK (MacroDroid / Tasker / iOS Shortcuts)
// ============================================================

async function getOrCreateWebhookToken(userId) {
  let token = await getUserSetting(userId, 'webhook_token', '');
  if (!token) {
    token = crypto.randomBytes(20).toString('hex');
    await setUserSetting(userId, 'webhook_token', token);
  }
  return token;
}

app.get('/api/webhook/config', requireAuth, async (req, res) => {
  try {
    const token = await getOrCreateWebhookToken(req.user.id);
    const baseUrl = getAppUrl(req);
    res.json({
      webhook_token: token,
      webhook_url: `${baseUrl}/api/webhook/notify?token=${token}`,
      macrodroid_body: '{"app":"{not_app_name}","title":"{not_title}","text":"{notification}"}',
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/webhook/regenerate', requireAuth, async (req, res) => {
  try {
    const token = crypto.randomBytes(20).toString('hex');
    await setUserSetting(req.user.id, 'webhook_token', token);
    const baseUrl = getAppUrl(req);
    res.json({
      ok: true,
      webhook_token: token,
      webhook_url: `${baseUrl}/api/webhook/notify?token=${token}`,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/webhook/test', requireAuth, async (req, res) => {
  try {
    const {
      app: appName = "Livin' by Mandiri",
      title = 'Dana Masuk',
      text = 'Anda menerima dana sebesar Rp 500.000 dari Transfer Masuk Livin ke rekening Anda.',
    } = req.body || {};

    const parsed = await parsePushNotification(req.user.id, { app: appName, title, text });
    if (!parsed) {
      return res.status(400).json({
        ok: false,
        message: "Notifikasi tidak dikenali sebagai transaksi Bank Jago atau Livin' by Mandiri (pastikan memuat nama bank & nominal Rp).",
      });
    }
    const inserted = await insertParsedTransaction(req.user.id, parsed);
    await execute(
      `INSERT INTO sync_logs (user_id, mode, status, emails_scanned, new_transactions, duplicates_skipped, message, started_at, finished_at)
       VALUES (?, 'phone_webhook', 'success', 1, ?, ?, ?, ?, ?)`,
      [
        req.user.id,
        inserted.inserted ? 1 : 0,
        inserted.duplicate ? 1 : 0,
        `Notifikasi HP (${parsed.bank_source}): ${parsed.merchant} — Rp ${parsed.amount.toLocaleString('id-ID')}`,
        new Date().toISOString(),
        new Date().toISOString(),
      ]
    );
    res.json({ ok: true, inserted: inserted.inserted, duplicate: inserted.duplicate || false, transaction: parsed });
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

// Public endpoint called by MacroDroid / Tasker on the user's phone (authenticated via per-user secret token)
async function handlePhoneWebhook(req, res) {
  try {
    const token = String(
      req.query.token || req.headers['x-webhook-token'] || req.body?.token || ''
    ).trim();

    if (!token) {
      return res.status(401).json({ ok: false, error: 'Token webhook tidak ditemukan.' });
    }

    const owner = await queryOne(
      "SELECT user_id FROM user_settings WHERE key = 'webhook_token' AND value = ?",
      [token]
    );
    if (!owner?.user_id) {
      return res.status(401).json({ ok: false, error: 'Token webhook tidak valid.' });
    }

    const userId = Number(owner.user_id);
    const appName = req.body?.app || req.query.app || '';
    const title = req.body?.title || req.query.title || '';
    const text = req.body?.text || req.body?.notification || req.body?.body || req.query.text || '';

    if (!title && !text) {
      return res.status(400).json({ ok: false, error: 'Isi notifikasi kosong.' });
    }

    await ensureDefaultBanksForUser(userId);
    const parsed = await parsePushNotification(userId, { app: appName, title, text });
    if (!parsed) {
      return res.json({
        ok: true,
        ignored: true,
        message: 'Notifikasi diabaikan (bukan notifikasi nominal transaksi Bank Jago / Livin).',
      });
    }

    const inserted = await insertParsedTransaction(userId, parsed);
    const now = new Date().toISOString();
    await execute(
      `INSERT INTO sync_logs (user_id, mode, status, emails_scanned, new_transactions, duplicates_skipped, message, started_at, finished_at)
       VALUES (?, 'phone_webhook', 'success', 1, ?, ?, ?, ?, ?)`,
      [
        userId,
        inserted.inserted ? 1 : 0,
        inserted.duplicate ? 1 : 0,
        `Notifikasi HP (${parsed.bank_source}): ${parsed.type === 'income' ? '+' : '-'}Rp ${parsed.amount.toLocaleString('id-ID')} · ${parsed.merchant}`,
        now,
        now,
      ]
    );

    res.json({
      ok: true,
      inserted: inserted.inserted,
      duplicate: inserted.duplicate || false,
      bank_source: parsed.bank_source,
      type: parsed.type,
      amount: parsed.amount,
      merchant: parsed.merchant,
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err.message });
  }
}

app.post('/api/webhook/notify', handlePhoneWebhook);
app.get('/api/webhook/notify', handlePhoneWebhook);

// ============================================================
// PROTECTED PER-USER API ROUTES
// ============================================================

app.get('/api/dashboard', requireAuth, async (req, res) => {
  try {
    const period = ['day', 'week', 'month', 'year'].includes(req.query.period) ? req.query.period : 'month';
    const date = req.query.date || null;
    const accountId = req.query.account || 'all';
    res.json(await getDashboardData(req.user.id, { period, date, accountId }));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/insights', requireAuth, async (req, res) => {
  try {
    const period = ['day', 'week', 'month', 'year'].includes(req.query.period) ? req.query.period : 'month';
    const date = req.query.date || null;
    res.json({ insights: await generateAgentInsights(req.user.id, period, date) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/transactions', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      search = '',
      account = 'all',
      type = 'all',
      category = 'all',
      allocation = 'all',
      startDate = '',
      endDate = '',
      limit = '100',
      offset = '0',
    } = req.query;

    const where = ['t.user_id = ?'];
    const params = [userId];

    if (search.trim()) {
      where.push(
        '(LOWER(t.merchant) LIKE LOWER(?) OR LOWER(t.description) LIKE LOWER(?) OR LOWER(t.raw_email_subject) LIKE LOWER(?) OR LOWER(t.pocket_name) LIKE LOWER(?))'
      );
      const like = `%${search.trim()}%`;
      params.push(like, like, like, like);
    }
    if (account !== 'all') {
      where.push('t.account_id = ?');
      params.push(account);
    }
    if (type !== 'all') {
      where.push('t.type = ?');
      params.push(type);
    }
    if (category !== 'all') {
      where.push('t.category_id = ?');
      params.push(category);
    }
    if (allocation !== 'all') {
      where.push('t.allocation_group = ?');
      params.push(allocation);
    }
    if (startDate) {
      where.push('t.occurred_at >= ?');
      params.push(new Date(`${startDate}T00:00:00`).toISOString());
    }
    if (endDate) {
      where.push('t.occurred_at <= ?');
      params.push(new Date(`${endDate}T23:59:59.999`).toISOString());
    }

    const whereClause = `WHERE ${where.join(' AND ')}`;
    const lim = Math.min(500, Math.max(1, Number(limit) || 100));
    const off = Math.max(0, Number(offset) || 0);

    const [rows, totals] = await Promise.all([
      queryAll(
        `SELECT t.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color,
                a.name AS account_name, a.color AS account_color
         FROM transactions t
         JOIN categories c ON c.user_id = t.user_id AND c.id = t.category_id
         JOIN accounts a ON a.user_id = t.user_id AND a.id = t.account_id
         ${whereClause}
         ORDER BY t.occurred_at DESC
         LIMIT ? OFFSET ?`,
        [...params, lim, off]
      ),
      queryOne(
        `SELECT
           COUNT(*) AS total_count,
           COALESCE(SUM(CASE WHEN t.type='income' THEN t.amount ELSE 0 END), 0) AS total_income,
           COALESCE(SUM(CASE WHEN t.type='expense' THEN t.amount ELSE 0 END), 0) AS total_expense
         FROM transactions t ${whereClause}`,
        params
      ),
    ]);

    res.json({
      transactions: rows.map((r) => ({ ...r, amount: Number(r.amount || 0) })),
      summary: {
        total_count: Number(totals?.total_count || 0),
        total_income: Number(totals?.total_income || 0),
        total_expense: Number(totals?.total_expense || 0),
      },
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/transactions', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const {
      account_id = 'bank_jago',
      type = 'expense',
      amount,
      merchant,
      description = '',
      category_id,
      payment_method = 'Manual',
      pocket_name = '',
      occurred_at,
    } = req.body || {};

    const numAmount = Math.round(Number(amount));
    if (!Number.isFinite(numAmount) || numAmount <= 0) return res.status(400).json({ error: 'Nominal harus lebih besar dari 0.' });
    if (!merchant || !String(merchant).trim()) return res.status(400).json({ error: 'Nama merchant/keterangan wajib diisi.' });

    const account = await queryOne('SELECT * FROM accounts WHERE user_id = ? AND id = ?', [userId, account_id]);
    if (!account) return res.status(400).json({ error: 'Akun tidak ditemukan.' });

    const catId = category_id || (type === 'income' ? 'other_income' : type === 'transfer' ? 'internal_transfer' : 'other_expense');
    const cat = await queryOne('SELECT * FROM categories WHERE user_id = ? AND id = ?', [userId, catId]);
    if (!cat) return res.status(400).json({ error: 'Kategori tidak ditemukan.' });

    const isoDate = occurred_at ? new Date(occurred_at).toISOString() : new Date().toISOString();
    const tx = {
      gmail_message_id: null,
      dedupe_hash: `${buildDedupeHash({ account_id, type, amount: numAmount, merchant, occurred_at: isoDate })}-${Date.now()}`,
      account_id,
      bank_source: account.name,
      type,
      amount: numAmount,
      admin_fee: 0,
      merchant: String(merchant).trim().slice(0, 80),
      description: String(description || '').trim().slice(0, 240),
      category_id: cat.id,
      allocation_group: cat.allocation_group,
      payment_method,
      pocket_name,
      occurred_at: isoDate,
      raw_email_from: '',
      raw_email_subject: '',
      raw_email_snippet: '',
      ai_confidence: 1.0,
      is_manual: 1,
      is_demo: 0,
    };

    const result = await insertParsedTransaction(userId, tx);
    res.status(201).json({ ok: true, id: result.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/transactions/:id', requireAuth, async (req, res) => {
  try {
    const userId = req.user.id;
    const id = Number(req.params.id);
    const existing = await queryOne('SELECT * FROM transactions WHERE user_id = ? AND id = ?', [userId, id]);
    if (!existing) return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });

    const {
      category_id = existing.category_id,
      merchant = existing.merchant,
      description = existing.description,
      amount = existing.amount,
      type = existing.type,
      account_id = existing.account_id,
      occurred_at = existing.occurred_at,
      learn_rule = false,
    } = req.body || {};

    const cat = await queryOne('SELECT * FROM categories WHERE user_id = ? AND id = ?', [userId, category_id]);
    if (!cat) return res.status(400).json({ error: 'Kategori tidak valid.' });

    const acc = await queryOne('SELECT * FROM accounts WHERE user_id = ? AND id = ?', [userId, account_id]);
    if (!acc) return res.status(400).json({ error: 'Rekening tidak valid.' });

    const now = new Date().toISOString();
    await execute(
      `UPDATE transactions
       SET category_id = ?, allocation_group = ?, merchant = ?, description = ?,
           amount = ?, type = ?, account_id = ?, bank_source = ?, occurred_at = ?, updated_at = ?
       WHERE user_id = ? AND id = ?`,
      [cat.id, cat.allocation_group, String(merchant).trim(), String(description || '').trim(), Math.round(Number(amount)), type, acc.id, acc.name, new Date(occurred_at).toISOString(), now, userId, id]
    );

    if (learn_rule && String(merchant).trim().length >= 3) {
      const kw = String(merchant).trim().toLowerCase().slice(0, 40);
      await execute(
        `INSERT INTO merchant_rules (user_id, keyword, category_id, allocation_group, created_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(user_id, keyword) DO UPDATE SET category_id = excluded.category_id, allocation_group = excluded.allocation_group`,
        [userId, kw, cat.id, cat.allocation_group, now]
      );
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/transactions/:id', requireAuth, async (req, res) => {
  await execute('DELETE FROM transactions WHERE user_id = ? AND id = ?', [req.user.id, Number(req.params.id)]);
  res.json({ ok: true });
});

app.get('/api/accounts', requireAuth, async (req, res) => {
  await ensureDefaultBanksForUser(req.user.id);
  const rows = await queryAll('SELECT * FROM accounts WHERE user_id = ? ORDER BY id', [req.user.id]);
  res.json({ accounts: rows.map((r) => ({ ...r, initial_balance: Number(r.initial_balance || 0) })) });
});

app.patch('/api/accounts/:id', requireAuth, async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM accounts WHERE user_id = ? AND id = ?', [userId, id]);
  if (!existing) return res.status(404).json({ error: 'Akun tidak ditemukan.' });

  const initialBalance = req.body.initial_balance !== undefined ? Number(req.body.initial_balance) : existing.initial_balance;
  const hint = req.body.account_number_hint !== undefined ? String(req.body.account_number_hint) : existing.account_number_hint;

  await execute('UPDATE accounts SET initial_balance = ?, account_number_hint = ? WHERE user_id = ? AND id = ?', [
    Number.isFinite(initialBalance) ? initialBalance : 0,
    hint.slice(0, 60),
    userId,
    id,
  ]);
  res.json({ ok: true });
});

app.get('/api/categories', requireAuth, async (req, res) => {
  const categories = await queryAll('SELECT * FROM categories WHERE user_id = ? ORDER BY sort_order ASC', [req.user.id]);
  res.json({ categories: categories.map((c) => ({ ...c, monthly_budget: Number(c.monthly_budget || 0) })) });
});

app.patch('/api/categories/:id', requireAuth, async (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;
  const existing = await queryOne('SELECT * FROM categories WHERE user_id = ? AND id = ?', [userId, id]);
  if (!existing) return res.status(404).json({ error: 'Kategori tidak ditemukan.' });

  const budget = req.body.monthly_budget !== undefined ? Math.max(0, Math.round(Number(req.body.monthly_budget) || 0)) : existing.monthly_budget;
  const group = ['needs', 'wants', 'savings', 'income', 'transfer'].includes(req.body.allocation_group)
    ? req.body.allocation_group
    : existing.allocation_group;

  await execute('UPDATE categories SET monthly_budget = ?, allocation_group = ? WHERE user_id = ? AND id = ?', [
    budget,
    group,
    userId,
    id,
  ]);
  if (group !== existing.allocation_group) {
    await execute('UPDATE transactions SET allocation_group = ? WHERE user_id = ? AND category_id = ?', [group, userId, id]);
  }
  res.json({ ok: true });
});

// Sync endpoints
app.post('/api/sync/test', requireAuth, async (req, res) => {
  const { email, app_password, host, port } = req.body || {};
  if (!email || !app_password) return res.status(400).json({ ok: false, message: 'Masukkan email Gmail dan App Password 16 huruf.' });
  res.json(await testGmailConnection({ email, appPassword: app_password, host, port }));
});

app.post('/api/sync/gmail', requireAuth, async (req, res) => {
  res.json(await syncGmailForUser(req.user.id, 'gmail_sync'));
});

app.post('/api/sync/demo', requireAuth, async (req, res) => {
  res.json(await runDemoGmailSync(req.user.id));
});

app.delete('/api/sync/clear-demo', requireAuth, async (req, res) => {
  const info = await execute('DELETE FROM transactions WHERE user_id = ? AND is_demo = 1', [req.user.id]);
  res.json({ ok: true, deleted: Number(info.changes || 0) });
});

app.post('/api/sync/parse-email', requireAuth, async (req, res) => {
  try {
    const { from = '', subject = '', text = '', date = null } = req.body || {};
    if (!text && !subject) return res.status(400).json({ ok: false, message: 'Isi subject atau teks email notifikasi bank.' });
    const parsed = await parseBankEmail(req.user.id, {
      messageId: `manual-email-${Date.now()}`,
      from,
      subject,
      text,
      date: date || new Date().toISOString(),
    });
    if (!parsed) return res.status(400).json({ ok: false, message: "Tidak dapat mengenali transaksi Bank Jago atau Livin' by Mandiri." });
    const inserted = await insertParsedTransaction(req.user.id, parsed);
    res.json({ ok: true, inserted: inserted.inserted, duplicate: inserted.duplicate || false, transaction: parsed });
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

app.get('/api/sync/logs', requireAuth, async (req, res) => {
  const [logs, demoRow] = await Promise.all([
    queryAll('SELECT * FROM sync_logs WHERE user_id = ? ORDER BY id DESC LIMIT 20', [req.user.id]),
    queryOne('SELECT COUNT(*) AS cnt FROM transactions WHERE user_id = ? AND is_demo = 1', [req.user.id]),
  ]);
  res.json({ logs, syncing: isUserSyncRunning(req.user.id), demo_count: Number(demoRow?.cnt || 0) });
});

// AI Agent Chat
app.get('/api/agent/chat', requireAuth, async (req, res) => {
  const messages = await queryAll('SELECT * FROM ai_chat_history WHERE user_id = ? ORDER BY id ASC LIMIT 60', [req.user.id]);
  res.json({ messages });
});

app.post('/api/agent/chat', requireAuth, async (req, res) => {
  try {
    res.json(await askFinanceAgent(req.user.id, req.body?.message));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/agent/chat', requireAuth, async (req, res) => {
  await execute('DELETE FROM ai_chat_history WHERE user_id = ?', [req.user.id]);
  res.json({ ok: true });
});

// Settings
app.get('/api/settings', requireAuth, async (req, res) => {
  res.json({ settings: await getAllUserSettingsPublic(req.user.id) });
});

app.patch('/api/settings', requireAuth, async (req, res) => {
  const userId = req.user.id;
  const allowed = [
    'gmail_email', 'gmail_app_password', 'gmail_imap_host', 'gmail_imap_port',
    'gemini_api_key', 'auto_sync_enabled', 'auto_sync_interval_min', 'sync_days_back',
    'alloc_needs_pct', 'alloc_wants_pct', 'alloc_savings_pct', 'monthly_spending_limit',
    'language', 'theme', 'user_name',
  ];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      if ((key === 'gmail_app_password' || key === 'gemini_api_key') && String(req.body[key]).includes('••••')) continue;
      await setUserSetting(userId, key, req.body[key]);
    }
  }
  res.json({ ok: true, settings: await getAllUserSettingsPublic(userId) });
});

// CSV Export
app.get('/api/export/csv', requireAuth, async (req, res) => {
  const rows = await queryAll(
    `SELECT t.occurred_at, t.bank_source, t.type, t.amount, t.merchant, c.name AS category,
            t.allocation_group, t.payment_method, t.pocket_name, t.description
     FROM transactions t
     JOIN categories c ON c.user_id = t.user_id AND c.id = t.category_id
     WHERE t.user_id = ?
     ORDER BY t.occurred_at DESC`,
    [req.user.id]
  );

  const header = ['Tanggal', 'Bank', 'Tipe', 'Nominal', 'Merchant', 'Kategori', 'Alokasi', 'Metode', 'Kantong', 'Catatan'];
  const escape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const csv = [
    header.join(','),
    ...rows.map((r) =>
      [r.occurred_at, r.bank_source, r.type, r.amount, r.merchant, r.category, r.allocation_group, r.payment_method, r.pocket_name, r.description]
        .map(escape)
        .join(',')
    ),
  ].join('\n');

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="fintrack-transaksi.csv"');
  res.send('\uFEFF' + csv);
});

// Static hosting when running standalone (non-Vercel)
if (!process.env.VERCEL && fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

// Start standalone HTTP server only outside Vercel Serverless
if (!process.env.VERCEL) {
  ensureDatabaseReady().then(async () => {
    startAutoSyncScheduler();
    const server = app.listen(PORT, '0.0.0.0', async () => {
      const addr = server.address();
      console.log(`\n✨ FinTrack AI Cloud (Multi-User PWA) berjalan di http://localhost:${PORT} (bound ${addr?.address}:${addr?.port})`);
      console.log(`📦 Database (${DB_ENGINE}): ${DB_ENGINE === 'sqlite' ? DB_PATH : 'Cloud Postgres'}`);
      console.log(`🔐 Google Sign-In OAuth: ${(await isGoogleOAuthConfigured()) ? 'AKTIF' : 'Belum dikonfigurasi'}\n`);
    });
  });
}

export default app;
