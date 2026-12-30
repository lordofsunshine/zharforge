export class HttpError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
  }
}

export class ValidationError extends HttpError {
  constructor(message) {
    super(message, 400);
    this.name = 'ValidationError';
  }
}

export class TokenError extends HttpError {
  constructor(message) {
    super(message, 400);
    this.name = 'TokenError';
  }
}

export class NotFoundError extends HttpError {
  constructor(message = 'Not found.') {
    super(message, 404);
    this.name = 'NotFoundError';
  }
}

export class ConflictError extends HttpError {
  constructor(message = 'This record was changed in another session. Reload the page and try again.') {
    super(message, 409);
    this.name = 'ConflictError';
  }
}
