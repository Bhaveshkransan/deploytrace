export function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: 'The requested route was not found.',
      details: [],
    },
  });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  const isJsonError = error?.type === 'entity.parse.failed';
  const isTooLarge = error?.type === 'entity.too.large';
  const status = isJsonError ? 400 : isTooLarge ? 413 : 500;
  const code = isJsonError
    ? 'INVALID_JSON'
    : isTooLarge
      ? 'PAYLOAD_TOO_LARGE'
      : 'INTERNAL_ERROR';
  const message = isJsonError
    ? 'Request body contains invalid JSON.'
    : isTooLarge
      ? 'Request body exceeds the allowed size.'
      : 'An unexpected error occurred.';

  res.status(status).json({
    error: {
      code,
      message,
      details: [],
    },
  });
}
