const express = require('express');
const Cart = require('../models/CartSchema');
const Product = require('../models/productSchema');
const authMiddleware = require('../middleware/auth');

const router = express.Router();

const flashUrl = (path, type, message) => `${path}?type=${type}&message=${encodeURIComponent(message)}`;

const getCart = async (userId) => {
    return Cart.findOneAndUpdate(
        { user: userId },
        { $setOnInsert: { user: userId, items: [] } },
        { new: true, upsert: true }
    );
};

const getCartWithProducts = async (userId) => {
    return Cart.findOne({ user: userId }).populate('items.product');
};

router.get('/cart', authMiddleware, async (req, res) => {
    try {
        const cart = await getCartWithProducts(req.user.userId);
        const items = cart
            ? cart.items.filter((item) => item.product)
            : [];

        const cartTotal = items.reduce((total, item) => {
            return total + (item.product.price * item.quantity);
        }, 0);

        res.render('cart', {
            user: req.user,
            items,
            cartTotal
        });
    } catch (error) {
        console.error('Error loading cart:', error);
        res.redirect(flashUrl('/home', 'error', 'Something went wrong while loading your cart'));
    }
});

router.post('/cart/add/:productId', authMiddleware, async (req, res) => {
    try {
        const product = await Product.findById(req.params.productId);

        if (!product) {
            return res.redirect(flashUrl('/home', 'error', 'Product not found'));
        }

        if (product.stock <= 0) {
            return res.redirect(flashUrl(`/products/${product._id}`, 'error', 'Product is out of stock'));
        }

        const cart = await getCart(req.user.userId);
        const existingItem = cart.items.find((item) => item.product.toString() === product._id.toString());

        if (existingItem) {
            if (existingItem.quantity >= product.stock) {
                return res.redirect(flashUrl('/cart', 'error', 'Cannot add more than available stock'));
            }
            existingItem.quantity += 1;
        } else {
            cart.items.push({
                product: product._id,
                quantity: 1
            });
        }

        await cart.save();
        return res.redirect(flashUrl('/cart', 'success', 'Product added to cart'));
    } catch (error) {
        console.error('Error adding product to cart:', error);
        return res.redirect(flashUrl('/home', 'error', 'Something went wrong while adding product to cart'));
    }
});

router.post('/cart/increase/:productId', authMiddleware, async (req, res) => {
    try {
        const cart = await getCart(req.user.userId);
        const product = await Product.findById(req.params.productId);
        const item = cart.items.find((cartItem) => cartItem.product.toString() === req.params.productId);

        if (!product || !item) {
            return res.redirect(flashUrl('/cart', 'error', 'Cart item not found'));
        }

        if (item.quantity >= product.stock) {
            return res.redirect(flashUrl('/cart', 'error', 'Cannot add more than available stock'));
        }

        item.quantity += 1;
        await cart.save();
        return res.redirect('/cart');
    } catch (error) {
        console.error('Error increasing cart quantity:', error);
        return res.redirect(flashUrl('/cart', 'error', 'Something went wrong while updating your cart'));
    }
});

router.post('/cart/decrease/:productId', authMiddleware, async (req, res) => {
    try {
        const cart = await getCart(req.user.userId);
        const item = cart.items.find((cartItem) => cartItem.product.toString() === req.params.productId);

        if (!item) {
            return res.redirect(flashUrl('/cart', 'error', 'Cart item not found'));
        }

        if (item.quantity <= 1) {
            cart.items = cart.items.filter((cartItem) => cartItem.product.toString() !== req.params.productId);
        } else {
            item.quantity -= 1;
        }

        await cart.save();
        return res.redirect('/cart');
    } catch (error) {
        console.error('Error decreasing cart quantity:', error);
        return res.redirect(flashUrl('/cart', 'error', 'Something went wrong while updating your cart'));
    }
});

router.post('/cart/remove/:productId', authMiddleware, async (req, res) => {
    try {
        const cart = await getCart(req.user.userId);
        cart.items = cart.items.filter((item) => item.product.toString() !== req.params.productId);

        await cart.save();
        return res.redirect(flashUrl('/cart', 'success', 'Product removed from cart'));
    } catch (error) {
        console.error('Error removing product from cart:', error);
        return res.redirect(flashUrl('/cart', 'error', 'Something went wrong while removing product from cart'));
    }
});

module.exports = router;
