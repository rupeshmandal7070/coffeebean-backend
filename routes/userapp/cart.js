const express = require("express");
const router = express.Router();
const cartController = require("../../controller/userapp/cartController");
const authenticate = require("../../middleware/auth");
const { PLATFORM } = require("../../constants/authContstants");

// All routes require authentication
// Add to cart
router.post('/add', authenticate(PLATFORM.USERAPP), cartController.addToCart);

// List all carts for the authenticated user
router.get('/list', authenticate(PLATFORM.USERAPP), cartController.listCarts);

// Delete cart by ID
router.delete('/delete/:id', authenticate(PLATFORM.USERAPP), cartController.deleteCart);

module.exports = router;

