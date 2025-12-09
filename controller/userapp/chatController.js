const Chat = require('../../model/chat');
const dbService = require('../../utils/dbServices');
const cloudinary = require('../../config/cloudinary');
const { Readable } = require('stream');

/**
 * Helper function to upload image to Cloudinary
 * @param {Buffer} fileBuffer - File buffer from multer
 * @param {String} folder - Cloudinary folder name
 * @returns {Promise<Object>} Cloudinary upload result
 */
const uploadToCloudinary = (fileBuffer, folder = 'chat') => {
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
 * Create chat message
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const createChat = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { message } = req.body;
    const file = req.file;
    const userId = req.user.id;

    if (!message && !file) {
      return res.badRequest({ message: 'Message or image is required' });
    }

    let imageUrl = null;

    // Upload image to Cloudinary if file is provided
    if (file) {
      try {
        const cloudinaryResult = await uploadToCloudinary(file.buffer, 'chat');
        imageUrl = cloudinaryResult.secure_url;
      } catch (uploadError) {
        return res.internalServerError({ message: 'Failed to upload image to Cloudinary: ' + uploadError.message });
      }
    }

    const chatData = {
      userId: userId,
      message: message || null,
      image: imageUrl
    };

    const chat = new Chat(chatData);
    const createdChat = await dbService.create(Chat, chat);

    // Populate user data for response
    const populatedChat = await dbService.findOne(Chat, { _id: createdChat._id }, {
      populate: { path: 'userId', select: '-password -__v' }
    });

    return res.success({ 
      data: populatedChat, 
      message: 'Chat message created successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Get chat by ID (accessible to all users)
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const getChat = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { id } = req.params;
    if (!id) {
      return res.badRequest({ message: 'Chat ID is required' });
    }

    // Accessible to all users - removed userId filter
    const chat = await dbService.findOne(Chat, { 
      _id: id, 
      isDeleted: false 
    }, {
      populate: { path: 'userId', select: '-password -__v' }
    });

    if (!chat) {
      return res.recordNotFound({ message: 'Chat not found' });
    }

    return res.success({ 
      data: chat, 
      message: 'Chat retrieved successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Update chat message
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const updateChat = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { id } = req.params;
    const { message } = req.body;
    const file = req.file;

    if (!id) {
      return res.badRequest({ message: 'Chat ID is required' });
    }

    const userId = req.user.id;

    // Check if chat exists and belongs to the user
    const existingChat = await dbService.findOne(Chat, { 
      _id: id, 
      userId: userId,
      isDeleted: false 
    });
    
    if (!existingChat) {
      return res.recordNotFound({ message: 'Chat not found or you do not have permission to update it' });
    }

    const updateData = {};
    
    // Update message if provided
    if (message !== undefined) {
      updateData.message = message;
    }

    // Upload new image to Cloudinary if file is provided
    if (file) {
      try {
        const cloudinaryResult = await uploadToCloudinary(file.buffer, 'chat');
        updateData.image = cloudinaryResult.secure_url;
      } catch (uploadError) {
        return res.internalServerError({ message: 'Failed to upload image to Cloudinary: ' + uploadError.message });
      }
    }

    // Ensure at least message or image is provided
    if (!updateData.message && !updateData.image && !existingChat.message && !existingChat.image) {
      return res.badRequest({ message: 'Message or image is required' });
    }

    const updatedChat = await dbService.updateOne(
      Chat,
      { _id: id },
      updateData
    );

    if (!updatedChat) {
      return res.internalServerError({ message: 'Failed to update chat' });
    }

    // Populate user data for response
    const populatedChat = await dbService.findOne(Chat, { _id: id }, {
      populate: { path: 'userId', select: '-password -__v' }
    });

    return res.success({ 
      data: populatedChat, 
      message: 'Chat updated successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * List all chats (accessible to all users - public chat/comment system)
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const listChats = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    // Accessible to all users - removed userId filter
    const filter = { 
      isDeleted: false 
    };

    // Optional: Filter by specific user if userId query param is provided
    if (req.query.userId) {
      filter.userId = req.query.userId;
    }

    // Apply additional filters from query params if needed
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }

    // Search by message content
    if (req.query.search) {
      filter.message = { $regex: req.query.search, $options: 'i' };
    }

    const options = {
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 20,
      sort: req.query.sort || { createdAt: -1 },
      populate: { path: 'userId', select: '-password -__v' }
    };

    const result = await dbService.paginate(Chat, filter, options);
    
    return res.success({ 
      data: result, 
      message: 'Chats retrieved successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Delete chat by ID (soft delete)
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const deleteChat = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { id } = req.params;
    if (!id) {
      return res.badRequest({ message: 'Chat ID is required' });
    }

    const userId = req.user.id;

    // Check if chat exists and belongs to the user
    const existingChat = await dbService.findOne(Chat, { 
      _id: id, 
      userId: userId,
      isDeleted: false 
    });
    
    if (!existingChat) {
      return res.recordNotFound({ message: 'Chat not found' });
    }

    // Soft delete the chat
    const updatedChat = await dbService.updateOne(
      Chat,
      { _id: id },
      { isDeleted: true },
      { new: true }
    );

    if (!updatedChat) {
      return res.internalServerError({ message: 'Failed to delete chat' });
    }

    return res.success({ 
      data: updatedChat, 
      message: 'Chat deleted successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

module.exports = {
  createChat,
  getChat,
  updateChat,
  listChats,
  deleteChat
};