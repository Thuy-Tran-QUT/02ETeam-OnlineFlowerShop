const express = require('express');
const { getFlowers, getFlowerById, addFlower, updateFlower, deleteFlower } = require('../controllers/flowerController');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const router = express.Router();

router.route('/').get(getFlowers).post(protect, adminOnly, addFlower);
router.route('/:id').get(getFlowerById).put(protect, adminOnly, updateFlower).delete(protect, adminOnly, deleteFlower);
module.exports = router;