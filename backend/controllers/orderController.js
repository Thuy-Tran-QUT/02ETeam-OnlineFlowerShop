const mongoose = require('mongoose');
const Order = require('../models/Order');
const { STATUS_TRANSITIONS } = require('../models/Order');
const Flower = require('../models/Flower');
const { orderStatusSubject } = require('../observers/OrderStatusSubject');

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

// The shop operates in Brisbane; EC2 runs in UTC, so "today" must be calculated in the shop's timezone
const todayInShopTimezone = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Australia/Brisbane' });

const validateOrder = ({ flowerId, quantity, deliveryAddress, deliveryDate, cardMessage }) => {
    const errors = [];
    if (!mongoose.isValidObjectId(flowerId)) errors.push('A valid flower must be selected');

    const q = Number(quantity);
    if (!Number.isInteger(q) || q < 1) errors.push('Quantity must be a whole number of at least 1');

    if (!deliveryAddress || !String(deliveryAddress).trim()) errors.push('Delivery address is required');
    else if (String(deliveryAddress).trim().length > 200) errors.push('Delivery address must be 200 characters or fewer');

    if (!deliveryDate || !DATE_PATTERN.test(deliveryDate) || Number.isNaN(Date.parse(deliveryDate))) {
        errors.push('A valid delivery date is required');
    } else if (deliveryDate < todayInShopTimezone()) {
        errors.push('Delivery date cannot be in the past');
    }

    if (cardMessage && String(cardMessage).length > 200) errors.push('Card message must be 200 characters or fewer');
    return errors;
};

const placeOrder = async (req, res) => {
    const errors = validateOrder(req.body);
    if (errors.length) return res.status(400).json({ message: errors.join('. '), errors });

    const { flowerId, deliveryAddress, deliveryDate, cardMessage } = req.body;
    const quantity = Number(req.body.quantity);

    try {
        // Decrease stock only if enough is available, in a single atomic update,
        // so two customers cannot buy the last item at the same time
        const flower = await Flower.findOneAndUpdate(
            { _id: flowerId, stock: { $gte: quantity } },
            { $inc: { stock: -quantity } },
            { new: true }
        );

        if (!flower) {
            const existing = await Flower.findById(flowerId);
            if (!existing) return res.status(404).json({ message: 'Flower not found' });
            return res.status(400).json({
                message: existing.stock === 0 ? `${existing.name} is out of stock` : `Only ${existing.stock} left in stock`,
            });
        }

        try {
            const order = await Order.create({
                customerId: req.user.id,
                flowerId: flower._id,
                flowerName: flower.name,
                unitPrice: flower.price,
                quantity,
                totalPrice: Math.round(flower.price * quantity * 100) / 100,
                deliveryAddress: deliveryAddress.trim(),
                deliveryDate,
                cardMessage: cardMessage ? cardMessage.trim() : '',
            });
            return res.status(201).json(order);
        } catch (error) {
            // Put the stock back if the order could not be saved
            await Flower.updateOne({ _id: flower._id }, { $inc: { stock: quantity } });
            throw error;
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getMyOrders = async (req, res) => {
    try {
        // Only the logged-in customer's orders, newest first
        const orders = await Order.find({ customerId: req.user.id }).sort({ createdAt: -1 });
        res.json(orders);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getAllOrders = async (req, res) => {
    try {
        const orders = await Order.find()
            .populate('customerId', 'name email')
            .sort({ createdAt: -1 });
        res.json(orders);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const updateOrderStatus = async (req, res) => {
    const { status } = req.body;
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Order not found' });

    try {
        const current = await Order.findById(req.params.id);
        if (!current) return res.status(404).json({ message: 'Order not found' });

        const allowed = STATUS_TRANSITIONS[current.status] || [];
        if (!allowed.includes(status)) {
            return res.status(400).json({
                message: allowed.length
                    ? `A ${current.status} order can only be changed to: ${allowed.join(', ')}`
                    : `This order is already ${current.status} and cannot be changed`,
            });
        }

        // Update only if the status has not changed in the meantime,
        // so the same order cannot be cancelled twice and restock twice
        const order = await Order.findOneAndUpdate(
            { _id: current._id, status: current.status },
            { status },
            { new: true }
        );
        if (!order) return res.status(409).json({ message: 'Order was updated by someone else. Please refresh.' });

        if (status === 'Cancelled') {
            // Return the items to stock (no effect if the flower has since been deleted)
            await Flower.updateOne({ _id: order.flowerId }, { $inc: { stock: order.quantity } });
        }

        // OFS-82: tell the subject that this order's status has changed.
        // The subject then tells every observer, for example the NotificationObserver,
        // which saves an in-app notification for the customer.
        // This controller does not need to know how notifications work.
        // If saving a notification fails, notify() catches the error,
        // so the status change below still succeeds.
        await orderStatusSubject.notify({ order, previousStatus: current.status, newStatus: status });

        await order.populate('customerId', 'name email');
        res.json(order);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

    module.exports = { placeOrder, getMyOrders, getAllOrders, updateOrderStatus, validateOrder };
