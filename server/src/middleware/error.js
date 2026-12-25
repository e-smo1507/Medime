export class AppError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.details = details;
  }
}

export function asyncHandler(handler) {
  return function wrapped(req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

export function notFound(req, res, next) {
  if (req.path.startsWith('/api')) {
    return res.status(404).json({ error: 'API route not found.' });
  }
  return next();
}

export function errorHandler(err, req, res, _next) {
  if (res.headersSent) return;

  let status = err.status || err.statusCode || 500;
  let message = err.message || 'Something went wrong. Please try again.';

  if (err.name === 'MulterError') {
    status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
    message =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'That file is too large. Please upload a file under the size limit.'
        : `Upload error: ${err.message}`;
  } else if (err.name === 'ValidationError') {
    status = 400;
    message = Object.values(err.errors || {})
      .map((item) => item.message)
      .join(' ');
  } else if (err.name === 'CastError') {
    status = 400;
    message = 'That identifier is not valid.';
  } else if (err.code === 11000) {
    status = 409;
    message = 'An account with that email already exists.';
  } else if (err.type === 'entity.parse.failed') {
    status = 400;
    message = 'The request body is not valid JSON.';
  } else if (err.type === 'entity.too.large') {
    status = 413;
    message = 'The request is too large.';
  }

  if (status >= 500) {
    console.error('[medime] request failed:', err);
    if (process.env.NODE_ENV === 'production') {
      message = 'Something went wrong on our side. Please try again.';
    }
  }

  res.status(status).json({ error: message });
}
