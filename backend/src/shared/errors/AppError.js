export function AppError(message, statusCode = 500, code = "INTERNAL_ERROR", details = null) {
  Error.call(this, message);

  this.message = message;
  this.statusCode = statusCode;
  this.code = code;
  this.details = details;
  this.isOperational = true;

  Error.captureStackTrace(this, AppError);
}

AppError.prototype = Object.create(Error.prototype);
AppError.prototype.constructor = AppError;