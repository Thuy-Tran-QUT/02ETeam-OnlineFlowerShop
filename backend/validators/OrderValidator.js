const mongoose = require('mongoose');
const Validator = require('./Validator');

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const todayInShopTimezone = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Australia/Brisbane' });

class OrderValidator extends Validator {
    // today can be replaced in unit tests to get a fixed date
    constructor({ today = todayInShopTimezone } = {}) {
        super();
        this.today = today;
    }

    rules({ flowerId, quantity, deliveryAddress, deliveryDate, cardMessage }) {
        const errors = [];
        if (!mongoose.isValidObjectId(flowerId)) errors.push('A valid flower must be selected');

        const q = Number(quantity);
        if (!Number.isInteger(q) || q < 1) errors.push('Quantity must be a whole number of at least 1');

        if (!deliveryAddress || !String(deliveryAddress).trim()) errors.push('Delivery address is required');
        else if (String(deliveryAddress).trim().length > 200) errors.push('Delivery address must be 200 characters or fewer');

        if (!deliveryDate || !DATE_PATTERN.test(deliveryDate) || Number.isNaN(Date.parse(deliveryDate))) {
            errors.push('A valid delivery date is required');
        } else if (deliveryDate < this.today()) {
            errors.push('Delivery date cannot be in the past');
        }

        if (cardMessage && String(cardMessage).length > 200) errors.push('Card message must be 200 characters or fewer');
        return errors;
    }
}

OrderValidator.todayInShopTimezone = todayInShopTimezone;

module.exports = OrderValidator;
