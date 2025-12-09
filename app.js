const express = require('express');
const dotenv = require('dotenv');
const passport = require('passport');
const cors = require('cors');
const {userappPassportStrategy} = require('./config/userPassportStrategy');
const {adminPassportStrategy} = require('./config/adminPassportStrategy');
dotenv.config();
const routes = require('./routes');
const dbConnection = require('./config/db');
const responseHandler = require('./utils/response/responseHandler');
dbConnection();


const app = express();
const port = process.env.PORT || 3000;
userappPassportStrategy(passport);
adminPassportStrategy(passport);
app.use(cors());
app.use(express.json());
app.use(responseHandler);
app.use( routes);
app.listen(port, () => {
    console.log(`Server is running on port ${port}`);
});

module.exports = app;