import { validationResult } from 'express-validator';

export function validateRequest(req, res, next) {
  const result = validationResult(req);
  if (result.isEmpty()) {
    return next();
  }

  const errors = result.array().map((err) => ({
    field: err.path || 'request',
    message: err.msg,
  }));

  return res.status(400).json({
    ok: false,
    message: errors[0]?.message || 'Validation failed.',
    errors,
  });
}

export function notFoundHandler(req, res) {
  return res.status(404).json({
    ok: false,
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, _req, res, _next) {
  void _next;
  const isProd = process.env.NODE_ENV === 'production';

  if (err?.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({
      ok: false,
      message: 'Uploaded image exceeds the maximum 5 MB file size limit.',
    });
  }

  if (err?.name === 'ValidationError') {
    const firstMsg =
      Object.values(err.errors || {})[0]?.message || 'Invalid field values.';
    return res.status(400).json({ ok: false, message: firstMsg });
  }

  if (err?.name === 'CastError') {
    return res.status(400).json({
      ok: false,
      message: 'Invalid identifier format.',
    });
  }

  if (err?.code === 11000) {
    const dupField = Object.keys(err.keyPattern || {})[0] || 'record';
    return res.status(409).json({
      ok: false,
      message: `A ${dupField} with this value already exists.`,
    });
  }

  const statusCode = err?.statusCode || err?.status || 500;
  if (!isProd && statusCode >= 500) {
    console.error('[API Error]', err);
  }

  return res.status(statusCode).json({
    ok: false,
    message:
      statusCode >= 500 && isProd
        ? 'Internal server error. Please try again later.'
        : err?.message || 'An unexpected error occurred.',
  });
}
