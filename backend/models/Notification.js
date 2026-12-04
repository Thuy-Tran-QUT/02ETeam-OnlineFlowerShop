// OFS-82: the Notification model
//
// A notification is a short message for one customer about one of their orders,
// for example "Your order of Red Roses is on the way."
// Each notification is saved in MongoDB, in a collection called "notifications".

const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
    {
        // Which customer this notification belongs to
        customerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },

        // Which order the notification is about
        orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },

        // The order's new status, for example 'Delivering'
        status: { type: String, required: true },

        // The text the customer will read
        message: { type: String, required: true },

        // Has the customer read it yet? A new notification starts as unread.
        read: { type: Boolean, default: false },
    },
    // "timestamps" makes MongoDB add createdAt and updatedAt automatically
    { timestamps: true }
);

// An index works like the index at the back of a book.
// Customers always look up "my notifications, newest first",
// so this index lets MongoDB find them quickly without reading every notification.
// This helps the 1-second performance target in OFS-84.
notificationSchema.index({ customerId: 1, createdAt: -1 });

module.exports = mongoose.model('Notification', notificationSchema);
