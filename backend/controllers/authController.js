const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcrypt');

const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const { AppError, UnauthorizedError, ForbiddenError, NotFoundError } = require('../errors/AppError');
const { RegistrationValidator, LoginValidator } = require('../validators/UserValidator');

const registrationValidator = new RegistrationValidator();
const loginValidator = new LoginValidator();

const generateToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });

const toAuthResponse = (user) => ({
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    token: generateToken(user.id),
});

const isValidAdminCode = (code) => {
    const secret = process.env.ADMIN_SECRET;
    if (!secret || !code) return false;
    const a = Buffer.from(String(code));
    const b = Buffer.from(secret);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
};

const createAccount = async ({ name, email, password }, role) => {
    const cleanEmail = email.trim().toLowerCase();
    const userExists = await User.findOne({ email: cleanEmail });
    if (userExists) throw new AppError('An account with this email already exists', 400);
    return User.create({ name: name.trim(), email: cleanEmail, password, role });
};

const registerUser = asyncHandler(async (req, res) => {
    registrationValidator.validate(req.body);
    const user = await createAccount(req.body, 'customer');
    res.status(201).json(toAuthResponse(user));
});

const registerAdmin = asyncHandler(async (req, res) => {
    // The admin code is checked before anything else
    if (!isValidAdminCode(req.body.adminCode)) throw new ForbiddenError('Invalid admin code');
    registrationValidator.validate(req.body);
    const user = await createAccount(req.body, 'admin');
    res.status(201).json(toAuthResponse(user));
});

const loginUser = asyncHandler(async (req, res) => {
    loginValidator.validate(req.body);
    const { email, password } = req.body;
    const user = await User.findOne({ email: String(email).trim().toLowerCase() });
    if (!user || !(await bcrypt.compare(password, user.password))) {
        throw new UnauthorizedError('Invalid email or password');
    }
    res.json(toAuthResponse(user));
});

const getProfile = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.id);
    if (!user) throw new NotFoundError('User');
    res.status(200).json({
        name: user.name,
        email: user.email,
        university: user.university,
        address: user.address,
        role: user.role,
    });
});

const updateUserProfile = asyncHandler(async (req, res) => {
    const user = await User.findById(req.user.id);
    if (!user) throw new NotFoundError('User');

    const { name, email, university, address } = req.body;
    user.name = name || user.name;
    user.email = email || user.email;
    user.university = university || user.university;
    user.address = address || user.address;

    const updatedUser = await user.save();
    res.json({
        id: updatedUser.id,
        name: updatedUser.name,
        email: updatedUser.email,
        university: updatedUser.university,
        address: updatedUser.address,
        token: generateToken(updatedUser.id),
    });
});

const getUsers = asyncHandler(async (req, res) => {
    const users = await User.find().select('-password');
    res.json(users);
});

module.exports = { registerUser, registerAdmin, loginUser, updateUserProfile, getProfile, getUsers };
