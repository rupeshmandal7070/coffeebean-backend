const express = require("express");
const router = express.Router();

router.use('/userapp/auth', require("./auth"));
router.use('/userapp/user', require("./user"));
router.use('/userapp/product', require("./product"));
router.use('/userapp/cart', require("./cart"));
router.use('/userapp/order', require("./order"));
router.use('/userapp/chat', require("./chat"));
router.use('/userapp/gallery', require("./gallery"));

module.exports = router;