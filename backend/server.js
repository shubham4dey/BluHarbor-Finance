'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ROOT = path.join(__dirname, '..');
const ENV_FILE = path.join(ROOT, '.env');

/* ------------------------------------------------------------------ *
 * Tiny .env loader (no extra package needed)
 * ------------------------------------------------------------------ */
function loadEnvFile() {
  if (!fs.existsSync(ENV_FILE)) return;
  const lines = fs.readFileSync(ENV_FILE, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    let value = m[2];
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (process.env[m[1]] === undefined) process.env[m[1]] = value;
  }
}
loadEnvFile();

// JWT secret: use the one provided, otherwise create one and remember it.
if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  if (process.env.JWT_SECRET) {
    console.error('ERROR: JWT_SECRET must be at least 32 characters long.');
    process.exit(1);
  }
  const generated = crypto.randomBytes(48).toString('hex');
  try {
    fs.appendFileSync(ENV_FILE, `${fs.existsSync(ENV_FILE) ? '\n' : ''}JWT_SECRET=${generated}\n`);
    console.log('No JWT_SECRET found - generated one and saved it to .env');
  } catch (e) {
    console.warn('Could not save .env, using a temporary secret (logins reset on restart).');
  }
  process.env.JWT_SECRET = generated;
}

const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');
const sqlite3 = require('sqlite3').verbose();
const cookieParser = require('cookie-parser');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const JWT_SECRET = process.env.JWT_SECRET;
const IS_PROD = process.env.NODE_ENV === 'production';
const BASE_URL = (process.env.BASE_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
const REQUIRE_EMAIL_VERIFICATION = process.env.REQUIRE_EMAIL_VERIFICATION === 'true';
const SALT_ROUNDS = 10;
const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const PUBLIC_DIR = path.join(ROOT, 'public');
const DB_PATH = process.env.DB_PATH || path.join(__dirname, 'bluharbor.db');

if (process.env.TRUST_PROXY) app.set('trust proxy', Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY);
app.disable('x-powered-by');

/* ------------------------------------------------------------------ *
 * Middleware
 * ------------------------------------------------------------------ */
app.use((req, res, next) => {
  res.set({
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'SAMEORIGIN',
    'Referrer-Policy': 'strict-origin-when-cross-origin'
  });
  if (req.path.startsWith('/api/')) res.set('Cache-Control', 'no-store');
  next();
});
app.use(express.json({ limit: '10kb' }));
app.use(express.urlencoded({ extended: true, limit: '10kb' }));
app.use(cookieParser());

// Simple in-memory rate limiter (per IP) to slow down password guessing.
function rateLimit({ windowMs, max, message }) {
  const hits = new Map();
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of hits) if (entry.reset <= now) hits.delete(key);
  }, windowMs).unref();

  return (req, res, next) => {
    const key = req.ip;
    const now = Date.now();
    let entry = hits.get(key);
    if (!entry || entry.reset <= now) {
      entry = { count: 0, reset: now + windowMs };
      hits.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > max) {
      res.set('Retry-After', String(Math.ceil((entry.reset - now) / 1000)));
      return res.status(429).json({ error: message });
    }
    next();
  };
}
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: Number(process.env.AUTH_RATE_LIMIT) || 20,
  message: 'Too many attempts. Please wait a few minutes and try again.'
});

/* ------------------------------------------------------------------ *
 * Database
 * ------------------------------------------------------------------ */
const db = new sqlite3.Database(DB_PATH, (err) => {
  if (err) {
    console.error('Database connection error:', err);
    process.exit(1);
  }
  console.log('Connected to SQLite database');
});

