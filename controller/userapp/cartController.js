const Cart = require('../../model/cart');
const dbService = require('../../utils/dbServices');

/**
 * Add to cart - Add products to user's cart
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const addToCart = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { productId, qty, offer } = req.body;

    if (!productId) {
      return res.badRequest({ message: 'Product ID is required' });
    }

    if (!qty || qty <= 0) {
      return res.badRequest({ message: 'Quantity must be greater than 0' });
    }

    const userId = req.user.id;

    // Check if cart exists for this user
    let cart = await dbService.findOne(Cart, { 
      userId: userId, 
      isDeleted: false 
    });

    if (cart) {
      // Check if product already exists in cart
      const productIndex = cart.products.findIndex(
        p => p.productId && p.productId.toString() === productId.toString()
      );

      if (productIndex !== -1) {
        // Update quantity if product already exists
        cart.products[productIndex].qty = qty;
        cart.products[productIndex].cartItemCreatedAt = new Date();
      } else {
        // Add new product to cart
        cart.products.push({
          productId: productId,
          qty: qty,
          cartItemCreatedAt: new Date()
        });
      }

      // Update offer if provided
      if (offer !== undefined) {
        cart.offer = offer;
      }

      cart.updatedBy = userId;
      cart = await cart.save();
    } else {
      // Create new cart
      const cartData = {
        userId: userId,
        products: [{
          productId: productId,
          qty: qty,
          cartItemCreatedAt: new Date()
        }],
        addedBy: userId,
        updatedBy: userId
      };

      if (offer !== undefined) {
        cartData.offer = offer;
      }

      cart = new Cart(cartData);
      cart = await dbService.create(Cart, cart);
    }

    return res.success({ 
      data: cart, 
      message: 'Product added to cart successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * List all carts for the authenticated user
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const listCarts = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const userId = req.user.id;
    const filter = { 
      userId: userId, 
      isDeleted: false 
    };

    // Apply additional filters from query params if needed
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }

    const options = {
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 10,
      sort: req.query.sort || { createdAt: -1 },
      populate: [
        { path: 'products.productId', select: '-__v' },
        { path: 'userId', select: '-password -__v' }
      ]
    };

    const result = await dbService.paginate(Cart, filter, options);
    
    return res.success({ 
      data: result, 
      message: 'Carts retrieved successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Delete cart by ID
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const deleteCart = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { id } = req.params;
    if (!id) {
      return res.badRequest({ message: 'Cart ID is required' });
    }

    const userId = req.user.id;

    // Check if cart exists and belongs to the user
    const existingCart = await dbService.findOne(Cart, { 
      _id: id, 
      userId: userId,
      isDeleted: false 
    });
    
    if (!existingCart) {
      return res.recordNotFound({ message: 'Cart not found' });
    }

    // Soft delete the cart
    const updatedCart = await dbService.updateOne(
      Cart,
      { _id: id },
      { isDeleted: true, updatedBy: userId },
      { new: true }
    );

    if (!updatedCart) {
      return res.internalServerError({ message: 'Failed to delete cart' });
    }

    return res.success({ 
      data: updatedCart, 
      message: 'Cart deleted successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

module.exports = {
  addToCart,
  listCarts,
  deleteCart
};