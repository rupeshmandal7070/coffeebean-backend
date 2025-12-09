const User = require('../../model/user');
const dbService = require('../../utils/dbServices');
const userTokens = require('../../model/userTokens');
const authConstant = require('../../constants/authContstants');
const common = require('../../utils/common');
const auth = require('../../services/auth');
const bcrypt = require('bcrypt');
const dayjs = require('dayjs');



const register = async (req,res) =>{
    try {
      let {
        phone,email
      } = req.body;
      if (!email && !phone) {
        return res.badRequest({ message: 'Insufficient request parameters! email or phone  is required.' });
      }
    
     // Hash password if provided
     let userData = { ...req.body };
     if (userData.password) {
       userData.password = await bcrypt.hash(userData.password, 8);
     }
     
      const data = new User({
        ...userData,
        userType: authConstant.USER_TYPES.User
      });
     
      // check data availble in database or not
    
      if(req.body.email){
        let checkUniqueFields = await common.checkUniqueFieldsInDatabase(User,['email'],data,'REGISTER');
        if (checkUniqueFields.isDuplicate){
          return res.validationError({ message : `${checkUniqueFields.value} already exists.Unique ${checkUniqueFields.field} are allowed.` });
        }
    }
    if(req.body.phone){
        let checkUniqueFields = await common.checkUniqueFieldsInDatabase(User,['phone'],data,'REGISTER');
      if (checkUniqueFields.isDuplicate){
        return res.validationError({ message : `${checkUniqueFields.value} already exists.Unique ${checkUniqueFields.field} are allowed.` });
      }
    }
    // create user
      const result = await dbService.create(User,data);
      if ( req.body.email) {
        await auth.sendWelcomeRegisterByEmail({
         ...req.body
        });
      }

      return res.success({ data :result });
    } catch (error) {
      return res.internalServerError({ data:error.message });
    }  
  };

  const login = async (req, res) => {
    try {
      let {
        username, password 
      } = req.body;
     
      if (!username) {
        return res.badRequest({ message: 'Insufficient request parameters! email  is required.' });
      }
      if (!password) {
        return res.badRequest({ message: 'Insufficient request parameters! password  is required.' });
      }
  
  

      let roleAccess = false;
      let result = await auth.loginUser(username, password, authConstant.PLATFORM.USERAPP, roleAccess);
      if (result.flag) {
        return res.badRequest({ message: result.data });
      }
      return res.success({
        data: result.data,
        message: 'Login Successful'
      });
    } catch (error) {
      return res.internalServerError({ data: error.message });
    }
  };


  /**
   * Step 1: Send OTP to email for password reset
   * @param {Object} req - Request object
   * @param {Object} res - Response object
   */
  const sentResetPasswordOtp = async (req, res) => {
    const params = req.body;
    try {
      if (!params.email) {
        return res.badRequest({ message: 'Email is required.' });
      }

      const email = params.email.toString().toLowerCase();
      
      // Use flexible query that handles undefined/null values (same as login)
      const baseWhere = {
        email: email
      };
      
      const where = {
        ...baseWhere,
        $and: [
          {
            $or: [
              { isActive: true },
              { isActive: { $exists: false } },
              { isActive: null }
            ]
          },
          {
            $or: [
              { isDeleted: false },
              { isDeleted: { $exists: false } },
              { isDeleted: null }
            ]
          }
        ]
      };
  
      let found = await dbService.findOne(User, where);
      
      if (!found) {
        return res.recordNotFound({ message: 'User not found with this email.' });
      }

      let { resultOfEmail } = await auth.sendResetPasswordOtpNotification(found);
      
      if (resultOfEmail) {
        return res.success({ message: 'OTP successfully sent to your email.' });
      } else {
        return res.failure({ message: 'OTP could not be sent due to some issue. Please try again later.' });
      }
    } catch (error) {
      return res.internalServerError({ message: error.message });
    }
  };


  /**
   * Step 3: Reset password with email, password, and confirmPassword
   * @param {Object} req - Request object
   * @param {Object} res - Response object
   */
  const resetPassword = async (req, res) => {
    const params = req.body;
    try {
      if (!params.email) {
        return res.badRequest({ message: 'Email is required.' });
      }
      if (!params.password) {
        return res.badRequest({ message: 'Password is required.' });
      }
      if (!params.confirmPassword) {
        return res.badRequest({ message: 'Confirm password is required.' });
      }

      // Validate password and confirmPassword match
      if (params.password !== params.confirmPassword) {
        return res.badRequest({ message: 'Password and confirm password do not match.' });
      }

      // Validate password strength (minimum 6 characters)
      if (params.password.length < 6) {
        return res.badRequest({ message: 'Password must be at least 6 characters long.' });
      }

      const email = params.email.toString().toLowerCase();
      
      // Use flexible query that handles undefined/null values (same as login)
      const baseWhere = {
        email: email
      };
      
      const where = {
        ...baseWhere,
        $and: [
          {
            $or: [
              { isActive: true },
              { isActive: { $exists: false } },
              { isActive: null }
            ]
          },
          {
            $or: [
              { isDeleted: false },
              { isDeleted: { $exists: false } },
              { isDeleted: null }
            ]
          }
        ]
      };

      let found = await dbService.findOne(User, where);
      
      if (!found) {
        return res.recordNotFound({ message: 'User not found with this email.' });
      }

      // Verify OTP is still valid
      if (!found.resetPasswordLink || !found.resetPasswordLink.code) {
        return res.failure({ message: 'Please verify OTP first before resetting password.' });
      }

      if (!found.resetPasswordLink.expireTime) {
        return res.failure({ message: 'Invalid reset password request. Please request a new OTP.' });
      }

      // Check if OTP is expired (more robust comparison)
      const now = dayjs();
      const expireTime = dayjs(found.resetPasswordLink.expireTime);
      
      // OTP is expired if current time is after or equal to expire time
      if (now.isAfter(expireTime) || now.isSame(expireTime)) {
        return res.failure({ message: 'OTP has expired. Please request a new one.' });
      }

      // Reset password
      let response = await auth.resetPassword(found, params.password);
      
      if (!response || response.flag) {
        return res.failure({ message: response.data || 'Failed to reset password.' });
      }

      return res.success({ message: response.data || 'Password reset successfully.' });
    } catch (error) {
      return res.internalServerError({ message: error.message });
    }
  };



  /**
   * Step 2: Verify OTP with email and OTP
   * @param {Object} req - Request object
   * @param {Object} res - Response object
   */
  const validateOtp = async (req, res) => {
    const params = req.body;
    try {
      if (!params.email) {
        return res.badRequest({ message: 'Email is required.' });
      }
      if (!params.otp) {
        return res.badRequest({ message: 'OTP is required.' });
      }

      // Trim and normalize email (same as sendOtp)
      const email = params.email.toString().toLowerCase();
      const otp = params.otp.toString().trim();
      
      // First, find user by email only (same as sendOtp)
      const baseWhere = {
        email: email
      };
      
      const where = {
        ...baseWhere,
        $and: [
          {
            $or: [
              { isActive: true },
              { isActive: { $exists: false } },
              { isActive: null }
            ]
          },
          {
            $or: [
              { isDeleted: false },
              { isDeleted: { $exists: false } },
              { isDeleted: null }
            ]
          }
        ]
      };

      let found = await dbService.findOne(User, where);
      
      if (!found) {
        return res.failure({ message: 'Invalid email or OTP' });
      }

      // Then verify OTP in code (more reliable than querying nested field)
      if (!found.resetPasswordLink || !found.resetPasswordLink.code) {
        return res.failure({ message: 'Invalid OTP. Please request a new one.' });
      }

      // Compare OTP (handle both string and number comparison)
      const storedOtp = found.resetPasswordLink.code.toString().trim();
      const providedOtp = otp.toString().trim();
      
      if (storedOtp !== providedOtp) {
        return res.failure({ message: 'Invalid email or OTP' });
      }

      if (!found.resetPasswordLink.expireTime) {
        return res.failure({ message: 'Invalid OTP' });
      }

      // Check if OTP is expired (more robust comparison)
      const now = dayjs();
      const expireTime = dayjs(found.resetPasswordLink.expireTime);
      
      // OTP is expired if current time is after or equal to expire time
      if (now.isAfter(expireTime) || now.isSame(expireTime)) {
        return res.failure({ message: 'OTP has expired. Please request a new one.' });
      }

      // OTP is valid, but we don't clear it yet - it will be cleared in resetPassword step
      return res.success({ message: 'OTP verified successfully' });
    } catch (error) {
      return res.internalServerError({ message: error.message });
    }
  };


  module.exports = {
    register,
    login,
    sentResetPasswordOtp,
    resetPassword,
    validateOtp
  }