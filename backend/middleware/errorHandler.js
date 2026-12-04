const { AppError } = require('../errors/AppError');

const errorHandler = (err, req, res, next) => {
    if (err instanceof AppError) {
        const body = { message: err.message };
        if (err.errors) body.errors = err.errors;
        return res.status(err.statusCode).json(body);
    }

    // Malformed JSON sent to express.json()
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ message: 'Request body is not valid JSON' });
    }

    if (process.env.NODE_ENV !== 'test') console.error(err);
    return res.status(500).json({ message: err.message || 'Server error' });
};


const notFound = (req, res) => {
    res.status(404).json({ message: `Route not found: ${req.method} ${req.originalUrl}` });
};

module.exports = { errorHandler, notFound };
