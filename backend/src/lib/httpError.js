export function httpError(res, status, message, fields) {
  return res.status(status).json({
    error: message,
    ...(fields ? { fields } : {}),
  });
}
