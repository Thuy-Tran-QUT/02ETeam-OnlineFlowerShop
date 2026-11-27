const crypto = require('crypto');

const User = require('../models/User');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

const generateToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const validateRegistration = ({ name, email, password }) => {
    const errors = [];
    if (!name || !String(name).trim()) errors.push('Name is required');
    if (!email || !EMAIL_PATTERN.test(String(email).trim())) errors.push('A valid email address is required');
    if (!password || String(password).length < 6) errors.push('Password must be at least 6 characters');
    return errors;
};

const registerUser = async (req, res) => {
    const errors = validateRegistration(req.body);
    if (errors.length) return res.status(400).json({ message: errors.join('. '), errors });

    const name = req.body.name.trim();
    const email = req.body.email.trim().toLowerCase();
    const { password } = req.body;
    try {
        const userExists = await User.findOne({ email });
        if (userExists) return res.status(400).json({ message: 'An account with this email already exists' });

        const user = await User.create({ name, email, password });
        res.status(201).json({ id: user.id, name: user.name, email: user.email, role: user.role, token: generateToken(user.id) });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const isValidAdminCode = (code) => {
    const secret = process.env.ADMIN_SECRET;
    if (!secret || !code) return false;
    const a = Buffer.from(String(code));
    const b = Buffer.from(secret);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const registerAdmin = async (req, res) => {
    const { name, email, password, adminCode } = req.body;
    if (!isValidAdminCode(adminCode)) {
        return res.status(403).json({ message: 'Invalid admin code' });
    }

    const errors = validateRegistration(req.body);
    if (errors.length) return res.status(400).json({ message: errors.join('. '), errors });

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    try {
        const userExists = await User.findOne({ email: cleanEmail });
        if (userExists) return res.status(400).json({ message: 'An account with this email already exists' });

        const user = await User.create({ name: cleanName, email: cleanEmail, password, role: 'admin' });
        res.status(201).json({ id: user.id, name: user.name, email: user.email, role: user.role, token: generateToken(user.id) });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const loginUser = async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) return res.status(400).json({ message: 'Email and password are required' });
    try {
        const user = await User.findOne({ email: String(email).trim().toLowerCase() });
        if (user && (await bcrypt.compare(password, user.password))) {
            res.json({ id: user.id, name: user.name, email: user.email, role: user.role, token: generateToken(user.id) });
        } else {
            res.status(401).json({ message: 'Invalid email or password' });
        }
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getProfile = async (req, res) => {
    try {
      const user = await User.findById(req.user.id);
      if (!user) {
        return res.status(404).json({ message: 'User not found' });
      }
  
      res.status(200).json({
        name: user.name,
        email: user.email,
        university: user.university,
        address: user.address,
        role: user.role,
      });
    } catch (error) {
      res.status(500).json({ message: 'Server error', error: error.message });
    }
  };

const updateUserProfile = async (req, res) => {
    try {
        const user = await User.findById(req.user.id);
        if (!user) return res.status(404).json({ message: 'User not found' });

        const { name, email, university, address } = req.body;
        user.name = name || user.name;
        user.email = email || user.email;
        user.university = university || user.university;
        user.address = address || user.address;

        const updatedUser = await user.save();
        res.json({ id: updatedUser.id, name: updatedUser.name, email: updatedUser.email, university: updatedUser.university, address: updatedUser.address, token: generateToken(updatedUser.id) });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getUsers = async (req, res) => {
    try {
        const users = await User.find().select('-password');
        res.json(users);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = { registerUser, registerAdmin, loginUser, updateUserProfile, getProfile, getUsers };
