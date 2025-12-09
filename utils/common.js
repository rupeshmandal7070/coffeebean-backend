const dbService = require("./dbServices");

function convertObjectToEnum(obj) {
    const enumArr = [];
    Object.values(obj).map((val) => enumArr.push(val));
    return enumArr;
  }



  const checkUniqueFieldsInDatabase = async (model, fieldsToCheck, data, operation, filter = {}) => {
    switch (operation) {
      case 'REGISTER':
        for (const field of fieldsToCheck) {
          //Add unique field and it's value in filter.
          let query;
        
            query = {
              ...filter,
              [field]: data[field]
            };
          
          console.log(query, 'query');
          let found = await dbService.findOne(model, query);
          console.log(found, 'found');
          if (found) {
            return {
              isDuplicate: true,
              field: field,
              value: data[field]
            };
          }
        }
        //cross field validation required when login with multiple fields are present, to prevent wrong user logged in. 
        
     
        break;
      default:
        return { isDuplicate: false };
        break;
    }
    return { isDuplicate: false };
  };

  module.exports = {
    convertObjectToEnum,
    checkUniqueFieldsInDatabase
  }