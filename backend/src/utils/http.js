export function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

export function pageParams(query) {
  const parsedPage = Number.parseInt(query.page || '1', 10);
  const parsedLimit = Number.parseInt(query.limit || '20', 10);
  const page = Number.isFinite(parsedPage) ? Math.max(1, parsedPage) : 1;
  const limit = Number.isFinite(parsedLimit) ? Math.min(60, Math.max(1, parsedLimit)) : 20;
  return { page, limit, skip: (page - 1) * limit };
}
