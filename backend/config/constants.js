module.exports = {
  JWT_ACCESS_EXPIRES: process.env.JWT_ACCESS_EXPIRES || '15m',
  JWT_REFRESH_EXPIRES: process.env.JWT_REFRESH_EXPIRES || '7d',
  REFRESH_TOKEN_COOKIE: 'refreshToken',
  BCRYPT_ROUNDS: 12,
  SLOT_INTERVAL_MINS: 15, // slot granularity for availability checks
  MAX_BOOKING_DAYS_AHEAD: 60,
};
