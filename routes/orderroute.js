const express = require('express');
const Cart = require('../models/CartSchema');
const Order = require('../models/orderSchema');
const User = require('../models/userSchema');
const Product = require('../models/productSchema');
const authMiddleware = require('../middleware/auth');
const adminAuth = require('../middleware/adminauth');

const router = express.Router();

const flashUrl = (path, type, message) => `${path}?type=${type}&message=${encodeURIComponent(message)}`;
const orderStatuses = ['Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'];

router.post('/checkout', authMiddleware, async (req, res) => {
    try {
        const cart = await Cart.findOne({ user: req.user.userId }).populate('items.product');

        if (!cart || cart.items.length === 0) {
            return res.redirect(flashUrl('/cart', 'error', 'Your cart is empty'));
        }

        const validItems = cart.items.filter((item) => item.product);

        if (validItems.length === 0) {
            cart.items = [];
            await cart.save();
            return res.redirect(flashUrl('/cart', 'error', 'Your cart items are no longer available'));
        }

        const products = validItems.map((item) => ({
            product: item.product._id,
            quantity: item.quantity,
            price: item.product.price
        }));

        const totalAmount = validItems.reduce((total, item) => {
            return total + (item.product.price * item.quantity);
        }, 0);

        const paymentMethod = req.body.paymentMethod === 'Online' ? 'Online' : 'Cash on Delivery';

        const order = await Order.create({
            user: req.user.userId,
            products,
            totalAmount,
            paymentMethod,
            paymentStatus: 'Pending',
            orderStatus: paymentMethod === 'Online' ? 'Pending' : 'Processing'
        });

        cart.items = [];
        await cart.save();

        if (paymentMethod === 'Online') {
            return res.redirect(`/payment/${order._id}`);
        }

        return res.redirect(flashUrl('/orders', 'success', 'Order placed successfully'));
    } catch (error) {
        console.error('Error placing order:', error);
        return res.redirect(flashUrl('/cart', 'error', 'Something went wrong while placing your order'));
    }
});

router.get('/payment/:orderId', authMiddleware, async (req, res) => {
    try {
        const order = await Order.findOne({
            _id: req.params.orderId,
            user: req.user.userId,
            paymentMethod: 'Online'
        });

        if (!order) {
            return res.status(404).render('ordererror', {
                user: req.user,
                message: 'Payment order not found'
            });
        }

        if (order.paymentStatus === 'Paid') {
            return res.redirect(flashUrl(`/orders/${order._id}`, 'success', 'Payment already completed'));
        }

        res.render('payment', {
            user: req.user,
            order
        });
    } catch (error) {
        console.error('Error loading payment page:', error);
        return res.status(404).render('ordererror', {
            user: req.user,
            message: 'Payment order not found'
        });
    }
});

router.post('/payment/:orderId', authMiddleware, async (req, res) => {
    try {
        const order = await Order.findOne({
            _id: req.params.orderId,
            user: req.user.userId,
            paymentMethod: 'Online'
        });

        if (!order) {
            return res.status(404).render('ordererror', {
                user: req.user,
                message: 'Payment order not found'
            });
        }

        order.paymentStatus = 'Paid';
        order.orderStatus = 'Processing';
        await order.save();

        return res.redirect(flashUrl(`/orders/${order._id}`, 'success', 'Payment completed successfully'));
    } catch (error) {
        console.error('Error processing payment:', error);
        return res.redirect(flashUrl('/orders', 'error', 'Something went wrong while processing payment'));
    }
});

router.get('/admin/dashboard', authMiddleware, adminAuth, async (req, res) => {
    try {
        const [
            totalUsers,
            totalProducts,
            totalOrders,
            revenueResult,
            pendingOrders,
            deliveredOrders
        ] = await Promise.all([
            User.countDocuments(),
            Product.countDocuments(),
            Order.countDocuments(),
            Order.aggregate([
                { $match: { paymentStatus: 'Paid' } },
                { $group: { _id: null, total: { $sum: '$totalAmount' } } }
            ]),
            Order.countDocuments({ orderStatus: 'Pending' }),
            Order.countDocuments({ orderStatus: 'Delivered' })
        ]);

        res.render('admindashboard', {
            user: req.user,
            stats: {
                totalUsers,
                totalProducts,
                totalOrders,
                totalRevenue: revenueResult[0] ? revenueResult[0].total : 0,
                pendingOrders,
                deliveredOrders
            }
        });
    } catch (error) {
        console.error('Error loading admin dashboard:', error);
        res.redirect(flashUrl('/admin', 'error', 'Something went wrong while loading dashboard'));
    }
});

router.get('/admin/orders', authMiddleware, adminAuth, async (req, res) => {
    try {
        const orders = await Order.find()
            .populate('user')
            .sort({ createdAt: -1 });

        res.render('adminorders', {
            user: req.user,
            orders,
            orderStatuses
        });
    } catch (error) {
        console.error('Error loading admin orders:', error);
        res.redirect(flashUrl('/admin', 'error', 'Something went wrong while loading orders'));
    }
});

router.post('/admin/orders/:id/status', authMiddleware, adminAuth, async (req, res) => {
    try {
        const { orderStatus } = req.body;

        if (!orderStatuses.includes(orderStatus)) {
            return res.redirect(flashUrl('/admin/orders', 'error', 'Invalid order status'));
        }

        const order = await Order.findById(req.params.id);

        if (!order) {
            return res.redirect(flashUrl('/admin/orders', 'error', 'Order not found'));
        }

        order.orderStatus = orderStatus;

        if (order.paymentMethod === 'Cash on Delivery' && orderStatus === 'Delivered') {
            order.paymentStatus = 'Paid';
        }

        await order.save();

        return res.redirect(flashUrl('/admin/orders', 'success', 'Order status updated'));
    } catch (error) {
        console.error('Error updating order status:', error);
        return res.redirect(flashUrl('/admin/orders', 'error', 'Something went wrong while updating order status'));
    }
});

router.get('/orders', authMiddleware, async (req, res) => {
    try {
        const orders = await Order.find({ user: req.user.userId })
            .populate('products.product')
            .sort({ createdAt: -1 });

        res.render('orders', {
            user: req.user,
            orders
        });
    } catch (error) {
        console.error('Error loading orders:', error);
        res.redirect(flashUrl('/home', 'error', 'Something went wrong while loading your orders'));
    }
});

router.get('/orders/:id', authMiddleware, async (req, res) => {
    try {
        const order = await Order.findOne({
            _id: req.params.id,
            user: req.user.userId
        }).populate('products.product');

        if (!order) {
            return res.status(404).render('ordererror', {
                user: req.user,
                message: 'Order not found'
            });
        }

        res.render('orderdetails', {
            user: req.user,
            order
        });
    } catch (error) {
        console.error('Error loading order details:', error);
        return res.status(404).render('ordererror', {
            user: req.user,
            message: 'Order not found'
        });
    }
});

module.exports = router;
