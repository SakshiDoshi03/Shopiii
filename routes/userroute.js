const express = require('express');
const User = require('../models/userSchema');
const Product = require('../models/productSchema');
const authMiddleware = require('../middleware/auth');
const adminAuth = require('../middleware/adminauth');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const dotenv = require('dotenv');
dotenv.config();

const userRouter = express.Router();
const flashUrl = (path, type, message) => `${path}?type=${type}&message=${encodeURIComponent(message)}`;

userRouter.get('/register', (req,res) =>{
    res.render('register');
});

userRouter.post('/register',  async (req,res)=>{
    const {name, email, password, role} = req.body;

    try{
        if(!name || !email || !password){
            return res.redirect(flashUrl('/register', 'error', 'All fields are required'));
        }
        if(password.length < 6){
            return res.redirect(flashUrl('/register', 'error', 'Password must be at least 6 characters long'));
        }
        const existingUser =  await User.findOne({email});
        if(existingUser){
            return res.redirect(flashUrl('/register', 'error', 'Email already in use'));
        }
        const hashedPassword = await bcrypt.hash(password, 10);
        const user =  await User.create({name, email, password: hashedPassword, role});

        const isMatch = await bcrypt.compare(password, user.password);
        if(!isMatch || !user){
            return res.redirect(flashUrl('/register', 'error', 'Registration failed. Please try again.'));
        }
        else{
            if(role === 'admin'){
                return res.redirect(flashUrl('/login', 'success', 'Admin registration successful. Please login.'));
            }
            else{
                return res.redirect(flashUrl('/login', 'success', 'Registration successful. Please login.'));
            }
            
        }

    } catch (error) {
        console.error("Error during registration:", error);
        return res.redirect(flashUrl('/register', 'error', 'Something went wrong during registration'));
    }  
})

userRouter.get('/login', (req,res)=>{
    res.render('login');
})
userRouter.post('/login', async(req,res)=>{
    const {email, password} = req.body;
    
    try {
        if(!email || !password){
            return res.redirect(flashUrl('/login', 'error', 'All fields are required'));
        }
        const user = await User.findOne({email});
        if(!user){
            return res.redirect(flashUrl('/login', 'error', 'User do not exist. Please register first'));
        }
        const isMatch = await bcrypt.compare(password, user.password);
        if(!isMatch){
            return res.redirect(flashUrl('/login', 'error', 'Invalid credentials'));
        }
        else{

            const token = jwt.sign(
                {
                    userId: user._id,
                    name: user.name,
                    role: user.role
                },
                process.env.JWT_SECRET
            );
            res.cookie("token", token, {
                httpOnly: true,

            })
            if(user.role === 'admin'){
                return res.redirect(flashUrl('/admin', 'success', 'Admin login successful'));
            }
            res.redirect(flashUrl('/home', 'success', 'Login successful'));
        }

    } catch (error) {
        console.error("Error during login:", error);
        return res.redirect(flashUrl('/login', 'error', 'Something went wrong during login'));
    }
    
});

userRouter.get('/logout', (req,res) =>{
    res.clearCookie("token");
    res.redirect(flashUrl('/login', 'success', 'Logged out successfully'));
})

userRouter.get('/home', authMiddleware, async (req, res) => {
    try {
        const products = await Product.find();
        res.render('home', { user: req.user, products });
    } catch (error) {
        console.error("Error fetching products:", error);
        res.redirect(flashUrl('/home', 'error', 'Something went wrong while fetching products'));
    }
});

userRouter.get('/admin', authMiddleware, adminAuth, async (req,res)=>{
    try {
        const products = await Product.find();
        res.render('adminhome', {user: req.user, products});
    } catch (error) {
        console.error("Error fetching products:", error);
        res.redirect(flashUrl('/admin', 'error', 'Something went wrong while fetching products'));
    }
})



module.exports = userRouter;

// Profile routes
userRouter.get('/myprofile', authMiddleware, async (req, res) => {
    try {
        const profile = await User.findById(req.user.userId).select('-password');
        if (!profile) return res.redirect(flashUrl('/home', 'error', 'Profile not found'));
        res.render('myprofile', { user: req.user, profile });
    } catch (error) {
        console.error('Error loading profile:', error);
        return res.redirect(flashUrl('/home', 'error', 'Something went wrong while loading your profile'));
    }
});

userRouter.post('/myprofile', authMiddleware, async (req, res) => {
    const { name, email, password } = req.body;
    try {
        if (!name || !email) {
            return res.redirect(flashUrl('/myprofile', 'error', 'Name and email are required'));
        }

        const user = await User.findById(req.user.userId);
        if (!user) {
            return res.redirect(flashUrl('/myprofile', 'error', 'User not found'));
        }

        if (email !== user.email) {
            const existing = await User.findOne({ email });
            if (existing) {
                return res.redirect(flashUrl('/myprofile', 'error', 'Email already in use'));
            }
            user.email = email;
        }

        user.name = name;

        if (password) {
            if (password.length < 6) {
                return res.redirect(flashUrl('/myprofile', 'error', 'Password must be at least 6 characters'));
            }
            const hashed = await bcrypt.hash(password, 10);
            user.password = hashed;
        }

        await user.save();
        return res.redirect(flashUrl('/myprofile', 'success', 'Profile updated successfully'));
    } catch (error) {
        console.error('Error updating profile:', error);
        return res.redirect(flashUrl('/myprofile', 'error', 'Something went wrong updating your profile'));
    }
});
