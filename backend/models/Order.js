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

const orderItemSchema = new mongoose.Schema(
    {
        flowerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Flower', required: true },
        flowerName: { type: String, required: true },
        unitPrice: { type: Number, required: true, min: 0.01 },
        quantity: { type: Number, required: true, min: 1 },
        subtotal: { type: Number, required: true, min: 0.01 },
    },
    { _id: false }
);

const orderSchema = new mongoose.Schema(
    {
        customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
        items: { type: [orderItemSchema], default: [] },

        // Legacy single-flower fields: only set on orders created before multi-item orders.
        // New orders use `items`; these stay so old orders can still be read.
        flowerId: { type: mongoose.Schema.Types.ObjectId, ref: 'Flower' },
        flowerName: { type: String },
        unitPrice: { type: Number },
        quantity: { type: Number },

        totalPrice: { type: Number, required: true, min: 0.01 },
        deliveryAddress: { type: String, required: true, trim: true, maxlength: 200 },
        deliveryDate: { type: String, required: true }, // YYYY-MM-DD
        cardMessage: { type: String, trim: true, maxlength: 200, default: '' },
        status: { type: String, enum: ORDER_STATUSES, default: 'Pending' },
    },
    {
        timestamps: true,
        toJSON: {
            // API responses always contain `items`, also for legacy orders
            transform: (doc, ret) => {
                if ((!ret.items || ret.items.length === 0) && ret.flowerName) {
                    ret.items = [{
                        flowerId: ret.flowerId,
                        flowerName: ret.flowerName,
                        unitPrice: ret.unitPrice,
                        quantity: ret.quantity,
                        subtotal: ret.totalPrice,
                    }];
                }
                return ret;
            },
        },
    }
);

module.exports = mongoose.model('Order', orderSchema);
module.exports.ORDER_STATUSES = ORDER_STATUSES;
module.exports.STATUS_TRANSITIONS = STATUS_TRANSITIONS;