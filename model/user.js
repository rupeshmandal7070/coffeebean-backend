const mongoose = require('mongoose');
const bcrypt = require('bcrypt');
const mongoosePaginate = require('mongoose-paginate-v2');
const { convertObjectToEnum } = require('../utils/common');
const { USER_TYPES } = require('../constants/authContstants');

const myCustomLabels = {
    totalDocs: 'itemCount',
    docs: 'data',
    limit: 'perPage',
    page: 'currentPage',
    nextPage: 'next',
    prevPage: 'prev',
    totalPages: 'pageCount',
    pagingCounter: 'slNo',
    meta: 'paginator',
  };
 
  mongoosePaginate.paginate.options = {customLabels:myCustomLabels}
  const Schema = mongoose.Schema;

  const schema = new Schema({
    password: {
        type: String,
      },
      fullName:{type:String},
      sex:{type:String},
      date:{type:String},
      email: {
        type: String,
      },
      phone: {
          type: Number,
        },
       country_code:{
        type: Number,
        default:91
       } ,
       address:[{
          locality : {type:String},
          city : {type:String},
          state : {type:String},
          country : {type:String},
          zipcode : {type:Number}
       }],
      
      userType: {
        type: Number,
        enum: convertObjectToEnum(USER_TYPES),
        required: true
      },
      languagePreference: {
        type: String,
        default: "en"
      },
      avatar: {
        type: String
      },

      resetPasswordLink: {
        code: String,
        expireTime: Date
      },
        loginRetryLimit: {
          type: Number,
          default: 0
        },
        loginReactiveTime: { type: Date },
        ssoAuth: { googleId: { type: String } },
      createdBy: {
        ref: 'user',
        type: Schema.Types.ObjectId
      },
      updatedBy: {
        ref: 'user',
        type: Schema.Types.ObjectId
      },
      isAppUser: { type: Boolean, default: true },
      isActive: { type: Boolean },
      isDeleted: { type: Boolean },
      createdAt: { type: Date },
      updatedAt: { type: Date },
   
  
    },
      {
        timestamps: {
          createdAt: 'createdAt',
          updatedAt: 'updatedAt'
        }
      }

  );

  // Pre-save hook to hash password before saving
  schema.pre('save', async function (next) {
    const user = this;
    // Only hash the password if it has been modified (or is new) and is not already hashed
    if (!user.isModified('password') || !user.password) {
      return next();
    }
    try {
      // Check if password is already hashed (bcrypt hashes start with $2a$, $2b$, or $2y$)
      if (user.password.startsWith('$2a$') || user.password.startsWith('$2b$') || user.password.startsWith('$2y$')) {
        return next();
      }
      // Hash the password
      user.password = await bcrypt.hash(user.password, 8);
      next();
    } catch (error) {
      next(error);
    }
  });

  schema.methods.isPasswordMatch = async function (password) {
    const user = this;
    if (!user.password || !password) {
      console.log('Password matching failed: missing password or user password');
      return false;
    }
    try {
      const isMatch = await bcrypt.compare(password, user.password);
      console.log('Password match result:', isMatch);
      return isMatch;
    } catch (error) {
      console.error('Error comparing passwords:', error);
      return false;
    }
  };

  schema.method('toJSON', function () {
    const {
      _id, __v, ...object
    } = this.toObject({ virtuals: true });
    object.id = _id;
    delete object.password;
    return object;
  });

  schema.plugin(mongoosePaginate);

  const User = mongoose.model('User', schema);
  module.exports = User;