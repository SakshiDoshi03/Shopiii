const express = require('express');
const multer = require('multer');
const productSchema = require('../models/productSchema');
const authMiddleware = require('../middleware/auth');
const adminAuth = require('../middleware/adminauth');
const router = express.Router();

// Use memory storage so we can save buffers directly into MongoDB
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

const flashUrl = (path, type, message) => `${path}?type=${type}&message=${encodeURIComponent(message)}`;

router.get('/addproduct', authMiddleware, adminAuth, (req,res)=>{
    res.render('addproduct');
});

router.post('/addproduct', authMiddleware, adminAuth, upload.single('imageFile'), async (req,res)=>{
    const {name, description, price, stock, category, imageUrl} = req.body;
    const file = req.file;

    try{
        // require basic fields; image can be file upload or public URL
        if(!name || !description || price === '' || stock === '' || !category || (!file && !imageUrl)){
            return res.redirect(flashUrl('/addproduct', 'error', 'All fields are required (provide an image file or URL)'));
        }

        const productData = {
            name,
            description,
            price: Number(price),
            stock: Number(stock),
            category
        };

        if (file) {
            productData.image = {
                data: file.buffer,
                contentType: file.mimetype
            };
        } else if (imageUrl) {
            productData.imageUrl = imageUrl.trim();
        }

        const product = await productSchema.create(productData);
        console.log("Product added:", product._id);
        return res.redirect(flashUrl('/admin', 'success', 'Product added successfully'));
    } catch(error){
        console.error("Error adding product:", error);
        return res.redirect(flashUrl('/addproduct', 'error', 'Something went wrong while adding the product'));
    }
})

router.get('/adminhome', authMiddleware, adminAuth, async (req,res)=>{
    try{
        const products = await productSchema.find();
        res.render('adminhome', {user: req.user, products});
    }
    catch(error){
        console.error("Error fetching products:", error);
        res.redirect(flashUrl('/admin', 'error', 'Something went wrong while fetching products'));
    }
})

router.get('/products/:id', authMiddleware, async (req,res)=>{
    try{
        const product = await productSchema.findById(req.params.id);
        if(!product){
            return res.status(404).render('product', {
                user: req.user,
                product: null,
                error: 'Product not found'
            });
        }
        res.render('product', {
            user: req.user,
            product,
            error: ''
        });
    }
    catch(error){
        console.error("Error fetching product:", error);
        res.status(400).render('product', {
            user: req.user,
            product: null,
            error: 'Invalid product ID or product could not be loaded'
        });
    }
});

router.get('/updateproduct/:id', authMiddleware, adminAuth, async (req,res)=>{
    try{
        const product = await productSchema.findById(req.params.id);
        if(!product){
            return res.redirect(flashUrl('/admin', 'error', 'Product not found'));
        }
        res.render('updateproduct', {product});
    }
    catch(error){
        console.error("Error fetching product:", error);
        res.redirect(flashUrl('/admin', 'error', 'Something went wrong while fetching the product'));
    }
});

router.post('/updateproduct/:id', authMiddleware, adminAuth, upload.single('imageFile'), async (req,res)=>{
    const {name, description, price, stock, category, imageUrl} = req.body;
    const file = req.file;
    try{
        const product = await productSchema.findById(req.params.id);
        if(!product){
            return res.redirect(flashUrl('/admin', 'error', 'Product not found'));
        }
        product.name = name || product.name;
        product.description = description || product.description;
        product.price = price === '' ? product.price : price;
        product.stock = stock === '' ? product.stock : stock;
        product.category = category || product.category;
        if (file) {
            product.image = {
                data: file.buffer,
                contentType: file.mimetype
            };
            product.imageUrl = undefined;
        } else if (imageUrl) {
            product.imageUrl = imageUrl.trim();
            product.image = product.image || undefined;
        }
        await product.save();
        return res.redirect(flashUrl('/admin', 'success', 'Product updated successfully'));
    }
    catch(error){
        console.error("Error updating product:", error);
        return res.redirect(flashUrl(`/updateproduct/${req.params.id}`, 'error', 'Something went wrong while updating the product'));
    }
});

// Serve product image binary data (if stored in DB) or redirect to imageUrl
router.get('/images/:id', async (req, res) => {
    try {
        const product = await productSchema.findById(req.params.id).select('image imageUrl');
        if (!product) {
            return res.status(404).send('Not found');
        }

        if (product.image && product.image.data) {
            res.contentType(product.image.contentType || 'application/octet-stream');
            return res.send(product.image.data);
        }

        if (product.imageUrl) {
            return res.redirect(product.imageUrl);
        }

        return res.status(404).send('No image available');
    } catch (error) {
        console.error('Error serving image:', error);
        return res.status(500).send('Server error');
    }
});

router.get('/deleteproduct/:id', authMiddleware, adminAuth, async (req,res)=>{
    try{
        const product = await productSchema.findByIdAndDelete(req.params.id);
        if(!product){
            return res.redirect(flashUrl('/admin', 'error', 'Product not found'));
        }
        return res.redirect(flashUrl('/admin', 'success', 'Product deleted successfully'));
    }
    catch(error){
        console.error("Error deleting product:", error);
        return res.redirect(flashUrl('/admin', 'error', 'Something went wrong while deleting the product'));
    }
});

module.exports = router;
