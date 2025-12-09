const express = require("express");
const router = express.Router();
const userController = require("../../controller/userapp/userController");
const authenticate = require("../../middleware/auth");
const { PLATFORM } = require("../../constants/authContstants");

// Get current authenticated user
router.get('/me', authenticate(PLATFORM.USERAPP), userController.getCurrentUser);

// Update current authenticated user
router.put('/me', authenticate(PLATFORM.USERAPP), userController.updateCurrentUser);
router.patch('/me', authenticate(PLATFORM.USERAPP), userController.updateCurrentUser);

// Get user by ID
router.get('/:id', authenticate(PLATFORM.USERAPP), userController.getUserById);

// Update user by ID
router.put('/:id', authenticate(PLATFORM.USERAPP), userController.updateUserById);
router.patch('/:id', authenticate(PLATFORM.USERAPP), userController.updateUserById);



module.exports = router;

