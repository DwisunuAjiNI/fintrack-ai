import crypto from 'node:crypto';
import { queryOne, execute, seedUserWorkspace } from './db.js';

export const SESSION_COOKIE = 'fintrack_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function parseCookies(cookieHeader = '') {
  const out = {};
  for (const part of String(cookieHeader || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export async function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date().toISOString();
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  await execute('INSERT INTO sessions (token, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)', [
    token,
    userId,
    expiresAt,
    now,
  ]);
  return { token, expiresAt };
}

export function setSessionCookie(res, req, token) {
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').includes('https') ||
    process.env.NODE_ENV === 'production' ||
    Boolean(process.env.VERCEL);

  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${Math.floor(SESSION_TTL_MS / 1000)}`,
  ];
  if (isHttps && !String(req.get('host') || '').startsWith('localhost')) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

export async function clearSessionCookie(res, req) {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE]) {
    await execute('DELETE FROM sessions WHERE token = ?', [cookies[SESSION_COOKIE]]);
  }
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

export async function getUserFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;

  const row = await queryOne(
    `SELECT u.id, u.google_sub, u.email, u.name, u.avatar_url, u.is_demo_user,
            u.google_refresh_token, s.expires_at
     FROM sessions s
     JOIN users u ON u.id = s.user_id
     WHERE s.token = ?`,
    [token]
  );

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    await execute('DELETE FROM sessions WHERE token = ?', [token]);
    return null;
  }

  return {
    id: Number(row.id),
    google_sub: row.google_sub || '',
    email: row.email,
    name: row.name,
    avatar_url: row.avatar_url || '',
    is_demo_user: Boolean(row.is_demo_user),
    google_connected: Boolean(row.google_refresh_token),
  };
}

export async function requireAuth(req, res, next) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) {
      return res.status(401).json({ error: 'Silakan Sign in with Google terlebih dahulu.' });
    }
    req.user = user;
    next();
  } catch (err) {
    next(err);
  }
}

export async function createDemoGuestUser() {
  const suffix = crypto.randomBytes(4).toString('hex');
  const email = `demo-${suffix}@fintrack.local`;
  const now = new Date().toISOString();
  const info = await execute(
    `INSERT INTO users (email, name, avatar_url, is_demo_user, created_at, last_login_at)
     VALUES (?, ?, '', 1, ?, ?) RETURNING id`,
    [email, 'Pengguna Demo', now, now]
  );
  const userId = Number(info.lastInsertRowid);
  await seedUserWorkspace(userId, 'Pengguna Demo');
  return queryOne('SELECT id, email, name, avatar_url, is_demo_user FROM users WHERE id = ?', [userId]);
}
