const mongoose = require('mongoose');

const ORDER_STATUSES = ['Pending', 'Delivered', 'Cancelled'];

const STATUS_TRANSITIONS = {
    Pending: ['Delivered', 'Cancelled'],
    Delivered: [],
    Cancelled: [],
};

const orderSchema = new mongoose.Schema(
    {
        customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        flowerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Flower', required: true },        
        flowerName: { type: String, required: true },
        unitPrice: { type: Number, required: true, min: 0.01 },
        quantity: { type: Number, required: true, min: 1 },
        totalPrice: { type: Number, required: true, min: 0.01 },
        deliveryAddress: { type: String, required: true, trim: true, maxlength: 200 },
        deliveryDate: { type: String, required: true }, // YYYY-MM-DD
        cardMessage: { type: String, trim: true, maxlength: 200, default: '' },
        status: { type: String, enum: ORDER_STATUSES, default: 'Pending' },
    },
    { timestamps: true }
);

module.exports = mongoose.model('Order', orderSchema);
module.exports.ORDER_STATUSES = ORDER_STATUSES;
module.exports.STATUS_TRANSITIONS = STATUS_TRANSITIONS;