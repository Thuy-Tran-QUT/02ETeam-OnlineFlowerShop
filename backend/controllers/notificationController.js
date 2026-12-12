// OFS-83: the notification controller
//
// A controller holds the code that runs when someone calls an API address.
// this one answers GET /api/notifications for the logged-in customer.

const Notification = require('../models/Notification');

// send back the logged-in customer's own notifications, newest first.
const getMyNotifications = async (req, res) => {
    try {
        // req.user was filled in by the "protect" middleware after it checked the login token.
        // We only search for this customer's notifications, so one customer can never see another customer's notifications.
        const notifications = await Notification.find({ customerId: req.user._id })
            .sort({ createdAt: -1 }); // -1 means newest first

        // 200 OK with the list. An empty list [] is fine: it means "no notifications yet".
        res.json(notifications);
    } catch (error) {
        // Something went wrong on the server, for example the database is not reachable
        res.status(500).json({ message: error.message });
    }
};

module.exports = { getMyNotifications };
