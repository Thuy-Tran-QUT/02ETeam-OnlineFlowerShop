const { ValidationError } = require('../errors/AppError');

class Validator {
    constructor() {
        if (new.target === Validator) {
            throw new TypeError('Validator is abstract; extend it and implement rules()');
        }
    }

    rules(data) {
        throw new Error(`${this.constructor.name} must implement rules()`);
    }

    getErrors(data = {}) {
        return this.rules(data || {});
    }

    isValid(data = {}) {
        return this.getErrors(data).length === 0;
    }

    validate(data = {}) {
        const errors = this.getErrors(data);
        if (errors.length) throw new ValidationError(errors);
        return true;
    }
}

module.exports = Validator;
