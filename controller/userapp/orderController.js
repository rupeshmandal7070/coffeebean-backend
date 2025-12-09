const Order = require('../../model/order');
const Cart = require('../../model/cart');
const dbService = require('../../utils/dbServices');

/**
 * Create order from cart
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const createOrder = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { cartId, address, paymentId, orderId } = req.body;
    const userId = req.user.id;

    if (!cartId) {
      return res.badRequest({ message: 'Cart ID is required' });
    }

    if (!address) {
      return res.badRequest({ message: 'Address is required' });
    }

    // Validate address fields
    if (!address.locality || !address.city || !address.state || !address.country || !address.zipcode) {
      return res.badRequest({ message: 'Complete address details are required (locality, city, state, country, zipcode)' });
    }

    // Check if cart exists and belongs to the user
    const cart = await dbService.findOne(Cart, { 
      _id: cartId, 
      userId: userId,
      isDeleted: false 
    });

    if (!cart) {
      return res.recordNotFound({ message: 'Cart not found or does not belong to you' });
    }

    if (!cart.products || cart.products.length === 0) {
      return res.badRequest({ message: 'Cart is empty' });
    }

    // Convert cart products to order products with initial order status
    const orderProducts = cart.products.map(product => ({
      productId: product.productId,
      qty: product.qty,
      orderStatus: {
        orderConfirm: {
          isConfirmed: false,
          date: null
        },
        shipped: {
          isConfirmed: false,
          date: null
        },
        outForDelivery: {
          isConfirmed: false,
          date: null
        },
        delivered: {
          isConfirmed: false,
          date: null
        },
        cancel: {
          isConfirmed: false,
          date: null
        },
        refunded: {
          isConfirmed: false,
          date: null
        }
      },
      orderCreatedAt: new Date()
    }));

    // Generate orderId if not provided
    const generatedOrderId = orderId || `ORD-${Date.now()}-${userId}`;

    // Create order
    const orderData = {
      userId: userId,
      cartId: cartId,
      products: orderProducts,
      status: 'pending',
      address: address,
      addedBy: userId,
      updatedBy: userId,
      orderId: generatedOrderId
    };

    if (paymentId) {
      orderData.paymentId = paymentId;
    }

    const order = new Order(orderData);
    const createdOrder = await dbService.create(Order, order);

    return res.success({ 
      data: createdOrder, 
      message: 'Order created successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * List all orders for the authenticated user
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const listOrders = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const userId = req.user.id;
    const filter = { 
      userId: userId, 
      isDeleted: false 
    };

    // Apply filters from query params
    if (req.query.status) {
      filter.status = req.query.status;
    }
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }

    const options = {
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 10,
      sort: req.query.sort || { createdAt: -1 },
      populate: [
        { path: 'products.productId', select: '-__v' },
        { path: 'userId', select: '-password -__v' },
        { path: 'cartId', select: '-__v' },
        { path: 'paymentId', select: '-__v' }
      ]
    };

    const result = await dbService.paginate(Order, filter, options);
    
    return res.success({ 
      data: result, 
      message: 'Orders retrieved successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Get order by ID
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const getOrder = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { id } = req.params;
    if (!id) {
      return res.badRequest({ message: 'Order ID is required' });
    }

    const userId = req.user.id;

    const order = await dbService.findOne(Order, { 
      _id: id, 
      userId: userId,
      isDeleted: false 
    }, {
      populate: [
        { path: 'products.productId', select: '-__v' },
        { path: 'userId', select: '-password -__v' },
        { path: 'cartId', select: '-__v' },
        { path: 'paymentId', select: '-__v' }
      ]
    });

    if (!order) {
      return res.recordNotFound({ message: 'Order not found' });
    }

    return res.success({ 
      data: order, 
      message: 'Order retrieved successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Update order status
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const updateOrderStatus = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { id } = req.params;
    const { status, orderStatus } = req.body;

    if (!id) {
      return res.badRequest({ message: 'Order ID is required' });
    }

    const userId = req.user.id;

    // Check if order exists and belongs to the user
    const existingOrder = await dbService.findOne(Order, { 
      _id: id, 
      userId: userId,
      isDeleted: false 
    });
    
    if (!existingOrder) {
      return res.recordNotFound({ message: 'Order not found' });
    }

    const updateData = {
      updatedBy: userId
    };

    // Update main status if provided
    if (status) {
      const validStatuses = ['success', 'pending', 'cancel', 'failed', 'active'];
      if (!validStatuses.includes(status)) {
        return res.badRequest({ message: `Invalid status. Must be one of: ${validStatuses.join(', ')}` });
      }
      updateData.status = status;
    }

    // Update order status for products if provided
    if (orderStatus) {
      const validOrderStatuses = ['orderConfirm', 'shipped', 'outForDelivery', 'delivered', 'cancel', 'refunded'];
      
      if (typeof orderStatus === 'object') {
        // Update status for all products
        const products = existingOrder.products.map(product => {
          // Ensure orderStatus exists
          const currentStatus = product.orderStatus || {};
          const productStatus = { ...currentStatus };
          
          // Initialize all status types if they don't exist
          validOrderStatuses.forEach(statusKey => {
            if (!productStatus[statusKey]) {
              productStatus[statusKey] = {
                isConfirmed: false,
                date: null
              };
            }
          });
          
          // Update each status type if provided
          Object.keys(orderStatus).forEach(statusKey => {
            if (validOrderStatuses.includes(statusKey)) {
              const newIsConfirmed = orderStatus[statusKey].isConfirmed !== undefined 
                ? orderStatus[statusKey].isConfirmed 
                : productStatus[statusKey].isConfirmed;
              
              // Set date when status is confirmed
              const newDate = newIsConfirmed && !productStatus[statusKey].isConfirmed
                ? (orderStatus[statusKey].date || new Date())
                : (productStatus[statusKey].date || null);
              
              productStatus[statusKey] = {
                isConfirmed: newIsConfirmed,
                date: newDate
              };
            }
          });
          
          return {
            ...product.toObject(),
            orderStatus: productStatus
          };
        });
        
        updateData.products = products;
      }
    }

    const updatedOrder = await dbService.updateOne(
      Order,
      { _id: id },
      updateData,
      { new: true }
    );

    if (!updatedOrder) {
      return res.internalServerError({ message: 'Failed to update order status' });
    }

    return res.success({ 
      data: updatedOrder, 
      message: 'Order status updated successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Cancel order
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const cancelOrder = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { id } = req.params;
    if (!id) {
      return res.badRequest({ message: 'Order ID is required' });
    }

    const userId = req.user.id;

    // Check if order exists and belongs to the user
    const existingOrder = await dbService.findOne(Order, { 
      _id: id, 
      userId: userId,
      isDeleted: false 
    });
    
    if (!existingOrder) {
      return res.recordNotFound({ message: 'Order not found' });
    }

    // Check if order can be cancelled (not already delivered or cancelled)
    if (existingOrder.status === 'cancel') {
      return res.badRequest({ message: 'Order is already cancelled' });
    }

    if (existingOrder.status === 'success') {
      // Check if any product is delivered
      const hasDelivered = existingOrder.products.some(product => 
        product.orderStatus && product.orderStatus.delivered && product.orderStatus.delivered.isConfirmed
      );
      
      if (hasDelivered) {
        return res.badRequest({ message: 'Cannot cancel order with delivered items' });
      }
    }

    // Update order status to cancel
    const products = existingOrder.products.map(product => ({
      ...product.toObject(),
      orderStatus: {
        ...product.orderStatus,
        cancel: {
          isConfirmed: true,
          date: new Date()
        }
      }
    }));

    const updatedOrder = await dbService.updateOne(
      Order,
      { _id: id },
      {
        status: 'cancel',
        products: products,
        updatedBy: userId
      },
      { new: true }
    );

    if (!updatedOrder) {
      return res.internalServerError({ message: 'Failed to cancel order' });
    }

    return res.success({ 
      data: updatedOrder, 
      message: 'Order cancelled successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Delete order by ID (soft delete)
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const deleteOrder = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { id } = req.params;
    if (!id) {
      return res.badRequest({ message: 'Order ID is required' });
    }

    const userId = req.user.id;

    // Check if order exists and belongs to the user
    const existingOrder = await dbService.findOne(Order, { 
      _id: id, 
      userId: userId,
      isDeleted: false 
    });
    
    if (!existingOrder) {
      return res.recordNotFound({ message: 'Order not found' });
    }

    // Soft delete the order
    const updatedOrder = await dbService.updateOne(
      Order,
      { _id: id },
      { isDeleted: true, updatedBy: userId },
      { new: true }
    );

    if (!updatedOrder) {
      return res.internalServerError({ message: 'Failed to delete order' });
    }

    return res.success({ 
      data: updatedOrder, 
      message: 'Order deleted successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

module.exports = {
  createOrder,
  listOrders,
  getOrder,
  updateOrderStatus,
  cancelOrder,
  deleteOrder
};