const express = require('express');
const mongoose = require('mongoose');
const dotenv = require('dotenv');
const path = require('path');
const jwt = require('jsonwebtoken');

const cookieParser = require('cookie-parser');
const userRouter = require('./routes/userroute');
const productRouter = require('./routes/productroute');
const cartRouter = require('./routes/cartroute');
const orderRouter = require('./routes/orderroute');
const Cart = require('./models/CartSchema');


dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT;
const MONGODB_URL = process.env.MONGODB_URL;

if (!MONGODB_URL) {
    console.error("MONGODB_URL is missing in .env");
    process.exit(1);
}

app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.urlencoded({ extended: false }));
app.use(express.json());
app.use(cookieParser());

app.use(async (req, res, next) => {
    res.locals.currentUser = null;
    res.locals.cartItemCount = 0;

    const token = req.cookies.token;

    if (!token) {
        return next();
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        res.locals.currentUser = decoded;

        if (decoded.role !== 'admin') {
            const cart = await Cart.findOne({ user: decoded.userId });
            res.locals.cartItemCount = cart
                ? cart.items.reduce((total, item) => total + item.quantity, 0)
                : 0;
        }
    } catch (error) {
        res.locals.currentUser = null;
        res.locals.cartItemCount = 0;
    }

    next();
});

app.use((req, res, next) => {
    const type = req.query.type === 'success' ? 'success' : 'error';
    const message = typeof req.query.message === 'string' ? req.query.message : '';

    res.locals.alert = {
        type,
        message
    };

    next();
});

app.get('/', (req, res) => {
    res.redirect('/login');
});

app.use('/', userRouter);
app.use('/', productRouter);
app.use('/', cartRouter);
app.use('/', orderRouter);

app.get('/loading', (req, res) => {
    res.render('loading');
});

app.get('/empty-state', (req, res) => {
    res.render('empty');
});

app.use((req, res) => {
    res.status(404).render('notfound');
});

mongoose
    .connect(MONGODB_URL)
    .then(() => {
        console.log("Connected to MongoDB");

        app.listen(PORT, () => {
            console.log(`Server is running on port ${PORT}`);
        });
    })
    .catch((err) => {
        console.error("MongoDB Connection Failed");
        console.error(err);
        process.exit(1);
    });
