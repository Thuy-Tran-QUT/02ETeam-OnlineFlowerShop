class AppError extends Error {
    constructor(message, statusCode = 500, errors) {
        super(message);
        this.name = this.constructor.name;
        this.statusCode = statusCode;
        if (errors) this.errors = errors;
    }
}

class ValidationError extends AppError {
    // errors: array of human-readable messages, e.g. ['Name is required']
    constructor(errors) {
        super(errors.join('. '), 400, errors);
    }
}

class UnauthorizedError extends AppError {
    constructor(message = 'Not authorized') {
        super(message, 401);
    }
}

class ForbiddenError extends AppError {
    constructor(message = 'Access denied') {
        super(message, 403);
    }
}

class NotFoundError extends AppError {
    // resource: 'Flower', 'Order', 'User' -> "Flower not found"
    constructor(resource = 'Resource') {
        super(`${resource} not found`, 404);
    }
}

class ConflictError extends AppError {
    constructor(message = 'Conflict') {
        super(message, 409);
    }
}

module.exports = {
    AppError,
    ValidationError,
    UnauthorizedError,
    ForbiddenError,
    NotFoundError,
    ConflictError,
};
