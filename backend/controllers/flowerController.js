const mongoose = require('mongoose');
const Flower = require('../models/Flower');
const asyncHandler = require('../utils/asyncHandler');
const { NotFoundError } = require('../errors/AppError');
const FlowerValidator = require('../validators/FlowerValidator');

const flowerValidator = new FlowerValidator();

// Invalid ids are reported as "not found" rather than a server error
const findFlowerOrFail = async (id) => {
    if (!mongoose.isValidObjectId(id)) throw new NotFoundError('Flower');
    const flower = await Flower.findById(id);
    if (!flower) throw new NotFoundError('Flower');
    return flower;
};

const getFlowers = asyncHandler(async (req, res) => {
    const flowers = await Flower.find().sort({ createdAt: -1 });
    res.json(flowers);
});

const getFlowerById = asyncHandler(async (req, res) => {
    res.json(await findFlowerOrFail(req.params.id));
});

const addFlower = asyncHandler(async (req, res) => {
    flowerValidator.validate(req.body);
    const { name, description, price, stock, category, imageUrl } = req.body;
    const flower = await Flower.create({
        name: name.trim(),
        description,
        price: Number(price),
        stock: Number(stock),
        category,
        imageUrl,
    });
    res.status(201).json(flower);
});

const updateFlower = asyncHandler(async (req, res) => {
    const flower = await findFlowerOrFail(req.params.id);

    // Validate the merged result so partial updates still obey the same rules as add
    const merged = { ...flower.toObject(), ...req.body };
    flowerValidator.validate(merged);

    flower.name = String(merged.name).trim();
    flower.description = merged.description;
    flower.price = Number(merged.price);
    flower.stock = Number(merged.stock);
    flower.category = merged.category;
    flower.imageUrl = merged.imageUrl;

    res.json(await flower.save());
});

const deleteFlower = asyncHandler(async (req, res) => {
    const flower = await findFlowerOrFail(req.params.id);
    await flower.deleteOne();
    res.json({ message: 'Flower deleted', id: req.params.id });
});

module.exports = { getFlowers, getFlowerById, addFlower, updateFlower, deleteFlower };
