const express = require('express');
const { placeOrder, getMyOrders, getAllOrders, updateOrderStatus } = require('../controllers/orderController');
const { protect, adminOnly, customerOnly } = require('../middleware/authMiddleware');
const router = express.Router();

router.route('/').post(protect, customerOnly, placeOrder).get(protect, adminOnly, getAllOrders);
router.get('/my', protect, customerOnly, getMyOrders);
router.put('/:id/status', protect, adminOnly, updateOrderStatus);

module.exports = router;