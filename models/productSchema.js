const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
{
    name: {
        type: String,
        required: true
    },

    description: {
        type: String,
        required: true
    },

    price: {
        type: Number,
        required: true
    },

    category: {
        type: String,
        required: true
    },

    stock: {
        type: Number,
        required: true,
        default: 0
    },

    // For new uploads we store binary data in MongoDB
    image: {
        data: Buffer,
        contentType: String
    },

    // Backwards-compatible public URL (optional)
    imageUrl: {
        type: String
    }
},
{
    timestamps: true
}
);

module.exports = mongoose.model('Product', productSchema);