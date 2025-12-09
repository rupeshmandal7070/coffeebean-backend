const express = require("express");
const router = express.Router();
const productController = require("../../controller/userapp/productController");
const authenticate = require("../../middleware/auth");
const { PLATFORM } = require("../../constants/authContstants");

// All routes require authentication
// Add a single product
router.post('/add', authenticate(PLATFORM.USERAPP), productController.addProduct);

// Bulk insert products
router.post('/bulk', authenticate(PLATFORM.USERAPP), productController.bulkInsertProduct);

// Get all products with pagination
router.post('/list', authenticate(PLATFORM.USERAPP), productController.findAllProduct);

// Get product count (must be before /:id route)
router.get('/count', authenticate(PLATFORM.USERAPP), productController.getProductCount);

// Update a single product
router.put('/update/:id', authenticate(PLATFORM.USERAPP), productController.updateProduct);


// Bulk update products
router.put('/bulk/update', authenticate(PLATFORM.USERAPP), productController.bulkUpdateProduct);


// Soft delete a single product
router.delete('/soft/delete/:id', authenticate(PLATFORM.USERAPP), productController.softDeleteProduct);

// Hard delete a single product
router.delete('/delete/:id', authenticate(PLATFORM.USERAPP), productController.deleteProduct);

// Soft delete multiple products
router.delete('/soft/delete/many', authenticate(PLATFORM.USERAPP), productController.softDeleteManyProduct);

// Hard delete multiple products
router.delete('/delete/many', authenticate(PLATFORM.USERAPP), productController.deleteManyProduct);

module.exports = router;

