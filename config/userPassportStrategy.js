/**
 * @description : exports authentication strategy for userapp using passport.js
 * @params {Object} passport : passport object for authentication
 * @return {callback} : returns callback to be used in middleware
 */
 
const {
    Strategy, ExtractJwt 
  } = require('passport-jwt');
  const { JWT } = require('../constants/authContstants');
  const User = require('../model/user');
  
  const userappPassportStrategy = (passport) => {
    const options = {};
    options.jwtFromRequest = ExtractJwt.fromAuthHeaderAsBearerToken();
    options.secretOrKey = JWT.USERAPP_SECRET;
    passport.use('userapp-rule',
      new Strategy(options, async (payload, done) => {
        try {
          if (!payload || !payload.id) {
            return done(null, false, { message: 'Invalid token payload' });
          }
          const result = await User.findById(payload.id);
          if (result) {
            return done(null, result.toJSON());
          }
          return done(null, false, { message: 'User not found' });
        } catch (error) {
          return done(error, false);
        }
      })
    );   
  };
  
  module.exports = { userappPassportStrategy };