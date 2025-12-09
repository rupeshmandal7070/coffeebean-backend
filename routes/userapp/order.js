const express = require("express");
const router = express.Router();
const orderController = require("../../controller/userapp/orderController");
const authenticate = require("../../middleware/auth");
const { PLATFORM } = require("../../constants/authContstants");

// All routes require authentication
// Create order from cart
router.post('/create', authenticate(PLATFORM.USERAPP), orderController.createOrder);

// List all orders for the authenticated user (must be before /:id route)
router.get('/list', authenticate(PLATFORM.USERAPP), orderController.listOrders);

// Get order by ID
router.get('/:id', authenticate(PLATFORM.USERAPP), orderController.getOrder);

// Update order status
router.put('/update/status/:id', authenticate(PLATFORM.USERAPP), orderController.updateOrderStatus);


// Cancel order
router.put('/cancel/:id', authenticate(PLATFORM.USERAPP), orderController.cancelOrder);


// Delete order (soft delete)
router.delete('/delete/:id', authenticate(PLATFORM.USERAPP), orderController.deleteOrder);

module.exports = router;

