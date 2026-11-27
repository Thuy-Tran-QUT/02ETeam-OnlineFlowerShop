const mongoose = require('mongoose');

const flowerSchema = new mongoose.Schema(
    {
        name: { type: String, required: true, trim: true },
        description: { type: String, trim: true },
        price: { type: Number, required: true, min: 0.01 },
        stock: { type: Number, required: true, min: 0, default: 0 },
        category: {
            type: String,
            enum: ['Bouquet', 'Single stem', 'Arrangement', 'Plant'],
            default: 'Bouquet',
        },
        imageUrl: { type: String, trim: true },
    },
    { timestamps: true }
);

module.exports = mongoose.model('Flower', flowerSchema);