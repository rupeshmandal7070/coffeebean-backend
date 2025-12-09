const Product = require('../../model/product');
const dbService = require('../../utils/dbServices');

/**
 * Add a single product
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const addProduct = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    let dataToCreate = { ...req.body || {} };
    dataToCreate.addedBy = req.user.id;
    dataToCreate = new Product(dataToCreate);
    let createdProduct = await dbService.create(Product, dataToCreate);
    return res.success({ data: createdProduct, message: 'Product created successfully' });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Bulk insert multiple products
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const bulkInsertProduct = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const products = req.body.products || req.body || [];
    
    if (!Array.isArray(products) || products.length === 0) {
      return res.badRequest({ message: 'Products array is required' });
    }

    // Add addedBy to each product
    const productsToCreate = products.map(product => ({
      ...product,
      addedBy: req.user.id
    }));

    let createdProducts = await dbService.create(Product, productsToCreate);
    return res.success({ 
      data: createdProducts, 
      message: `${createdProducts.length} product(s) created successfully` 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Find all products with pagination and filtering
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const findAllProduct = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const filter = { isDeleted: false };
    
    // Apply filters from query params
    if (req.query.category) {
      filter.category = req.query.category;
    }
    if (req.query.subCategory) {
      filter.subCategory = req.query.subCategory;
    }
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }

    const options = {
      page: parseInt(req.query.page) || 1,
      limit: parseInt(req.query.limit) || 10,
      sort: req.query.sort || { createdAt: -1 }
    };

    const result = await dbService.paginate(Product, filter, options);
    return res.success({ 
      data: result, 
      message: 'Products retrieved successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Get a single product by ID
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const getProduct = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { id } = req.params;
    if (!id) {
      return res.badRequest({ message: 'Product ID is required' });
    }

    const product = await dbService.findOne(Product, { 
      _id: id, 
      isDeleted: false 
    });

    if (!product) {
      return res.recordNotFound({ message: 'Product not found' });
    }

    return res.success({ 
      data: product, 
      message: 'Product retrieved successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Get product count
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const getProductCount = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const filter = { isDeleted: false };
    
    // Apply filters from query params
    if (req.query.category) {
      filter.category = req.query.category;
    }
    if (req.query.subCategory) {
      filter.subCategory = req.query.subCategory;
    }
    if (req.query.isActive !== undefined) {
      filter.isActive = req.query.isActive === 'true';
    }

    const count = await dbService.count(Product, filter);
    return res.success({ 
      data: { count }, 
      message: 'Product count retrieved successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Update a single product
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const updateProduct = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { id } = req.params;
    if (!id) {
      return res.badRequest({ message: 'Product ID is required' });
    }

    // Check if product exists
    const existingProduct = await dbService.findOne(Product, { 
      _id: id, 
      isDeleted: false 
    });
    
    if (!existingProduct) {
      return res.recordNotFound({ message: 'Product not found' });
    }

    const updateData = { ...req.body };
    updateData.updatedBy = req.user.id;

    // Remove fields that shouldn't be updated directly
    delete updateData._id;
    delete updateData.id;
    delete updateData.createdAt;
    delete updateData.addedBy;

    const updatedProduct = await dbService.updateOne(
      Product,
      { _id: id },
      updateData,
      { new: true }
    );

    if (!updatedProduct) {
      return res.internalServerError({ message: 'Failed to update product' });
    }

    return res.success({ 
      data: updatedProduct, 
      message: 'Product updated successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Bulk update multiple products
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const bulkUpdateProduct = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { ids, updateData } = req.body;
    
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.badRequest({ message: 'Product IDs array is required' });
    }

    if (!updateData || typeof updateData !== 'object') {
      return res.badRequest({ message: 'Update data is required' });
    }

    const filter = { 
      _id: { $in: ids }, 
      isDeleted: false 
    };

    const dataToUpdate = { ...updateData };
    dataToUpdate.updatedBy = req.user.id;

    // Remove fields that shouldn't be updated directly
    delete dataToUpdate._id;
    delete dataToUpdate.id;
    delete dataToUpdate.createdAt;
    delete dataToUpdate.addedBy;

    const modifiedCount = await dbService.updateMany(Product, filter, dataToUpdate);
    
    return res.success({ 
      data: { modifiedCount }, 
      message: `${modifiedCount} product(s) updated successfully` 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Soft delete a single product (set isDeleted to true)
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const softDeleteProduct = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { id } = req.params;
    if (!id) {
      return res.badRequest({ message: 'Product ID is required' });
    }

    const existingProduct = await dbService.findOne(Product, { 
      _id: id, 
      isDeleted: false 
    });
    
    if (!existingProduct) {
      return res.recordNotFound({ message: 'Product not found' });
    }

    const updatedProduct = await dbService.updateOne(
      Product,
      { _id: id },
      { isDeleted: true, updatedBy: req.user.id },
      { new: true }
    );

    if (!updatedProduct) {
      return res.internalServerError({ message: 'Failed to soft delete product' });
    }

    return res.success({ 
      data: updatedProduct, 
      message: 'Product soft deleted successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Hard delete a single product (permanently delete from database)
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const deleteProduct = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { id } = req.params;
    if (!id) {
      return res.badRequest({ message: 'Product ID is required' });
    }

    const existingProduct = await dbService.findOne(Product, { _id: id });
    
    if (!existingProduct) {
      return res.recordNotFound({ message: 'Product not found' });
    }

    const deletedProduct = await dbService.deleteOne(Product, { _id: id });

    if (!deletedProduct) {
      return res.internalServerError({ message: 'Failed to delete product' });
    }

    return res.success({ 
      data: deletedProduct, 
      message: 'Product deleted successfully' 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Hard delete multiple products (permanently delete from database)
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const deleteManyProduct = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { ids } = req.body;
    
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.badRequest({ message: 'Product IDs array is required' });
    }

    const filter = { _id: { $in: ids } };
    const deletedCount = await dbService.deleteMany(Product, filter);
    
    return res.success({ 
      data: { deletedCount }, 
      message: `${deletedCount} product(s) deleted successfully` 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

/**
 * Soft delete multiple products (set isDeleted to true)
 * @param {Object} req - Request object
 * @param {Object} res - Response object
 */
const softDeleteManyProduct = async (req, res) => {
  try {
    if (!req.user || !req.user.id) {
      return res.unAuthorized({ message: 'User not authenticated' });
    }

    const { ids } = req.body;
    
    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return res.badRequest({ message: 'Product IDs array is required' });
    }

    const filter = { 
      _id: { $in: ids }, 
      isDeleted: false 
    };

    const dataToUpdate = {
      isDeleted: true,
      updatedBy: req.user.id
    };

    const modifiedCount = await dbService.updateMany(Product, filter, dataToUpdate);
    
    return res.success({ 
      data: { modifiedCount }, 
      message: `${modifiedCount} product(s) soft deleted successfully` 
    });
  } catch (error) {
    return res.internalServerError({ message: error.message });
  }
};

module.exports = {
  addProduct,
  bulkInsertProduct,
  findAllProduct,
  getProduct,
  getProductCount,
  updateProduct,
  bulkUpdateProduct,
  softDeleteProduct,
  deleteProduct,
  deleteManyProduct,
  softDeleteManyProduct
};