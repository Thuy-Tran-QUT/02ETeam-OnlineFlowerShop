const mongoose = require('mongoose');
const Validator = require('./Validator');

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const MAX_ITEMS = 10;

// The shop operates in Brisbane; EC2 runs in UTC, so "today" must be calculated in the shop's timezone
const todayInShopTimezone = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Australia/Brisbane' });

// Accepts both request shapes:
//   new:    { items: [{ flowerId, quantity }, ...] }
//   legacy: { flowerId, quantity }
const toItems = ({ items, flowerId, quantity } = {}) => {
    if (items !== undefined) return items;
    return [{ flowerId, quantity }];
};

class OrderValidator extends Validator {
    // today can be replaced in unit tests to get a fixed date
    constructor({ today = todayInShopTimezone } = {}) {
        super();
        this.today = today;
    }

    rules(data) {
        const { deliveryAddress, deliveryDate, cardMessage } = data;
        const errors = [...this.itemRules(toItems(data))];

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

    itemRules(items) {
        if (!Array.isArray(items) || items.length === 0) return ['The order must contain at least one flower'];
        if (items.length > MAX_ITEMS) return [`An order can contain at most ${MAX_ITEMS} different flowers`];

        const errors = [];
        // Only prefix messages with the line number when there is more than one line
        const label = (i) => (items.length > 1 ? `Item ${i + 1}: ` : '');
        const seen = new Set();

        items.forEach((item, i) => {
            const { flowerId, quantity } = item || {};
            if (!mongoose.isValidObjectId(flowerId)) {
                errors.push(`${label(i)}A valid flower must be selected`);
            } else if (seen.has(String(flowerId))) {
                errors.push(`${label(i)}The same flower appears more than once; change its quantity instead`);
            } else {
                seen.add(String(flowerId));
            }

            const q = Number(quantity);
            if (!Number.isInteger(q) || q < 1) errors.push(`${label(i)}Quantity must be a whole number of at least 1`);
        });
        return errors;
    }
}

OrderValidator.todayInShopTimezone = todayInShopTimezone;
OrderValidator.toItems = toItems;
OrderValidator.MAX_ITEMS = MAX_ITEMS;

module.exports = OrderValidator;