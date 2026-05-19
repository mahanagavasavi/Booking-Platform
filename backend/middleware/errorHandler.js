const { error } = require('../utils/response');

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  console.error(`[${new Date().toISOString()}] ${err.stack || err.message}`);

  // PostgreSQL unique violation
  if (err.code === '23505') {
    return error(res, 'A record with this value already exists', 409);
  }

  // PostgreSQL foreign key violation
  if (err.code === '23503') {
    return error(res, 'Referenced record does not exist', 400);
  }

  const statusCode = err.statusCode || 500;
  const message = process.env.NODE_ENV === 'production' ? 'Internal server error' : err.message;

  return error(res, message, statusCode);
};

module.exports = errorHandler;
