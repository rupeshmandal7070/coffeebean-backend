/**
 * auth.js
 * @description :: middleware that checks authentication and authorization of user
 */

const passport = require('passport');
const {
  LOGIN_ACCESS, PLATFORM
} = require('../constants/authContstants');
const userTokens = require('../model/userTokens');
const dbService = require('../utils/dbServices');

/**
 * @description : returns callback that verifies required rights and access
 * @param {Object} req : request of route.
 * @param {callback} resolve : resolve callback for succeeding method.
 * @param {callback} reject : reject callback for error.
 * @param {int} platform : platform
 */
const verifyCallback = (req, resolve, reject, platform) => async (error, user, info) => {
  // Check for actual errors first
  if (error) {
    return reject(error.message || 'Authentication error');
  }
  
  // Check if user exists (info can be truthy but not an error)
  if (!user) {
    return reject(info?.message || 'User not found');
  }
  
  req.user = user;
  
  // Check if user is active (handle undefined/null values)
  if (user.isActive === false || user.isDeleted === true) {
    return reject('User is deactivated');
  }
  
  // Verify token exists in database
  const authHeader = req.headers.authorization;
  if (!authHeader) {
    return reject('Authorization header missing');
  }
  
  const token = authHeader.replace('Bearer ', '');
  let userToken = await dbService.findOne(userTokens, {
    token: token,
    userId: user.id
  });
  
  if (!userToken) {
    return reject('Token not found');
  }
  
  if (userToken.isTokenExpired) {
    return reject('Token is Expired');
  }
  
  // Check platform access
  if (user.userType) {
    let allowedPlatforms = LOGIN_ACCESS[user.userType] ? LOGIN_ACCESS[user.userType] : [];
    if (!allowedPlatforms.includes(platform)) {
      return reject('Unauthorized user');
    }
  }
  
  resolve();
};

/**
 * @description : authentication middleware for request.
 * @param {Object} req : request of route.
 * @param {Object} res : response of route.
 * @param {callback} next : executes the next middleware succeeding the current middleware.
 * @param {int} platform : platform
 */
const auth = (platform) => async (req, res, next) => {
  if (platform == PLATFORM.USERAPP) {
    return new Promise((resolve, reject) => {
      passport.authenticate('userapp-rule', { session: false }, verifyCallback(req, resolve, reject, platform))(
        req,
        res,
        next
      );
    })
      .then(() => next())
      .catch((error) => {
        return res.unAuthorized({ message: error.message });
      });
  }
  else if (platform == PLATFORM.ADMIN) {
    return new Promise((resolve, reject) => {
      passport.authenticate('admin-rule', { session: false }, verifyCallback(req, resolve, reject, platform))(
        req,
        res,
        next
      );
    })
      .then(() => next())
      .catch((error) => {
        return res.unAuthorized({ message: error.message });
      });
  }
 
};

module.exports = auth;
