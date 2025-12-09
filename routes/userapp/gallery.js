const express = require("express");
const router = express.Router();
const multer = require("multer");
const galleryController = require("../../controller/userapp/galleryController");
const authenticate = require("../../middleware/auth");
const { PLATFORM } = require("../../constants/authContstants");
const { uploadSingle, uploadMultiple } = require("../../middleware/upload");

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
// Add a single gallery image
router.post('/add', authenticate(PLATFORM.USERAPP), uploadSingle, handleMulterError, galleryController.addGallery);

// Bulk insert gallery images
router.post('/bulk', authenticate(PLATFORM.USERAPP), uploadMultiple, handleMulterError, galleryController.bulkInsertGallery);

// Get all gallery images with pagination
router.post('/list', authenticate(PLATFORM.USERAPP), galleryController.findAllGallery);

// Get gallery count (must be before /:id route)
router.get('/count', authenticate(PLATFORM.USERAPP), galleryController.getGalleryCount);

// Get a single gallery image by ID
router.get('/:id', authenticate(PLATFORM.USERAPP), galleryController.getGallery);

// Update a single gallery image
router.put('/update/:id', authenticate(PLATFORM.USERAPP), uploadSingle, handleMulterError, galleryController.updateGallery);

// Bulk update gallery images
router.put('/bulk/update', authenticate(PLATFORM.USERAPP), galleryController.bulkUpdateGallery);

// Soft delete a single gallery image
router.delete('/soft/delete/:id', authenticate(PLATFORM.USERAPP), galleryController.softDeleteGallery);

// Hard delete a single gallery image
router.delete('/delete/:id', authenticate(PLATFORM.USERAPP), galleryController.deleteGallery);

// Soft delete multiple gallery images
router.delete('/soft/delete/many', authenticate(PLATFORM.USERAPP), galleryController.softDeleteManyGallery);

// Hard delete multiple gallery images
router.delete('/delete/many', authenticate(PLATFORM.USERAPP), galleryController.deleteManyGallery);

module.exports = router;

