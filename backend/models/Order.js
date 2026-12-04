const mongoose = require('mongoose');

// OFS-81: orders now go Pending, Delivering , Delivered.
// An order can only be cancelled while it is still Pending.
const ORDER_STATUSES = ['Pending', 'Delivering', 'Delivered', 'Cancelled'];

const STATUS_TRANSITIONS = {
    Pending: ['Delivering', 'Cancelled'],
    Delivering: ['Delivered'],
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