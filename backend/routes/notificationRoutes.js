// OFS-83: the notification routes
//
// A route connects an API address to the controller code that answers it.
// Before the controller runs, two middleware checks run in order:
// a. protect      : is the user logged in? If not, reply 401.
//  b. customerOnly : is the user a customer? If not (e.g. an admin), reply 403.

const express = require('express');
const { getMyNotifications } = require('../controllers/notificationController');
const { protect, customerOnly } = require('../middleware/authMiddleware');

const router = express.Router();

// GET /api/notifications then  the logged-in customer's notifications
router.get('/', protect, customerOnly, getMyNotifications);

module.exports = router;
