// Express 5 сам перехватывает отклонённые промисы, но обёртка делает намерение явным.
export const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
