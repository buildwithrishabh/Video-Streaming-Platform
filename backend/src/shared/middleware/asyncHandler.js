// Wraps async Express routes so rejected promises go straight to errorMiddleware
export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
