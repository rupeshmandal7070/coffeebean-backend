const Gallery = require('../../model/gallery');
const dbService = require('../../utils/dbServices');
const cloudinary = require('../../config/cloudinary');
const { Readable } = require('stream');

/**
 * Helper function to upload image to Cloudinary
 * @param {Buffer} fileBuffer - File buffer from multer
 * @param {String} folder - Cloudinary folder name
 * @returns {Promise<Object>} Cloudinary upload result
 */
const uploadToCloudinary = (fileBuffer, folder = 'gallery') => {
  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder: folder,
        resource_type: 'image',
        transformation: [
          { quality: 'auto' },
          { fetch_format: 'auto' }
        ]
      },
      (error, result) => {
        if (error) {
          reject(error);
        } else {
          resolve(result);
        }
      }
    );

    const stream = Readable.from(fileBuffer);
    stream.pipe(uploadStream);
  });
};

/**
 * Add a single gallery image
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const addGallery = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { title, description, category, tags } = req.body;
    const file = req.file;

    if (!title) {
      return res.badRequest({ message: 'Title is required' });
    }

    if (!file) {
      return res.badRequest({ message: 'Image file is required' });
    }

    // Upload image to Cloudinary
    let cloudinaryResult;
    try {
      cloudinaryResult = await uploadToCloudinary(file.buffer, 'gallery');
    } catch (uploadError) {
      return res.internalServerError({ message: 'Failed to upload image to Cloudinary: ' + uploadError.message });
    }

    // Parse tags if it's a string
    let tagsArray = [];
    if (tags) {
      if (typeof tags === 'string') {
        try {
          tagsArray = JSON.parse(tags);
        } catch (e) {
          tagsArray = tags.split(',').map(tag => tag.trim());
        }
      } else if (Array.isArray(tags)) {
        tagsArray = tags;
      }
    }

    let dataToCreate = {
      title,
      description: description || null,
      image: cloudinaryResult.secure_url,
      imageUrl: cloudinaryResult.secure_url,
      category: category || null,
      tags: tagsArray,
      addedBy: req.user.id
    };

    dataToCreate = new Gallery(dataToCreate);
    let createdGallery = await dbService.create(Gallery, dataToCreate);
    return res.success({ data: createdGallery, message: 'Gallery image added successfully' });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Bulk insert multiple gallery images
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const bulkInsertGallery = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const files = req.files || [];
    
    if (!files || files.length === 0) {
      return res.badRequest({ message: 'At least one image file is required' });
    }

    // Parse gallery data from body (assuming JSON string or array)
    let galleryItems = [];
    if (req.body.gallery) {
      try {
        galleryItems = typeof req.body.gallery === 'string' ? JSON.parse(req.body.gallery) : req.body.gallery;
      } catch (e) {
        return res.badRequest({ message: 'Invalid gallery data format' });
      }
    } else if (req.body.data) {
      try {
        galleryItems = typeof req.body.data === 'string' ? JSON.parse(req.body.data) : req.body.data;
      } catch (e) {
        return res.badRequest({ message: 'Invalid gallery data format' });
      }
    }

    if (!Array.isArray(galleryItems) || galleryItems.length === 0) {
      return res.badRequest({ message: 'Gallery data array is required' });
    }

    if (files.length !== galleryItems.length) {
      return res.badRequest({ message: 'Number of files must match number of gallery items' });
    }

    // Upload all images to Cloudinary and create gallery items
    const galleryToCreate = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const item = galleryItems[i];

      if (!item.title) {
        return res.badRequest({ message: `Title is required for item ${i + 1}` });
      }

      // Upload image to Cloudinary
      let cloudinaryResult;
      try {
        cloudinaryResult = await uploadToCloudinary(file.buffer, 'gallery');
      } catch (uploadError) {
        return res.internalServerError({ message: `Failed to upload image ${i + 1} to Cloudinary: ` + uploadError.message });
      }

      // Parse tags
      let tagsArray = [];
      if (item.tags) {
        if (typeof item.tags === 'string') {
          try {
            tagsArray = JSON.parse(item.tags);
          } catch (e) {
            tagsArray = item.tags.split(',').map(tag => tag.trim());
          }
        } else if (Array.isArray(item.tags)) {
          tagsArray = item.tags;
        }
      }

      galleryToCreate.push({
        title: item.title,
        description: item.description || null,
        image: cloudinaryResult.secure_url,
        imageUrl: cloudinaryResult.secure_url,
        category: item.category || null,
        tags: tagsArray,
        addedBy: req.user.id
      });
    }

    let createdGallery = await dbService.create(Gallery, galleryToCreate);
    return res.success({ 
      data: createdGallery, 
      message: `${createdGallery.length} gallery image(s) added successfully` 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Find all gallery images with pagination and filtering
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const findAllGallery = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const filter = { isDeleted: false };
    
    // Apply filters from query params
    if (req.query.category) {
      filter.category = req.query.category;
    }
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }
    if (req.query.search) {
      filter.$or = [
        { title: { $regex: req.query.search, $options: 'i' } },
        { description: { $regex: req.query.search, $options: 'i' } }
      ];
    }

    const options = {
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 10,
      sort: req.query.sort || { createdAt: -1 },
      populate: {
        path: 'addedBy',
        select: 'name email'
      }
    };

    const result = await dbService.paginate(Gallery, filter, options);
    return res.success({ 
      data: result, 
      message: 'Gallery images retrieved successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Get a single gallery image by ID
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const getGallery = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { id } = req.params;

    if (!id) {
      return res.badRequest({ message: 'Gallery ID is required' });
    }

    const gallery = await dbService.findOne(Gallery, { _id: id, isDeleted: false }, {
      populate: {
        path: 'addedBy',
        select: 'name email'
      }
    });

    if (!gallery) {
      return res.recordNotFound({ message: 'Gallery image not found' });
    }

    return res.success({ 
      data: gallery, 
      message: 'Gallery image retrieved successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Get gallery count
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const getGalleryCount = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const filter = { isDeleted: false };
    
    if (req.query.category) {
      filter.category = req.query.category;
    }
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }

    const count = await dbService.count(Gallery, filter);
    return res.success({ 
      data: { count }, 
      message: 'Gallery count retrieved successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Update a single gallery image
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const updateGallery = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { id } = req.params;
    const { title, description, category, tags, isActive } = req.body;
    const file = req.file;

    if (!id) {
      return res.badRequest({ message: 'Gallery ID is required' });
    }

    // Check if gallery exists
    const existingGallery = await dbService.findOne(Gallery, { _id: id, isDeleted: false });
    if (!existingGallery) {
      return res.recordNotFound({ message: 'Gallery image not found' });
    }

    const updateData = {
      updatedBy: req.user.id
    };

    // If new image is uploaded, upload to Cloudinary
    if (file) {
      try {
        const cloudinaryResult = await uploadToCloudinary(file.buffer, 'gallery');
        updateData.image = cloudinaryResult.secure_url;
        updateData.imageUrl = cloudinaryResult.secure_url;
      } catch (uploadError) {
        return res.internalServerError({ message: 'Failed to upload image to Cloudinary: ' + uploadError.message });
      }
    }

    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (category !== undefined) updateData.category = category;
    
    // Parse tags if provided
    if (tags !== undefined) {
      let tagsArray = [];
      if (typeof tags === 'string') {
        try {
          tagsArray = JSON.parse(tags);
        } catch (e) {
          tagsArray = tags.split(',').map(tag => tag.trim());
        }
      } else if (Array.isArray(tags)) {
        tagsArray = tags;
      }
      updateData.tags = tagsArray;
    }
    
    if (isActive !== undefined) updateData.isActive = isActive;

    const updatedGallery = await dbService.updateOne(Gallery, { _id: id }, updateData);
    return res.success({ 
      data: updatedGallery, 
      message: 'Gallery image updated successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Bulk update gallery images
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const bulkUpdateGallery = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { ids, updateData } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.badRequest({ message: 'Gallery IDs array is required' });
    }

    if (!updateData || typeof updateData !== 'object') {
      return res.badRequest({ message: 'Update data is required' });
    }

    updateData.updatedBy = req.user.id;
    const filter = { _id: { $in: ids }, isDeleted: false };

    const count = await dbService.updateMany(Gallery, filter, updateData);
    return res.success({ 
      data: { modifiedCount: count }, 
      message: `${count} gallery image(s) updated successfully` 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Soft delete a single gallery image
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const softDeleteGallery = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { id } = req.params;

    if (!id) {
      return res.badRequest({ message: 'Gallery ID is required' });
    }

    const gallery = await dbService.findOne(Gallery, { _id: id, isDeleted: false });
    if (!gallery) {
      return res.recordNotFound({ message: 'Gallery image not found' });
    }

    const updatedGallery = await dbService.updateOne(Gallery, { _id: id }, {
      isDeleted: true,
      isActive: false,
      updatedBy: req.user.id
    });

    return res.success({ 
      data: updatedGallery, 
      message: 'Gallery image soft deleted successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Hard delete a single gallery image
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const deleteGallery = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { id } = req.params;

    if (!id) {
      return res.badRequest({ message: 'Gallery ID is required' });
    }

    const gallery = await dbService.findOne(Gallery, { _id: id });
    if (!gallery) {
      return res.recordNotFound({ message: 'Gallery image not found' });
    }

    await dbService.deleteOne(Gallery, { _id: id });
    return res.success({ 
      message: 'Gallery image deleted successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Soft delete multiple gallery images
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const softDeleteManyGallery = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.badRequest({ message: 'Gallery IDs array is required' });
    }

    const filter = { _id: { $in: ids }, isDeleted: false };
    const count = await dbService.updateMany(Gallery, filter, {
      isDeleted: true,
      isActive: false,
      updatedBy: req.user.id
    });

    return res.success({ 
      data: { modifiedCount: count }, 
      message: `${count} gallery image(s) soft deleted successfully` 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Hard delete multiple gallery images
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const deleteManyGallery = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { ids } = req.body;

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.badRequest({ message: 'Gallery IDs array is required' });
    }

    const count = await dbService.deleteMany(Gallery, { _id: { $in: ids } });
    return res.success({ 
      data: { deletedCount: count }, 
      message: `${count} gallery image(s) deleted successfully` 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

module.exports = {
  addGallery,
  bulkInsertGallery,
  findAllGallery,
  getGallery,
  getGalleryCount,
  updateGallery,
  bulkUpdateGallery,
  softDeleteGallery,
  deleteGallery,
  deleteManyGallery,
  softDeleteManyGallery
};

