const bcrypt = require('bcryptjs');
const { query } = require('../config/db');
const { signAccessToken, signRefreshToken, verifyRefreshToken, hashToken } = require('../utils/jwt');
const { BCRYPT_ROUNDS } = require('../config/constants');

const register = async ({ firstName, lastName, email, password, businessName, phone }) => {
  // Check if email already exists
  const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length > 0) {
    const err = new Error('Email already registered');
    err.statusCode = 409;
    throw err;
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

  // Create business and user in a transaction
  const client = await query('BEGIN');

  try {
    const businessResult = await query(
      `INSERT INTO businesses (name, email, phone) VALUES ($1, $2, $3) RETURNING id`,
      [businessName, email, phone || null]
    );
    const businessId = businessResult.rows[0].id;

    const userResult = await query(
      `INSERT INTO users (business_id, email, password_hash, first_name, last_name, role)
       VALUES ($1, $2, $3, $4, $5, 'owner')
       RETURNING id, email, first_name, last_name, role, business_id`,
      [businessId, email, passwordHash, firstName, lastName]
    );

    await query('COMMIT');
    return userResult.rows[0];
  } catch (err) {
    await query('ROLLBACK');
    throw err;
  }
};

const login = async ({ email, password }) => {
  const result = await query(
    `SELECT u.id, u.email, u.password_hash, u.first_name, u.last_name, u.role,
            u.business_id, b.name as business_name
     FROM users u
     JOIN businesses b ON b.id = u.business_id
     WHERE u.email = $1 AND u.is_active = true`,
    [email]
  );

  if (result.rows.length === 0) {
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  const user = result.rows[0];
  const passwordMatch = await bcrypt.compare(password, user.password_hash);

  if (!passwordMatch) {
    const err = new Error('Invalid email or password');
    err.statusCode = 401;
    throw err;
  }

  await query('UPDATE users SET last_login_at = NOW() WHERE id = $1', [user.id]);

  const tokenPayload = {
    userId: user.id,
    businessId: user.business_id,
    role: user.role,
    email: user.email,
  };

  const accessToken = signAccessToken(tokenPayload);
  const refreshToken = signRefreshToken(tokenPayload);

  // Store hashed refresh token
  const tokenHash = hashToken(refreshToken);
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
  await query(
    `INSERT INTO refresh_tokens (user_id, token_hash, expires_at) VALUES ($1, $2, $3)`,
    [user.id, tokenHash, expiresAt]
  );

  const { password_hash, ...safeUser } = user;
  return { user: safeUser, accessToken, refreshToken };
};

const refreshAccessToken = async (refreshToken) => {
  let decoded;
  try {
    decoded = verifyRefreshToken(refreshToken);
  } catch {
    const err = new Error('Invalid refresh token');
    err.statusCode = 401;
    throw err;
  }

  const tokenHash = hashToken(refreshToken);
  const stored = await query(
    `SELECT id FROM refresh_tokens WHERE token_hash = $1 AND expires_at > NOW()`,
    [tokenHash]
  );

  if (stored.rows.length === 0) {
    const err = new Error('Refresh token expired or revoked');
    err.statusCode = 401;
    throw err;
  }

  const tokenPayload = {
    userId: decoded.userId,
    businessId: decoded.businessId,
    role: decoded.role,
    email: decoded.email,
  };

  const newAccessToken = signAccessToken(tokenPayload);
  return { accessToken: newAccessToken };
};

const logout = async (refreshToken) => {
  if (!refreshToken) return;
  const tokenHash = hashToken(refreshToken);
  await query('DELETE FROM refresh_tokens WHERE token_hash = $1', [tokenHash]);
};

module.exports = { register, login, refreshAccessToken, logout };
