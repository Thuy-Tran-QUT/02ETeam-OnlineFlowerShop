const Validator = require('./Validator');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

class RegistrationValidator extends Validator {
    rules({ name, email, password }) {
        const errors = [];
        if (!name || !String(name).trim()) errors.push('Name is required');
        if (!email || !EMAIL_PATTERN.test(String(email).trim())) errors.push('A valid email address is required');
        if (!password || String(password).length < 6) errors.push('Password must be at least 6 characters');
        return errors;
    }
}

class LoginValidator extends Validator {
    rules({ email, password }) {
        return !email || !password ? ['Email and password are required'] : [];
    }
}

module.exports = { RegistrationValidator, LoginValidator, EMAIL_PATTERN };
