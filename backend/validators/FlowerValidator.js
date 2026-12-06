const Validator = require('./Validator');
const Flower = require('../models/Flower');

const CATEGORIES = Flower.schema.path('category').enumValues;

class FlowerValidator extends Validator {
    rules({ name, price, stock, category }) {
        const errors = [];
        if (!name || !String(name).trim()) errors.push('Name is required');

        const p = Number(price);
        if (price === '' || price === null || !Number.isFinite(p) || p <= 0) {
            errors.push('Price must be greater than 0');
        }

        const s = Number(stock);
        if (stock === undefined || stock === null || stock === '' || !Number.isInteger(s) || s < 0) {
            errors.push('Stock must be a whole number of 0 or more');
        }

        if (category && !CATEGORIES.includes(category)) errors.push('Invalid category');
        return errors;
    }
}

FlowerValidator.CATEGORIES = CATEGORIES;

module.exports = FlowerValidator;
