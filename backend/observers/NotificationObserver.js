// OFS-82: Observer pattern : an OBSERVER
//
// This observer listens for order status changes.
// When it hears about one, it saves an in-app notification for the customer.

const Notification = require('../models/Notification');

// OFS-82 (updated after the multi-item order change):
// Turn the flowers in an order into short text, for example "Rose × 2, Tulip × 1".
// New orders keep their flowers in the `items` list.
// Old orders (made before multi-item orders) only have one flowerName.
function describeFlowers(order) {
    // New order: one line for each flower in the items list
    if (order.items && order.items.length > 0) {
        const parts = [];
        for (const item of order.items) {
            parts.push(item.flowerName + ' × ' + item.quantity);
        }
        return parts.join(', ');
    }
    // Old order: only one flower
    return order.flowerName + ' × ' + order.quantity;
}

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

        const message = buildMessage(newStatus, describeFlowers(order));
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

module.exports = { NotificationObserver, buildMessage, describeFlowers };
