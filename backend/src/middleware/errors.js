export function notFound(req, res) {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.path}` });
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  const isZod = error.name === 'ZodError';
  const status = error.status || (error.name === 'ValidationError' || isZod ? 400 : error.code === 11000 ? 409 : 500);
  if (status >= 500) console.error(error);
  const issues = isZod ? error.issues.map(issue => {
    const isShortPassword = issue.path[0] === 'password' && issue.code === 'too_small' && typeof issue.minimum === 'number';
    return { field: issue.path.join('.'), message: isShortPassword ? `Password must be at least ${issue.minimum} characters.` : issue.message };
  }) : undefined;
  const message = status >= 500 ? 'Something went wrong. Please try again.' : isZod ? 'Please check the submitted fields.' : error.message;
  res.status(status).json({ message, ...(issues ? { issues } : {}), ...(process.env.NODE_ENV !== 'production' && status >= 500 ? { detail: error.message } : {}) });
}
