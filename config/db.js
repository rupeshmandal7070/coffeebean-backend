/**
 * db.js
 * @description :: exports database connection using mongoose
 */

const mongoose = require('mongoose');

mongoose.set('strictQuery', true);
const uri = process.env.NODE_ENV === 'test' ? process.env.DB_TEST_URL : process.env.DB_URL;

const dbConnection = () => {
    if (!uri) {
        console.error('MongoDB URI is not defined. Please check your .env file for DB_URL or DB_TEST_URL');
        return;
    }

    // Remove deprecated options - they are no longer needed in mongoose 6+
    mongoose.connect(uri)
      .then(() => {
        console.log('Connection Successful :', uri.replace(/\/\/.*@/, '//***:***@')); // Hide credentials in log
      })
      .catch((err) => {
        console.error('Error in mongodb connection:', err.message);
        console.error('Connection URI:', uri.replace(/\/\/.*@/, '//***:***@')); // Hide credentials in log
        console.error('Full error:', err);
      });

    // Connection event listeners for better debugging
    mongoose.connection.on('connected', () => {
        console.log('Mongoose connected to MongoDB');
    });

    mongoose.connection.on('error', (err) => {
        console.error('Mongoose connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
        console.log('Mongoose disconnected from MongoDB');
    });

    // Handle application termination
    process.on('SIGINT', async () => {
        await mongoose.connection.close();
        console.log('MongoDB connection closed due to application termination');
        process.exit(0);
    });
}

module.exports = dbConnection;