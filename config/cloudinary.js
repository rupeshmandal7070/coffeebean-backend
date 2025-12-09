/**
 * cloudinary.js
 * @description :: exports Cloudinary configuration
 */

let cloudinary;

try {
  cloudinary = require('cloudinary').v2;
  
  // Configure cloudinary only if environment variables are present
  if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
    cloudinary.config({
      cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
      api_key: process.env.CLOUDINARY_API_KEY,
      api_secret: process.env.CLOUDINARY_API_SECRET
    });
  } else {
    console.warn('Cloudinary environment variables are not set. Cloudinary features will not work.');
  }
} catch (error) {
  console.error('Error loading Cloudinary:', error.message);
  // Create a mock cloudinary object to prevent app crashes
  cloudinary = {
    uploader: {
      upload_stream: () => {
        throw new Error('Cloudinary is not properly configured');
      }
    }
  };
}

module.exports = cloudinary;

