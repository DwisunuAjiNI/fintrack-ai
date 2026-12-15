import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { encryptSecret, decryptSecret } from './crypto.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, '..', 'data');
export const DB_PATH = path.join(DATA_DIR, 'fintrack-cloud.db');

if (!fs.existsSync(DATA_DIR)) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
}

export const db = new DatabaseSync(DB_PATH);

db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
`);

export function initDatabase() {
  db.exec(`
    -- App-level configuration (e.g. Google OAuth Client ID/Secret if not provided via .env)
    CREATE TABLE IF NOT EXISTS app_config (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now'))
    );

    -- Multi-user accounts (Sign in with Google or Demo Guest)
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      google_sub TEXT UNIQUE,
      email TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      avatar_url TEXT DEFAULT '',
      is_demo_user INTEGER DEFAULT 0,
      google_access_token TEXT DEFAULT '',
      google_refresh_token TEXT DEFAULT '',
      google_token_expiry INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      last_login_at TEXT DEFAULT (datetime('now'))
    );

    -- Persistent HTTP-only cookie sessions
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

    -- Per-user bank accounts (Bank Jago, Livin' by Mandiri, Tunai)
    CREATE TABLE IF NOT EXISTS accounts (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      id TEXT NOT NULL,
      name TEXT NOT NULL,
      bank_code TEXT NOT NULL,
      account_number_hint TEXT DEFAULT '',
      initial_balance REAL DEFAULT 0,
      color TEXT NOT NULL,
      accent_bg TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, id)
    );

    -- Per-user categories & budgets
    CREATE TABLE IF NOT EXISTS categories (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      id TEXT NOT NULL,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('expense', 'income', 'transfer')),
      allocation_group TEXT NOT NULL CHECK(allocation_group IN ('needs', 'wants', 'savings', 'income', 'transfer')),
      icon TEXT NOT NULL,
      color TEXT NOT NULL,
      monthly_budget REAL DEFAULT 0,
      sort_order INTEGER DEFAULT 0,
      PRIMARY KEY (user_id, id)
    );

    -- Per-user transactions (strictly isolated by user_id)
    CREATE TABLE IF NOT EXISTS transactions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      gmail_message_id TEXT,
      dedupe_hash TEXT NOT NULL,
      account_id TEXT NOT NULL,
      bank_source TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('expense', 'income', 'transfer')),
      amount REAL NOT NULL,
      admin_fee REAL DEFAULT 0,
      merchant TEXT NOT NULL,
      description TEXT DEFAULT '',
      category_id TEXT NOT NULL,
      allocation_group TEXT NOT NULL CHECK(allocation_group IN ('needs', 'wants', 'savings', 'income', 'transfer')),
      payment_method TEXT DEFAULT '',
      pocket_name TEXT DEFAULT '',
      occurred_at TEXT NOT NULL,
      raw_email_from TEXT DEFAULT '',
      raw_email_subject TEXT DEFAULT '',
      raw_email_snippet TEXT DEFAULT '',
      ai_confidence REAL DEFAULT 1.0,
      is_manual INTEGER DEFAULT 0,
      is_demo INTEGER DEFAULT 0,
      created_at TEXT DEFAULT (datetime('now')),
      updated_at TEXT DEFAULT (datetime('now')),
      UNIQUE(user_id, gmail_message_id),
      UNIQUE(user_id, dedupe_hash)
    );

    CREATE INDEX IF NOT EXISTS idx_tx_user_date ON transactions(user_id, occurred_at DESC);
    CREATE INDEX IF NOT EXISTS idx_tx_user_account ON transactions(user_id, account_id);
    CREATE INDEX IF NOT EXISTS idx_tx_user_cat ON transactions(user_id, category_id);

    -- Per-user AI learned merchant rules
    CREATE TABLE IF NOT EXISTS merchant_rules (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      keyword TEXT NOT NULL,
      category_id TEXT NOT NULL,
      allocation_group TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now')),
      UNIQUE(user_id, keyword)
    );

    -- Per-user sync history logs
    CREATE TABLE IF NOT EXISTS sync_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      mode TEXT NOT NULL,
      status TEXT NOT NULL,
      emails_scanned INTEGER DEFAULT 0,
      new_transactions INTEGER DEFAULT 0,
      duplicates_skipped INTEGER DEFAULT 0,
      message TEXT DEFAULT '',
      started_at TEXT NOT NULL,
      finished_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_synclogs_user ON sync_logs(user_id, id DESC);

    -- Per-user preferences & encrypted keys
    CREATE TABLE IF NOT EXISTS user_settings (
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      key TEXT NOT NULL,
      value TEXT NOT NULL,
      updated_at TEXT DEFAULT (datetime('now')),
      PRIMARY KEY (user_id, key)
    );

    -- Per-user AI chat history
    CREATE TABLE IF NOT EXISTS ai_chat_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL CHECK(role IN ('user', 'assistant')),
      content TEXT NOT NULL,
      metadata TEXT DEFAULT '{}',
      created_at TEXT DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_chat_user ON ai_chat_history(user_id, id ASC);
  `);
}

/**
 * Seed default Bank Jago, Livin' by Mandiri, categories, merchant rules, and settings for a brand-new user.
 */
export function seedUserWorkspace(userId, displayName = 'Kamu') {
  const defaultAccounts = [
    ['bank_jago', 'Bank Jago', 'jago', 'Kantong Utama', 0, '#F59E0B', '#FEF3C7'],
    ['livin_mandiri', "Livin' by Mandiri", 'livin', 'Tabungan Mandiri', 0, '#003D79', '#DBEAFE'],
    ['cash_other', 'Tunai / Lainnya', 'cash', 'Dompet Tunai', 0, '#34C759', '#DCFCE7'],
  ];

  const insertAccount = db.prepare(`
    INSERT OR IGNORE INTO accounts (user_id, id, name, bank_code, account_number_hint, initial_balance, color, accent_bg)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const a of defaultAccounts) {
    insertAccount.run(userId, ...a);
  }

  const defaultCategories = [
    ['food', 'Makanan & Minuman', 'expense', 'needs', 'Utensils', '#FF9500', 2500000, 1],
    ['groceries', 'Belanja Harian', 'expense', 'needs', 'ShoppingCart', '#34C759', 1500000, 2],
    ['transport', 'Transportasi', 'expense', 'needs', 'Car', '#007AFF', 1000000, 3],
    ['bills', 'Tagihan & Utilitas', 'expense', 'needs', 'Zap', '#FFCC00', 1200000, 4],
    ['health', 'Kesehatan', 'expense', 'needs', 'HeartPulse', '#FF3B30', 500000, 5],
    ['housing', 'Tempat Tinggal / Kost', 'expense', 'needs', 'Home', '#5856D6', 2000000, 6],
    ['coffee', 'Kopi & Nongkrong', 'expense', 'wants', 'Coffee', '#A2845E', 600000, 7],
    ['shopping', 'Belanja & Lifestyle', 'expense', 'wants', 'ShoppingBag', '#FF2D55', 1200000, 8],
    ['entertainment', 'Hiburan & Langganan', 'expense', 'wants', 'Tv', '#AF52DE', 500000, 9],
    ['travel', 'Jalan-jalan & Liburan', 'expense', 'wants', 'Plane', '#30B0C7', 800000, 10],
    ['ewallet', 'Top Up E-Wallet', 'expense', 'wants', 'Wallet', '#32ADE6', 1000000, 11],
    ['other_expense', 'Pengeluaran Lainnya', 'expense', 'wants', 'MoreHorizontal', '#8E8E93', 500000, 12],
    ['investment', 'Investasi & Tabungan', 'expense', 'savings', 'TrendingUp', '#30D158', 2500000, 13],
    ['education', 'Pendidikan & Skill', 'expense', 'savings', 'GraduationCap', '#5AC8FA', 500000, 14],
    ['charity', 'Keluarga & Donasi', 'expense', 'savings', 'HeartHandshake', '#FF6482', 500000, 15],
    ['salary', 'Gaji & Penghasilan', 'income', 'income', 'Briefcase', '#34C759', 0, 20],
    ['freelance', 'Freelance & Proyek', 'income', 'income', 'Laptop', '#007AFF', 0, 21],
    ['investment_return', 'Dividen & Bunga', 'income', 'income', 'Sparkles', '#AF52DE', 0, 22],
    ['cashback', 'Cashback & Refund', 'income', 'income', 'Gift', '#FF9500', 0, 23],
    ['other_income', 'Pemasukan Lainnya', 'income', 'income', 'ArrowDownLeft', '#30B0C7', 0, 24],
    ['internal_transfer', 'Transfer Antar Rekening', 'transfer', 'transfer', 'ArrowLeftRight', '#636366', 0, 30],
  ];

  const insertCat = db.prepare(`
    INSERT OR IGNORE INTO categories (user_id, id, name, type, allocation_group, icon, color, monthly_budget, sort_order)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  for (const c of defaultCategories) {
    insertCat.run(userId, ...c);
  }

  const defaultRules = [
    ['gofood', 'food', 'needs'], ['grabfood', 'food', 'needs'], ['shopeefood', 'food', 'needs'],
    ['warteg', 'food', 'needs'], ['mcdonald', 'food', 'needs'], ['kfc', 'food', 'needs'],
    ['hokben', 'food', 'needs'], ['solaria', 'food', 'needs'], ['sushi', 'food', 'needs'],
    ['bakmi', 'food', 'needs'], ['restoran', 'food', 'needs'], ['warung', 'food', 'needs'],
    ['ayam', 'food', 'needs'], ['padang', 'food', 'needs'],
    ['kopi kenangan', 'coffee', 'wants'], ['fore coffee', 'coffee', 'wants'], ['starbucks', 'coffee', 'wants'],
    ['janji jiwa', 'coffee', 'wants'], ['tuku', 'coffee', 'wants'], ['point coffee', 'coffee', 'wants'],
    ['cafe', 'coffee', 'wants'], ['kopi', 'coffee', 'wants'],
    ['indomaret', 'groceries', 'needs'], ['alfamart', 'groceries', 'needs'], ['alfamidi', 'groceries', 'needs'],
    ['superindo', 'groceries', 'needs'], ['hypermart', 'groceries', 'needs'], ['ranch market', 'groceries', 'needs'],
    ['familymart', 'groceries', 'needs'], ['lawson', 'groceries', 'needs'],
    ['gojek', 'transport', 'needs'], ['grab', 'transport', 'needs'], ['bluebird', 'transport', 'needs'],
    ['pertamina', 'transport', 'needs'], ['shell', 'transport', 'needs'], ['kai', 'transport', 'needs'],
    ['mrt', 'transport', 'needs'], ['transjakarta', 'transport', 'needs'], ['parkir', 'transport', 'needs'],
    ['pln', 'bills', 'needs'], ['listrik', 'bills', 'needs'], ['indihome', 'bills', 'needs'],
    ['biznet', 'bills', 'needs'], ['first media', 'bills', 'needs'], ['myrepublic', 'bills', 'needs'],
    ['telkomsel', 'bills', 'needs'], ['xl axiata', 'bills', 'needs'], ['indosat', 'bills', 'needs'],
    ['pdam', 'bills', 'needs'], ['bpjs', 'health', 'needs'], ['halodoc', 'health', 'needs'],
    ['apotek', 'health', 'needs'], ['kimia farma', 'health', 'needs'], ['guardian', 'health', 'needs'],
    ['rumah sakit', 'health', 'needs'], ['klinik', 'health', 'needs'],
    ['kost', 'housing', 'needs'], ['sewa', 'housing', 'needs'], ['apartemen', 'housing', 'needs'],
    ['tokopedia', 'shopping', 'wants'], ['shopee', 'shopping', 'wants'], ['blibli', 'shopping', 'wants'],
    ['lazada', 'shopping', 'wants'], ['uniqlo', 'shopping', 'wants'], ['zara', 'shopping', 'wants'],
    ['ikea', 'shopping', 'wants'], ['sociolla', 'shopping', 'wants'],
    ['netflix', 'entertainment', 'wants'], ['spotify', 'entertainment', 'wants'], ['youtube', 'entertainment', 'wants'],
    ['apple.com', 'entertainment', 'wants'], ['icloud', 'entertainment', 'wants'], ['cgv', 'entertainment', 'wants'],
    ['xxi', 'entertainment', 'wants'], ['cinema', 'entertainment', 'wants'], ['steam', 'entertainment', 'wants'],
    ['traveloka', 'travel', 'wants'], ['tiket.com', 'travel', 'wants'], ['garuda', 'travel', 'wants'],
    ['hotel', 'travel', 'wants'],
    ['gopay', 'ewallet', 'wants'], ['ovo', 'ewallet', 'wants'], ['dana', 'ewallet', 'wants'],
    ['shopeepay', 'ewallet', 'wants'], ['linkaja', 'ewallet', 'wants'],
    ['bibit', 'investment', 'savings'], ['stockbit', 'investment', 'savings'], ['bareksa', 'investment', 'savings'],
    ['ajaib', 'investment', 'savings'], ['pluang', 'investment', 'savings'], ['deposito', 'investment', 'savings'],
    ['kantong nabung', 'investment', 'savings'],
    ['udemy', 'education', 'savings'], ['coursera', 'education', 'savings'], ['gramedia', 'education', 'savings'],
    ['kitabisa', 'charity', 'savings'], ['baznas', 'charity', 'savings'],
    ['gaji', 'salary', 'income'], ['payroll', 'salary', 'income'], ['salary', 'salary', 'income'],
    ['bunga', 'investment_return', 'income'], ['dividen', 'investment_return', 'income'],
    ['cashback', 'cashback', 'income'], ['refund', 'cashback', 'income'],
  ];

  const insertRule = db.prepare(`
    INSERT OR IGNORE INTO merchant_rules (user_id, keyword, category_id, allocation_group)
    VALUES (?, ?, ?, ?)
  `);
  for (const [kw, catId, alloc] of defaultRules) {
    insertRule.run(userId, kw, catId, alloc);
  }

  const defaultSettings = {
    gmail_email: '',
    gmail_app_password: '',
    gmail_imap_host: 'imap.gmail.com',
    gmail_imap_port: '993',
    gemini_api_key: '',
    auto_sync_enabled: 'true',
    auto_sync_interval_min: '15',
    sync_days_back: '90',
    alloc_needs_pct: '50',
    alloc_wants_pct: '30',
    alloc_savings_pct: '20',
    theme: 'light',
    user_name: displayName || 'Kamu',
  };

  const insertSetting = db.prepare(`
    INSERT OR IGNORE INTO user_settings (user_id, key, value) VALUES (?, ?, ?)
  `);
  for (const [k, v] of Object.entries(defaultSettings)) {
    insertSetting.run(userId, k, v);
  }
}

// App-level config (server OAuth Client ID/Secret — falls back to process.env)
const SENSITIVE_APP_KEYS = new Set(['google_client_secret']);

export function getAppConfig(key, fallback = '') {
  if (key === 'google_client_id' && process.env.GOOGLE_CLIENT_ID) return process.env.GOOGLE_CLIENT_ID.trim();
  if (key === 'google_client_secret' && process.env.GOOGLE_CLIENT_SECRET) return process.env.GOOGLE_CLIENT_SECRET.trim();
  if (key === 'gemini_api_key' && process.env.GEMINI_API_KEY) return process.env.GEMINI_API_KEY.trim();

  const row = db.prepare('SELECT value FROM app_config WHERE key = ?').get(key);
  if (!row) return fallback;
  return SENSITIVE_APP_KEYS.has(key) ? decryptSecret(row.value) : row.value;
}

export function setAppConfig(key, value) {
  const strVal = String(value ?? '');
  const toStore = SENSITIVE_APP_KEYS.has(key) && strVal ? encryptSecret(strVal) : strVal;
  db.prepare(`
    INSERT INTO app_config (key, value, updated_at)
    VALUES (?, ?, datetime('now'))
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
  `).run(key, toStore);
}

// User-level settings
const SENSITIVE_USER_KEYS = new Set(['gmail_app_password', 'gemini_api_key']);

export function getUserSetting(userId, key, fallback = '') {
  const row = db.prepare('SELECT value FROM user_settings WHERE user_id = ? AND key = ?').get(userId, key);
  if (!row) return fallback;
  if (SENSITIVE_USER_KEYS.has(key)) {
    return decryptSecret(row.value);
  }
  return row.value;
}

export function setUserSetting(userId, key, value) {
  const strVal = String(value ?? '');
  const toStore = SENSITIVE_USER_KEYS.has(key) && strVal ? encryptSecret(strVal) : strVal;
  db.prepare(`
    INSERT INTO user_settings (user_id, key, value, updated_at)
    VALUES (?, ?, ?, datetime('now'))
    ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')
  `).run(userId, key, toStore);
}

export function getAllUserSettingsPublic(userId) {
  const rows = db.prepare('SELECT key, value FROM user_settings WHERE user_id = ?').all(userId);
  const result = {};
  for (const row of rows) {
    if (SENSITIVE_USER_KEYS.has(row.key)) {
      const dec = decryptSecret(row.value);
      result[row.key] = dec ? '••••••••••••' : '';
      result[`${row.key}_configured`] = Boolean(dec);
    } else {
      result[row.key] = row.value;
    }
  }
  // If server-wide GEMINI_API_KEY is set, reflect availability too
  if (process.env.GEMINI_API_KEY) {
    result.gemini_api_key_configured = true;
  }
  return result;
}
