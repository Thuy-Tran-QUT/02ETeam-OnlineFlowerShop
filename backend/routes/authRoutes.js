
const express = require('express');
const { registerUser, registerAdmin, loginUser, updateUserProfile, getProfile, getUsers } = require('../controllers/authController');
const { protect, adminOnly } = require('../middleware/authMiddleware');
const router = express.Router();

router.post('/register', registerUser);
router.post('/register-admin', registerAdmin);
router.post('/login', loginUser);
router.get('/profile', protect, getProfile);
router.get('/users', protect, adminOnly, getUsers);
router.put('/profile', protect, updateUserProfile);

module.exports = router;
