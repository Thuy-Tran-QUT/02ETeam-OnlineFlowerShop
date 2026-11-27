const mongoose = require('mongoose');
const Flower = require('../models/Flower');

const CATEGORIES = Flower.schema.path('category').enumValues;

const validateFlower = ({ name, price, stock, category }) => {
    const errors = [];
    if (!name || !String(name).trim()) errors.push('Name is required');

    const p = Number(price);
    if (price === '' || price === null || !Number.isFinite(p) || p <= 0) {
        errors.push('Price must be greater than 0');
    }

    const s = Number(stock);
    if (stock === undefined || stock === null || stock === '' || !Number.isInteger(s) || s < 0) {
        errors.push('Stock must be a whole number of 0 or more');
    }

    if (category && !CATEGORIES.includes(category)) errors.push('Invalid category');
    return errors;
};

const getFlowers = async (req, res) => {
    try {
        const flowers = await Flower.find().sort({ createdAt: -1 });
        res.json(flowers);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const addFlower = async (req, res) => {
    const errors = validateFlower(req.body);
    if (errors.length) return res.status(400).json({ message: errors.join('. '), errors });

    const { name, description, price, stock, category, imageUrl } = req.body;
    try {
        const flower = await Flower.create({
            name: name.trim(),
            description,
            price: Number(price),
            stock: Number(stock),
            category,
            imageUrl,
        });
        res.status(201).json(flower);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const updateFlower = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Flower not found' });
    try {
        const flower = await Flower.findById(req.params.id);
        if (!flower) return res.status(404).json({ message: 'Flower not found' });

        // Validate the merged result so partial updates still obey the same rules as add
        const merged = { ...flower.toObject(), ...req.body };
        const errors = validateFlower(merged);
        if (errors.length) return res.status(400).json({ message: errors.join('. '), errors });

        flower.name = String(merged.name).trim();
        flower.description = merged.description;
        flower.price = Number(merged.price);
        flower.stock = Number(merged.stock);
        flower.category = merged.category;
        flower.imageUrl = merged.imageUrl;

        const updated = await flower.save();
        res.json(updated);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const deleteFlower = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Flower not found' });
    try {
        const flower = await Flower.findById(req.params.id);
        if (!flower) return res.status(404).json({ message: 'Flower not found' });

        await flower.deleteOne();
        res.json({ message: 'Flower deleted', id: req.params.id });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

const getFlowerById = async (req, res) => {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Flower not found' });
    try {
        const flower = await Flower.findById(req.params.id);
        if (!flower) return res.status(404).json({ message: 'Flower not found' });
        res.json(flower);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

module.exports = { getFlowers, addFlower, updateFlower, deleteFlower, validateFlower, getFlowerById };