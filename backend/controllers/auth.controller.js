const authService = require('../services/auth.service');
const asyncHandler = require('../utils/asyncHandler');
const { success, error } = require('../utils/response');
const { REFRESH_TOKEN_COOKIE } = require('../config/constants');

const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'strict',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
};

const register = asyncHandler(async (req, res) => {
  const { firstName, lastName, email, password, businessName, phone } = req.body;
  const user = await authService.register({ firstName, lastName, email, password, businessName, phone });
  return success(res, { user }, 'Registration successful', 201);
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const { user, accessToken, refreshToken } = await authService.login({ email, password });

  res.cookie(REFRESH_TOKEN_COOKIE, refreshToken, COOKIE_OPTIONS);
  return success(res, { user, accessToken }, 'Login successful');
});

const refresh = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies[REFRESH_TOKEN_COOKIE];
  if (!refreshToken) {
    return error(res, 'No refresh token', 401);
  }
  const { accessToken } = await authService.refreshAccessToken(refreshToken);
  return success(res, { accessToken }, 'Token refreshed');
});

const logout = asyncHandler(async (req, res) => {
  const refreshToken = req.cookies[REFRESH_TOKEN_COOKIE];
  await authService.logout(refreshToken);
  res.clearCookie(REFRESH_TOKEN_COOKIE);
  return success(res, {}, 'Logged out successfully');
});

const me = asyncHandler(async (req, res) => {
  return success(res, { user: req.user }, 'User info');
});

module.exports = { register, login, refresh, logout, me };
