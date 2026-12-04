// OFS-82: Observer pattern - an OBSERVER
//
// This observer listens for order status changes.
// When it hears about one, it saves an in-app notification for the customer.

const Notification = require('../models/Notification');

// Build the text the customer will see
function buildMessage(newStatus, flowerName) {
    if (newStatus === 'Delivering') {
        return 'Your order of ' + flowerName + ' is on the way.';
    }
    if (newStatus === 'Delivered') {
        return 'Your order of ' + flowerName + ' has been delivered.';
    }
    if (newStatus === 'Cancelled') {
        return 'Your order of ' + flowerName + ' has been cancelled.';
    }
    // Any other status: no message
    return null;
}

class NotificationObserver {
    // The subject calls this method when an order's status changes
    async update(event) {
        const order = event.order;
        const newStatus = event.newStatus;

        const message = buildMessage(newStatus, order.flowerName);
        if (message === null) {
            return; // nothing to tell the customer
        }

        await Notification.create({
            customerId: order.customerId,
            orderId: order._id,
            status: newStatus,
            message: message,
        });
    }
}

module.exports = { NotificationObserver, buildMessage };
