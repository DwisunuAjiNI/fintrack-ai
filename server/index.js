import './env.js';
import express from 'express';
import cors from 'cors';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  db,
  initDatabase,
  getAllUserSettingsPublic,
  setUserSetting,
  setAppConfig,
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
import { buildDedupeHash, parseBankEmail } from './parser.js';
import {
  syncGmailForUser,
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

initDatabase();
startAutoSyncScheduler();

const app = express();
app.set('trust proxy', 1);
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: '2mb' }));

// Health check (for Render / Railway / Fly.io health probes)
app.get('/api/health', (req, res) => {
  res.json({
    ok: true,
    multi_user: true,
    google_oauth_ready: isGoogleOAuthConfigured(),
    time: new Date().toISOString(),
  });
});

// ============================================================
// PUBLIC AUTH & OAUTH ROUTES
// ============================================================

app.get('/api/auth/me', (req, res) => {
  const user = getUserFromRequest(req);
  res.json({
    authenticated: Boolean(user),
    user,
    google_oauth_ready: isGoogleOAuthConfigured(),
    redirect_uri: getGoogleRedirectUri(req),
  });
});

// Owner setup helper: upload Google Cloud OAuth JSON when env vars aren't configured yet
app.post('/api/auth/google/upload-json', (req, res) => {
  try {
    // Allow when not yet configured, or when running on localhost
    const isLocal = String(req.get('host') || '').includes('localhost') || String(req.get('host') || '').includes('127.0.0.1');
    if (isGoogleOAuthConfigured() && !isLocal) {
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
    setAppConfig('google_client_id', String(creds.client_id).trim());
    setAppConfig('google_client_secret', String(creds.client_secret).trim());
    res.json({
      ok: true,
      message: 'Google OAuth berhasil diaktifkan! Sekarang semua pengguna tinggal klik "Sign in with Google".',
    });
  } catch {
    res.status(400).json({ ok: false, message: 'Gagal membaca file JSON.' });
  }
});

// 1-Click Sign in with Google
app.get('/api/auth/google/start', (req, res) => {
  try {
    const authUrl = buildGoogleAuthUrl(req);
    res.redirect(authUrl);
  } catch (err) {
    res.redirect(`/?auth_error=${encodeURIComponent(err.message)}`);
  }
});

app.get('/api/auth/google/callback', async (req, res) => {
  try {
    const user = await handleGoogleCallback(req);
    const session = createSession(user.id);
    setSessionCookie(res, req, session.token);
    res.redirect('/?google_auth=success');
  } catch (err) {
    res.redirect(`/?auth_error=${encodeURIComponent(err.message)}`);
  }
});

// Isolated Demo Guest Login (lets visitors try the app immediately before Google Sign-In)
app.post('/api/auth/demo', async (req, res) => {
  try {
    const user = createDemoGuestUser();
    await runDemoGmailSync(user.id);
    const session = createSession(user.id);
    setSessionCookie(res, req, session.token);
    res.json({ ok: true, user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/auth/logout', (req, res) => {
  clearSessionCookie(res, req);
  res.json({ ok: true });
});

app.post('/api/auth/google/disconnect', requireAuth, (req, res) => {
  disconnectUserGoogle(req.user.id);
  res.json({ ok: true, message: 'Akses Gmail Google diputuskan.' });
});

// Privacy Policy & Terms (Required by Google OAuth Verification for public apps)
app.get('/privacy', (req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Kebijakan Privasi — FinTrack AI</title>
<style>body{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;max-width:720px;margin:48px auto;padding:0 20px;color:#1c1c1e;line-height:1.65;background:#f2f2f7}.card{background:#fff;padding:32px;border-radius:24px;box-shadow:0 4px 20px rgba(0,0,0,.05)}h1{margin-top:0}a{color:#007aff}</style>
</head><body><div class="card">
<h1>Kebijakan Privasi FinTrack AI</h1>
<p>FinTrack AI menghormati privasi data keuangan Anda sepenuhnya.</p>
<ul>
<li><strong>Akses Gmail Read-Only:</strong> FinTrack AI hanya meminta izin baca (<code>gmail.readonly</code>) untuk mendeteksi email notifikasi transaksi dari Bank Jago dan Livin' by Mandiri. Kami tidak pernah mengirim, mengubah, atau menghapus email Anda.</li>
<li><strong>Isolasi &amp; Enkripsi Data:</strong> Setiap pengguna memiliki ruang data pribadi terpisah. Token OAuth Google disimpan dalam bentuk terenkripsi AES-256-GCM.</li>
<li><strong>Tidak Ada Penjualan Data:</strong> Data keuangan dan email Anda tidak pernah dijual atau dibagikan ke pihak ketiga untuk iklan.</li>
<li><strong>Kontrol Penuh:</strong> Anda dapat memutuskan koneksi Google atau menghapus data kapan saja dari menu Pengaturan.</li>
</ul>
<p><a href="/">← Kembali ke FinTrack AI</a></p>
</div></body></html>`);
});

app.get('/terms', (req, res) => {
  res.type('html').send(`<!doctype html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Ketentuan Layanan — FinTrack AI</title>
<style>body{font-family:-apple-system,BlinkMacSystemFont,"SF Pro Text",sans-serif;max-width:720px;margin:48px auto;padding:0 20px;color:#1c1c1e;line-height:1.65;background:#f2f2f7}.card{background:#fff;padding:32px;border-radius:24px;box-shadow:0 4px 20px rgba(0,0,0,.05)}h1{margin-top:0}a{color:#007aff}</style>
</head><body><div class="card">
<h1>Ketentuan Layanan FinTrack AI</h1>
<p>FinTrack AI adalah alat bantu pencatatan dan analisis keuangan pribadi otomatis berbasis notifikasi email bank.</p>
<p>Analisis AI bersifat informatif untuk membantu pengelolaan anggaran pribadi dan bukan merupakan nasihat investasi atau pajak resmi.</p>
<p><a href="/">← Kembali ke FinTrack AI</a></p>
</div></body></html>`);
});

// ============================================================
// PROTECTED PER-USER API ROUTES (Strictly Scoped by req.user.id)
// ============================================================

app.get('/api/dashboard', requireAuth, (req, res) => {
  try {
    const period = ['day', 'week', 'month', 'year'].includes(req.query.period) ? req.query.period : 'month';
    const date = req.query.date || null;
    const accountId = req.query.account || 'all';
    res.json(getDashboardData(req.user.id, { period, date, accountId }));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/insights', requireAuth, (req, res) => {
  try {
    const period = ['day', 'week', 'month', 'year'].includes(req.query.period) ? req.query.period : 'month';
    const date = req.query.date || null;
    res.json({ insights: generateAgentInsights(req.user.id, period, date) });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/transactions', requireAuth, (req, res) => {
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
      where.push('(t.merchant LIKE ? OR t.description LIKE ? OR t.raw_email_subject LIKE ? OR t.pocket_name LIKE ?)');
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

    const rows = db
      .prepare(
        `SELECT t.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color,
                a.name AS account_name, a.color AS account_color
         FROM transactions t
         JOIN categories c ON c.user_id = t.user_id AND c.id = t.category_id
         JOIN accounts a ON a.user_id = t.user_id AND a.id = t.account_id
         ${whereClause}
         ORDER BY t.occurred_at DESC
         LIMIT ? OFFSET ?`
      )
      .all(...params, lim, off);

    const totals = db
      .prepare(
        `SELECT
           COUNT(*) AS total_count,
           COALESCE(SUM(CASE WHEN t.type='income' THEN t.amount ELSE 0 END), 0) AS total_income,
           COALESCE(SUM(CASE WHEN t.type='expense' THEN t.amount ELSE 0 END), 0) AS total_expense
         FROM transactions t ${whereClause}`
      )
      .get(...params);

    res.json({ transactions: rows, summary: totals });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/transactions', requireAuth, (req, res) => {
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
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      return res.status(400).json({ error: 'Nominal harus lebih besar dari 0.' });
    }
    if (!merchant || !String(merchant).trim()) {
      return res.status(400).json({ error: 'Nama merchant/keterangan wajib diisi.' });
    }

    const account = db.prepare('SELECT * FROM accounts WHERE user_id = ? AND id = ?').get(userId, account_id);
    if (!account) return res.status(400).json({ error: 'Akun tidak ditemukan.' });

    const catId = category_id || (type === 'income' ? 'other_income' : type === 'transfer' ? 'internal_transfer' : 'other_expense');
    const cat = db.prepare('SELECT * FROM categories WHERE user_id = ? AND id = ?').get(userId, catId);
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

    const result = insertParsedTransaction(userId, tx);
    res.status(201).json({ ok: true, id: result.id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.patch('/api/transactions/:id', requireAuth, (req, res) => {
  try {
    const userId = req.user.id;
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM transactions WHERE user_id = ? AND id = ?').get(userId, id);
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

    const cat = db.prepare('SELECT * FROM categories WHERE user_id = ? AND id = ?').get(userId, category_id);
    if (!cat) return res.status(400).json({ error: 'Kategori tidak valid.' });

    const acc = db.prepare('SELECT * FROM accounts WHERE user_id = ? AND id = ?').get(userId, account_id);
    if (!acc) return res.status(400).json({ error: 'Rekening tidak valid.' });

    db.prepare(`
      UPDATE transactions
      SET category_id = ?, allocation_group = ?, merchant = ?, description = ?,
          amount = ?, type = ?, account_id = ?, bank_source = ?, occurred_at = ?,
          updated_at = datetime('now')
      WHERE user_id = ? AND id = ?
    `).run(
      cat.id,
      cat.allocation_group,
      String(merchant).trim(),
      String(description || '').trim(),
      Math.round(Number(amount)),
      type,
      acc.id,
      acc.name,
      new Date(occurred_at).toISOString(),
      userId,
      id
    );

    if (learn_rule && String(merchant).trim().length >= 3) {
      const kw = String(merchant).trim().toLowerCase().slice(0, 40);
      db.prepare(`
        INSERT INTO merchant_rules (user_id, keyword, category_id, allocation_group)
        VALUES (?, ?, ?, ?)
        ON CONFLICT(user_id, keyword) DO UPDATE SET category_id = excluded.category_id, allocation_group = excluded.allocation_group
      `).run(userId, kw, cat.id, cat.allocation_group);
    }

    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/transactions/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM transactions WHERE user_id = ? AND id = ?').run(req.user.id, Number(req.params.id));
  res.json({ ok: true });
});

app.get('/api/accounts', requireAuth, (req, res) => {
  const rows = db.prepare('SELECT * FROM accounts WHERE user_id = ? ORDER BY id').all(req.user.id);
  res.json({ accounts: rows });
});

app.patch('/api/accounts/:id', requireAuth, (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM accounts WHERE user_id = ? AND id = ?').get(userId, id);
  if (!existing) return res.status(404).json({ error: 'Akun tidak ditemukan.' });

  const initialBalance =
    req.body.initial_balance !== undefined ? Number(req.body.initial_balance) : existing.initial_balance;
  const hint =
    req.body.account_number_hint !== undefined ? String(req.body.account_number_hint) : existing.account_number_hint;

  db.prepare('UPDATE accounts SET initial_balance = ?, account_number_hint = ? WHERE user_id = ? AND id = ?').run(
    Number.isFinite(initialBalance) ? initialBalance : 0,
    hint.slice(0, 60),
    userId,
    id
  );
  res.json({ ok: true });
});

app.get('/api/categories', requireAuth, (req, res) => {
  const categories = db.prepare('SELECT * FROM categories WHERE user_id = ? ORDER BY sort_order ASC').all(req.user.id);
  res.json({ categories });
});

app.patch('/api/categories/:id', requireAuth, (req, res) => {
  const userId = req.user.id;
  const { id } = req.params;
  const existing = db.prepare('SELECT * FROM categories WHERE user_id = ? AND id = ?').get(userId, id);
  if (!existing) return res.status(404).json({ error: 'Kategori tidak ditemukan.' });

  const budget =
    req.body.monthly_budget !== undefined ? Math.max(0, Math.round(Number(req.body.monthly_budget) || 0)) : existing.monthly_budget;
  const group = ['needs', 'wants', 'savings', 'income', 'transfer'].includes(req.body.allocation_group)
    ? req.body.allocation_group
    : existing.allocation_group;

  db.prepare('UPDATE categories SET monthly_budget = ?, allocation_group = ? WHERE user_id = ? AND id = ?').run(
    budget,
    group,
    userId,
    id
  );
  if (group !== existing.allocation_group) {
    db.prepare('UPDATE transactions SET allocation_group = ? WHERE user_id = ? AND category_id = ?').run(group, userId, id);
  }
  res.json({ ok: true });
});

// Sync endpoints (per-user)
app.post('/api/sync/test', requireAuth, async (req, res) => {
  const { email, app_password, host, port } = req.body || {};
  if (!email || !app_password) {
    return res.status(400).json({ ok: false, message: 'Masukkan email Gmail dan App Password 16 huruf.' });
  }
  res.json(await testGmailConnection({ email, appPassword: app_password, host, port }));
});

app.post('/api/sync/gmail', requireAuth, async (req, res) => {
  res.json(await syncGmailForUser(req.user.id, 'gmail_sync'));
});

app.post('/api/sync/demo', requireAuth, async (req, res) => {
  res.json(await runDemoGmailSync(req.user.id));
});

app.delete('/api/sync/clear-demo', requireAuth, (req, res) => {
  const info = db.prepare('DELETE FROM transactions WHERE user_id = ? AND is_demo = 1').run(req.user.id);
  res.json({ ok: true, deleted: Number(info.changes || 0) });
});

app.post('/api/sync/parse-email', requireAuth, async (req, res) => {
  try {
    const { from = '', subject = '', text = '', date = null } = req.body || {};
    if (!text && !subject) {
      return res.status(400).json({ ok: false, message: 'Isi subject atau teks email notifikasi bank.' });
    }
    const parsed = await parseBankEmail(req.user.id, {
      messageId: `manual-email-${Date.now()}`,
      from,
      subject,
      text,
      date: date || new Date().toISOString(),
    });
    if (!parsed) {
      return res.status(400).json({
        ok: false,
        message: "Tidak dapat mengenali transaksi Bank Jago atau Livin' by Mandiri dari teks tersebut.",
      });
    }
    const inserted = insertParsedTransaction(req.user.id, parsed);
    res.json({ ok: true, inserted: inserted.inserted, duplicate: inserted.duplicate || false, transaction: parsed });
  } catch (err) {
    res.status(500).json({ ok: false, message: err.message });
  }
});

app.get('/api/sync/logs', requireAuth, (req, res) => {
  const logs = db.prepare('SELECT * FROM sync_logs WHERE user_id = ? ORDER BY id DESC LIMIT 20').all(req.user.id);
  const demoCount =
    db.prepare('SELECT COUNT(*) AS cnt FROM transactions WHERE user_id = ? AND is_demo = 1').get(req.user.id)?.cnt || 0;
  res.json({ logs, syncing: isUserSyncRunning(req.user.id), demo_count: Number(demoCount) });
});

// AI Agent Chat (per-user)
app.get('/api/agent/chat', requireAuth, (req, res) => {
  const messages = db
    .prepare('SELECT * FROM ai_chat_history WHERE user_id = ? ORDER BY id ASC LIMIT 60')
    .all(req.user.id);
  res.json({ messages });
});

app.post('/api/agent/chat', requireAuth, async (req, res) => {
  try {
    res.json(await askFinanceAgent(req.user.id, req.body?.message));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.delete('/api/agent/chat', requireAuth, (req, res) => {
  db.prepare('DELETE FROM ai_chat_history WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

// Settings (per-user)
app.get('/api/settings', requireAuth, (req, res) => {
  res.json({ settings: getAllUserSettingsPublic(req.user.id) });
});

app.patch('/api/settings', requireAuth, (req, res) => {
  const userId = req.user.id;
  const allowed = [
    'gmail_email',
    'gmail_app_password',
    'gmail_imap_host',
    'gmail_imap_port',
    'gemini_api_key',
    'auto_sync_enabled',
    'auto_sync_interval_min',
    'sync_days_back',
    'alloc_needs_pct',
    'alloc_wants_pct',
    'alloc_savings_pct',
    'theme',
    'user_name',
  ];
  for (const key of allowed) {
    if (req.body[key] !== undefined) {
      if ((key === 'gmail_app_password' || key === 'gemini_api_key') && String(req.body[key]).includes('••••')) {
        continue;
      }
      setUserSetting(userId, key, req.body[key]);
    }
  }
  res.json({ ok: true, settings: getAllUserSettingsPublic(userId) });
});

// CSV Export (per-user)
app.get('/api/export/csv', requireAuth, (req, res) => {
  const rows = db
    .prepare(
      `SELECT t.occurred_at, t.bank_source, t.type, t.amount, t.merchant, c.name AS category,
              t.allocation_group, t.payment_method, t.pocket_name, t.description
       FROM transactions t
       JOIN categories c ON c.user_id = t.user_id AND c.id = t.category_id
       WHERE t.user_id = ?
       ORDER BY t.occurred_at DESC`
    )
    .all(req.user.id);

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

// Serve built PWA frontend
if (fs.existsSync(DIST_DIR)) {
  app.use(express.static(DIST_DIR));
  app.get('/{*splat}', (req, res) => {
    res.sendFile(path.join(DIST_DIR, 'index.html'));
  });
}

const server = app.listen(PORT, '0.0.0.0', () => {
  const addr = server.address();
  console.log(`\n✨ FinTrack AI Cloud (Multi-User PWA) berjalan di http://localhost:${PORT} (bound ${addr?.address}:${addr?.port})`);
  console.log(`📦 Database SQLite: ${DB_PATH}`);
  console.log(`🔐 Google Sign-In OAuth: ${isGoogleOAuthConfigured() ? 'AKTIF' : 'Belum dikonfigurasi (isi .env atau upload JSON)'}\n`);
});
