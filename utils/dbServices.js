// for create one as well as create many
const create = (model, data) => {
    return model.create(data);
  }; 
  
  // update single document that will return updated document
  const updateOne = (model, filter, data, options = { new: true }) => {
    return model.findOneAndUpdate(filter, data, options);
  };
  
  // delete single document that will return updated document
  const deleteOne = (model, filter, options = { new: true }) => {
    return model.findOneAndDelete(filter, options);
  };
  
  // update multiple documents and returns count
  const updateMany = (model, filter, data) => {
    return model.updateMany(filter, data)
      .then(result => result.modifiedCount);
  };
  
  // delete multiple documents and returns count
  const deleteMany = (model, filter) => {
    return model.deleteMany(filter)
      .then(result => result.deletedCount);
  };
  
  // find single document by query
  const findOne = (model, filter, options = {}) => {
    let query = model.findOne(filter, options.projection || {});

    // Handle population if specified
    if (options.populate) {
      if (Array.isArray(options.populate)) {
        options.populate.forEach((populateOption) => {
          query = query.populate(populateOption);
        });
      } else {
        query = query.populate(options.populate);
      }
    }

    return query.exec();
  };
  
  // find multiple documents
  const findMany = (model, filter, options = {}) => {
    return model.find(filter, options);
  };
  
  // count documents
  const count = (model, filter) => {
    return model.countDocuments(filter);
  };
  
  // find documents with pagination
  const paginate = (model, filter, options) => {
    return model.paginate(filter, options);
  };
  
  module.exports = {
    create,
    updateOne,
    updateMany,
    deleteOne,
    deleteMany,
    findOne,
    findMany,
    count,
    paginate
  };