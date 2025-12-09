const express = require("express");
const router = express.Router();
const multer = require("multer");
const chatController = require("../../controller/userapp/chatController");
const authenticate = require("../../middleware/auth");
const { PLATFORM } = require("../../constants/authContstants");
const { uploadSingle } = require("../../middleware/upload");

// Multer error handler middleware
const handleMulterError = (err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return res.badRequest({ message: 'File size too large. Maximum size is 5MB' });
    }
    return res.badRequest({ message: err.message });
  }
  if (err) {
    return res.badRequest({ message: err.message });
  }
  next();
};

// All routes require authentication
// Create chat message (with optional image upload)
router.post('/add', authenticate(PLATFORM.USERAPP), uploadSingle, handleMulterError, chatController.createChat);

// List all chats for the authenticated user (must be before /:id route)
router.post('/list', authenticate(PLATFORM.USERAPP), chatController.listChats);

// Get chat by ID
router.get('/:id', authenticate(PLATFORM.USERAPP), chatController.getChat);

// Update chat message (with optional image upload)
router.put('/update/:id', authenticate(PLATFORM.USERAPP), uploadSingle, handleMulterError, chatController.updateChat);

// Delete chat (soft delete)
router.delete('/delete/:id', authenticate(PLATFORM.USERAPP), chatController.deleteChat);

module.exports = router;

