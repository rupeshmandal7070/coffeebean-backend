const express = require("express");
const router = express.Router();
const authController = require("../../controller/userapp/authController");
const {PLATFORM} = require("../../constants/authContstants");

router.post('/register', authController.register);
router.post('/login', authController.login);
router.post('/send-otp', authController.sentResetPasswordOtp);
router.post('/reset-password', authController.resetPassword);
router.post('/verify-otp', authController.validateOtp);

module.exports = router;