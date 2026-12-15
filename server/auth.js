import crypto from 'node:crypto';
import { db, seedUserWorkspace } from './db.js';

export const SESSION_COOKIE = 'fintrack_session';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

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

export function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SESSION_TTL_MS).toISOString();
  db.prepare('INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, ?)').run(token, userId, expiresAt);
  return { token, expiresAt };
}

export function setSessionCookie(res, req, token) {
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').includes('https') ||
    process.env.NODE_ENV === 'production';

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

export function clearSessionCookie(res, req) {
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE]) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(cookies[SESSION_COOKIE]);
  }
  res.setHeader('Set-Cookie', `${SESSION_COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

export function getUserFromRequest(req) {
  const cookies = parseCookies(req.headers.cookie);
  const token = cookies[SESSION_COOKIE];
  if (!token) return null;

  const row = db
    .prepare(
      `SELECT u.id, u.google_sub, u.email, u.name, u.avatar_url, u.is_demo_user,
              u.google_refresh_token, s.expires_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token = ?`
    )
    .get(token);

  if (!row) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) {
    db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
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

export function requireAuth(req, res, next) {
  const user = getUserFromRequest(req);
  if (!user) {
    return res.status(401).json({ error: 'Silakan Sign in with Google terlebih dahulu.' });
  }
  req.user = user;
  next();
}

/**
 * Create an isolated Demo Guest user account so visitors can try the full app immediately.
 */
export function createDemoGuestUser() {
  const suffix = crypto.randomBytes(4).toString('hex');
  const email = `demo-${suffix}@fintrack.local`;
  const info = db
    .prepare(
      `INSERT INTO users (email, name, avatar_url, is_demo_user)
       VALUES (?, ?, '', 1)`
    )
    .run(email, 'Pengguna Demo');

  const userId = Number(info.lastInsertRowid);
  seedUserWorkspace(userId, 'Pengguna Demo');
  return db.prepare('SELECT id, email, name, avatar_url, is_demo_user FROM users WHERE id = ?').get(userId);
}
