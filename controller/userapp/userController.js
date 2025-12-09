const User = require('../../model/user');
const dbService = require('../../utils/dbServices');
const bcrypt = require('bcrypt');

/**
 * Get user data by ID
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const getUserById = async (req, res) => {
    try {
        const { id } = req.params;

        if (!id) {
            return res.badRequest({ message: 'User ID is required' });
        }

        const user = await dbService.findOne(User, { _id: id });

        if (!user) {
            return res.notFound({ message: 'User not found' });
        }

        return res.success({
            data: user,
            message: 'User retrieved successfully'
        });
    } catch (error) {
        return res.internalServerError({ data: error.message });
    }
};

/**
 * Get current authenticated user data
 * @param {Object} req - Request object (req.user is set by auth middleware)
 * @param {Object} res - Response object
 */
const getCurrentUser = async (req, res) => {
    try {
        // Check if req.user exists
        if (!req.user) {
            return res.unAuthorized({ message: 'User not authenticated' });
        }

        // Get user ID from req.user (handle both id and _id)
        const userId = req.user.id || req.user._id;
        
        if (!userId) {
            return res.unAuthorized({ message: 'User ID not found in token' });
        }

        const user = await dbService.findOne(User, { _id: userId });

        if (!user) {
            return res.notFound({ message: 'User not found' });
        }

        return res.success({
            data: user,
            message: 'User retrieved successfully'
        });
    } catch (error) {
        return res.internalServerError({ data: error.message });
    }
};

/**
 * Update user data by ID
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const updateUserById = async (req, res) => {
    try {
        const { id } = req.params;
        const updateData = { ...req.body };

        if (!id) {
            return res.badRequest({ message: 'User ID is required' });
        }

        // Check if user exists
        const existingUser = await dbService.findOne(User, { _id: id });
        if (!existingUser) {
            return res.notFound({ message: 'User not found' });
        }

        // If password is being updated, hash it
        if (updateData.password) {
            updateData.password = await bcrypt.hash(updateData.password, 8);
        }

        // Remove fields that shouldn't be updated directly
        delete updateData._id;
        delete updateData.id;
        delete updateData.createdAt;
        delete updateData.updatedAt;

        // Update user
        const updatedUser = await dbService.updateOne(
            User,
            { _id: id },
            updateData,
            { new: true }
        );

        if (!updatedUser) {
            return res.internalServerError({ message: 'Failed to update user' });
        }

        return res.success({
            data: updatedUser,
            message: 'User updated successfully'
        });
    } catch (error) {
        return res.internalServerError({ data: error.message });
    }
};

/**
 * Update current authenticated user data
 * @param {Object} req - Request object (req.user is set by auth middleware)
 * @param {Object} res - Response object
 */
const updateCurrentUser = async (req, res) => {
    try {
        // Check if req.user exists
        if (!req.user) {
            return res.unAuthorized({ message: 'User not authenticated' });
        }

        // Get user ID from req.user (handle both id and _id)
        const userId = req.user.id || req.user._id;
        
        if (!userId) {
            return res.unAuthorized({ message: 'User ID not found in token' });
        }

        const updateData = { ...req.body };

        // If password is being updated, hash it
        if (updateData.password) {
            updateData.password = await bcrypt.hash(updateData.password, 8);
        }

        // Remove fields that shouldn't be updated directly
        delete updateData._id;
        delete updateData.id;
        delete updateData.createdAt;
        delete updateData.updatedAt;
        delete updateData.userType; // Prevent users from changing their own role

        // Update user
        const updatedUser = await dbService.updateOne(
            User,
            { _id: userId },
            updateData,
            { new: true }
        );

        if (!updatedUser) {
            return res.internalServerError({ message: 'Failed to update user' });
        }

        return res.success({
            data: updatedUser,
            message: 'User updated successfully'
        });
    } catch (error) {
        return res.internalServerError({ data: error.message });
    }
};

module.exports = {
    getUserById,
    updateUserById,
    getCurrentUser,
    updateCurrentUser
};