db.serialize(() => {
  db.run(`CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT UNIQUE NOT NULL,
    email TEXT UNIQUE NOT NULL,
    password TEXT NOT NULL,
    verification_token TEXT,
    verified BOOLEAN DEFAULT FALSE,
    reset_password_token TEXT,
    reset_password_expires DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
  // Older database files do not have created_at yet; add it quietly if missing.
  db.run('ALTER TABLE users ADD COLUMN created_at DATETIME', () => {});

  db.run(`CREATE TABLE IF NOT EXISTS sessions (
    token TEXT PRIMARY KEY,
    user_id INTEGER,
    expires DATETIME,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  )`);
});

function dbGet(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => (err ? reject(err) : resolve(row)));
  });
}
function dbRun(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function (err) {
      if (err) return reject(err);
      resolve(this);
    });
  });
}

// Remove expired sessions now and then.
function cleanupSessions() {
  db.run('DELETE FROM sessions WHERE expires <= ?', [Date.now()], () => {});
}
cleanupSessions();
setInterval(cleanupSessions, 60 * 60 * 1000).unref();

/* ------------------------------------------------------------------ *
 * Helpers
 * ------------------------------------------------------------------ */
const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');
const hashPassword = (password) => bcrypt.hash(password, SALT_ROUNDS);
const comparePasswords = (password, hash) => bcrypt.compare(password, hash);
// Used so that "unknown email" takes as long as "wrong password".
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', SALT_ROUNDS);

// Email delivery. Right now links are printed in the terminal.
// To send real emails, replace the body of this function (for example with nodemailer).
function sendMail(to, subject, link) {
  console.log(`\n[email to ${to}] ${subject}\n  ${link}\n`);
}

const cookieOptions = () => ({
  httpOnly: true,
  secure: IS_PROD,
  sameSite: 'lax',
  path: '/'
});

async function startSession(res, user) {
  const token = jwt.sign({ userId: user.id, email: user.email }, JWT_SECRET, { expiresIn: '7d' });
  await dbRun('INSERT INTO sessions (token, user_id, expires) VALUES (?, ?, ?)', [
    token,
    user.id,
    Date.now() + SESSION_MS
  ]);
  res.cookie('jwt', token, { ...cookieOptions(), maxAge: SESSION_MS });
}

// Returns the decoded token if the cookie holds a valid, non-revoked session.
async function getSession(req) {
  const token = req.cookies && req.cookies.jwt;
  if (!token) return null;
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    const session = await dbGet('SELECT token FROM sessions WHERE token = ? AND expires > ?', [
      token,
      Date.now()
    ]);
    return session ? decoded : null;
  } catch (e) {
    return null;
  }
}

async function authenticateJWT(req, res, next) {
  const session = await getSession(req);
  if (!session) return res.status(401).json({ error: 'Please log in to continue' });
  req.user = session;
  next();
}

const isEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
const validPassword = (value) => value.length >= 8 && Buffer.byteLength(value, 'utf8') <= 72;
const PASSWORD_RULE = 'Password must be 8 to 72 characters long';

/* ------------------------------------------------------------------ *
 * API routes
 * ------------------------------------------------------------------ */
app.post('/api/signup', authLimiter, async (req, res) => {
  try {
    const username = String(req.body.username || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!username || !email || !password) {
      return res.status(400).json({ error: 'All fields are required' });
    }
    if (username.length < 2 || username.length > 50 || email.length > 254) {
      return res.status(400).json({ error: 'Name must be 2 to 50 characters' });
    }
    if (!isEmail(email)) return res.status(400).json({ error: 'Enter a valid email address' });
    if (!validPassword(password)) return res.status(400).json({ error: PASSWORD_RULE });

    const existing = await dbGet('SELECT id FROM users WHERE email = ? OR username = ?', [email, username]);
    if (existing) {
      return res.status(409).json({ error: 'That email or username is already registered' });
    }

    const hashed = await hashPassword(password);

    if (!REQUIRE_EMAIL_VERIFICATION) {
      const result = await dbRun(
        'INSERT INTO users (username, email, password, verified) VALUES (?, ?, ?, 1)',
        [username, email, hashed]
      );
      const user = { id: result.lastID, username, email };
      await startSession(res, user);
      return res.status(201).json({ success: true, loggedIn: true, user });
    }

    const token = crypto.randomBytes(32).toString('hex');
    await dbRun(
      'INSERT INTO users (username, email, password, verification_token, verified) VALUES (?, ?, ?, ?, 0)',
      [username, email, hashed, sha256(token)]
    );
    sendMail(email, 'Verify your BluHarbor account', `${BASE_URL}/api/verify-email?token=${token}`);
    res.status(201).json({
      success: true,
      requiresVerification: true,
      message: 'Account created. Check your email to verify it before logging in.',
      devNote: IS_PROD ? undefined : 'Email sending is not set up yet: the link was printed in the server terminal.'
    });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Signup failed. Please try again.' });
  }
});

app.get('/api/verify-email', async (req, res) => {
  try {
    const token = String(req.query.token || '');
    if (!token) return res.redirect('/login?verified=0');

    const user = await dbGet('SELECT id FROM users WHERE verification_token = ?', [sha256(token)]);
    if (!user) return res.redirect('/login?verified=0');

    await dbRun('UPDATE users SET verified = 1, verification_token = NULL WHERE id = ?', [user.id]);
    res.redirect('/login?verified=1');
  } catch (error) {
    console.error('Verification error:', error);
    res.redirect('/login?verified=0');
  }
});

app.post('/api/login', authLimiter, async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required' });
    }

    const user = await dbGet('SELECT * FROM users WHERE email = ?', [email]);
    const passwordOk = await comparePasswords(password, user ? user.password : DUMMY_HASH);
    if (!user || !passwordOk) {
      return res.status(401).json({ error: 'Incorrect email or password' });
    }
    if (!user.verified) {
      return res.status(403).json({ error: 'Please verify your email before logging in' });
    }

    await startSession(res, user);
    res.json({
      success: true,
      user: { id: user.id, username: user.username, email: user.email }
    });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Login failed. Please try again.' });
  }
});

// Lightweight "who am I" used by the website header. Never returns 401.
app.get('/api/me', async (req, res) => {
  try {
    const session = await getSession(req);
    if (!session) return res.json({ user: null });
    const user = await dbGet('SELECT id, username, email FROM users WHERE id = ?', [session.userId]);
    res.json({ user: user || null });
  } catch (error) {
    res.json({ user: null });
  }
});

app.get('/api/dashboard', authenticateJWT, async (req, res) => {
  try {
    const user = await dbGet(
      'SELECT id, username, email, verified, created_at FROM users WHERE id = ?',
      [req.user.userId]
    );
    if (!user) return res.status(404).json({ error: 'User not found' });
    res.json({ success: true, user: { ...user, verified: !!user.verified } });
  } catch (error) {
    console.error('Dashboard error:', error);
    res.status(500).json({ error: 'Could not load your account' });
  }
});

app.post('/api/forgot-password', authLimiter, async (req, res) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email || !isEmail(email)) return res.status(400).json({ error: 'Enter a valid email address' });

    const user = await dbGet('SELECT id FROM users WHERE email = ?', [email]);
    if (user) {
      const token = crypto.randomBytes(32).toString('hex');
      const expires = new Date(Date.now() + 60 * 60 * 1000).toISOString();
      await dbRun('UPDATE users SET reset_password_token = ?, reset_password_expires = ? WHERE id = ?', [
        sha256(token),
        expires,
        user.id
      ]);
      sendMail(email, 'Reset your BluHarbor password', `${BASE_URL}/reset-password?token=${token}`);
    }

    // Same answer whether or not the account exists.
    res.json({
      success: true,
      message: 'If an account exists for that email, a reset link is on its way.',
      devNote: IS_PROD ? undefined : 'Email sending is not set up yet: the reset link was printed in the server terminal.'
    });
  } catch (error) {
    console.error('Forgot password error:', error);
    res.status(500).json({ error: 'Request failed. Please try again.' });
  }
});

app.post('/api/reset-password', authLimiter, async (req, res) => {
  try {
    const token = String(req.body.token || '');
    const password = String(req.body.password || '');

    if (!token) return res.status(400).json({ error: 'This reset link is not valid' });
    if (!validPassword(password)) return res.status(400).json({ error: PASSWORD_RULE });

    const user = await dbGet(
      'SELECT id FROM users WHERE reset_password_token = ? AND reset_password_expires > ?',
      [sha256(token), new Date().toISOString()]
    );
    if (!user) {
      return res.status(400).json({ error: 'This reset link is invalid or has expired' });
    }

    const hashed = await hashPassword(password);
    await dbRun(
      `UPDATE users SET password = ?, reset_password_token = NULL, reset_password_expires = NULL WHERE id = ?`,
      [hashed, user.id]
    );
    await dbRun('DELETE FROM sessions WHERE user_id = ?', [user.id]);

    res.clearCookie('jwt', cookieOptions());
    res.json({ success: true, message: 'Password updated. You can log in now.' });
  } catch (error) {
    console.error('Reset password error:', error);
    res.status(500).json({ error: 'Password reset failed. Please try again.' });
  }
});

app.post('/api/logout', async (req, res) => {
  try {
    const token = req.cookies && req.cookies.jwt;
    if (token) await dbRun('DELETE FROM sessions WHERE token = ?', [token]);
    res.clearCookie('jwt', cookieOptions());
    res.json({ success: true });
  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({ error: 'Logout failed' });
  }
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

/* ------------------------------------------------------------------ *
 * Pages (only the "public" folder is served - never the database or code)
 * ------------------------------------------------------------------ */
app.get('/dashboard', async (req, res) => {
  const session = await getSession(req);
  if (!session) return res.redirect('/login?next=dashboard');
  res.sendFile(path.join(PUBLIC_DIR, 'dashboard.html'));
});

// Logged-in people have no reason to see login/signup again.
for (const page of ['login', 'signup']) {
  app.get(`/${page}`, async (req, res, next) => {
    const session = await getSession(req);
    if (session && !req.query.verified) return res.redirect('/dashboard');
    next();
  });
}

app.use(express.static(PUBLIC_DIR, { extensions: ['html'], index: 'index.html' }));

app.use((req, res) => {
  res
    .status(404)
    .type('html')
    .send('<!doctype html><meta charset="utf-8"><title>Not found</title>' +
      '<body style="font-family:system-ui;text-align:center;padding:80px 20px">' +
      '<h1>Page not found</h1><p><a href="/">Back to BluHarbor</a></p></body>');
});

// Bad JSON etc.
app.use((err, req, res, next) => {
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid request' });
  }
  console.error('Unexpected error:', err);
  if (res.headersSent) return next(err);
  res.status(500).json({ error: 'Something went wrong' });
});

process.on('unhandledRejection', (reason) => console.error('Unhandled rejection:', reason));

app.listen(PORT, () => {
  console.log(`\nBluHarbor is running ->  ${BASE_URL}`);
  console.log(`Email verification: ${REQUIRE_EMAIL_VERIFICATION ? 'ON' : 'OFF (users can log in right after signup)'}\n`);
});
