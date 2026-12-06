const mongoose = require('mongoose');
const Order = require('../models/Order');
const { STATUS_TRANSITIONS } = require('../models/Order');
const asyncHandler = require('../utils/asyncHandler');
const { AppError, NotFoundError, ConflictError } = require('../errors/AppError');
const OrderService = require('../services/OrderService');

const orderService = new OrderService();
const { orderStatusSubject } = require('../observers/OrderStatusSubject'); // OFS-82

// Accepts { items: [{ flowerId, quantity }], deliveryAddress, deliveryDate, cardMessage }
const placeOrder = asyncHandler(async (req, res) => {
    const order = await orderService.placeOrder(req.user.id, req.body);
    res.status(201).json(order);
});

const getMyOrders = asyncHandler(async (req, res) => {
    // Only the logged-in customer's orders, newest first
    const orders = await Order.find({ customerId: req.user.id }).sort({ createdAt: -1 });
    res.json(orders);
});

const getAllOrders = asyncHandler(async (req, res) => {
    const orders = await Order.find().populate('customerId', 'name email').sort({ createdAt: -1 });
    res.json(orders);
});

const updateOrderStatus = asyncHandler(async (req, res) => {
    const { status } = req.body;
    if (!mongoose.isValidObjectId(req.params.id)) throw new NotFoundError('Order');

    const current = await Order.findById(req.params.id);
    if (!current) throw new NotFoundError('Order');

    const allowed = STATUS_TRANSITIONS[current.status] || [];
    if (!allowed.includes(status)) {
        throw new AppError(
            allowed.length
                ? `A ${current.status} order can only be changed to: ${allowed.join(', ')}`
                : `This order is already ${current.status} and cannot be changed`,
            400
        );
    }

    // Update only if the status has not changed in the meantime,
    // same order cannot be cancelled twice and restock twice
    const order = await Order.findOneAndUpdate(
        { _id: current._id, status: current.status },
        { status },
        { new: true }
    );
    if (!order) throw new ConflictError('Order was updated by someone else. Please refresh.');

    if (status === 'Cancelled') {       
        await orderService.restockOrder(order);
    }
    // OFS-82: tell the observers that the status has changed
    await orderStatusSubject.notify({ order, previousStatus: current.status, newStatus: status });
    await order.populate('customerId', 'name email');
    res.json(order);
});

module.exports = { placeOrder, getMyOrders, getAllOrders, updateOrderStatus };