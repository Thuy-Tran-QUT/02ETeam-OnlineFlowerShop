const mongoose = require('mongoose');
const Order = require('../models/Order');
const { STATUS_TRANSITIONS } = require('../models/Order');
const Flower = require('../models/Flower');
const asyncHandler = require('../utils/asyncHandler');
const { AppError, NotFoundError, ConflictError } = require('../errors/AppError');
const OrderValidator = require('../validators/OrderValidator');

const orderValidator = new OrderValidator();

const placeOrder = asyncHandler(async (req, res) => {
    orderValidator.validate(req.body);

    const { flowerId, deliveryAddress, deliveryDate, cardMessage } = req.body;
    const quantity = Number(req.body.quantity);

    // Decrease stock only if enough is available, in a single atomic update,
    // so two customers cannot buy the last item at the same time
    const flower = await Flower.findOneAndUpdate(
        { _id: flowerId, stock: { $gte: quantity } },
        { $inc: { stock: -quantity } },
        { new: true }
    );

    if (!flower) {
        const existing = await Flower.findById(flowerId);
        if (!existing) throw new NotFoundError('Flower');
        throw new AppError(
            existing.stock === 0 ? `${existing.name} is out of stock` : `Only ${existing.stock} left in stock`,
            400
        );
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
        res.status(201).json(order);
    } catch (error) {
        // Put the stock back if the order could not be saved
        await Flower.updateOne({ _id: flower._id }, { $inc: { stock: quantity } });
        throw error;
    }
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
    // so the same order cannot be cancelled twice and restock twice
    const order = await Order.findOneAndUpdate(
        { _id: current._id, status: current.status },
        { status },
        { new: true }
    );
    if (!order) throw new ConflictError('Order was updated by someone else. Please refresh.');

    if (status === 'Cancelled') {
        // Return the items to stock (no effect if the flower has since been deleted)
        await Flower.updateOne({ _id: order.flowerId }, { $inc: { stock: order.quantity } });
    }

    await order.populate('customerId', 'name email');
    res.json(order);
});

module.exports = { placeOrder, getMyOrders, getAllOrders, updateOrderStatus };
