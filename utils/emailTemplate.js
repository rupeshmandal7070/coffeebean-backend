const ejs = require('ejs');
const path = require('path');

// Define base directory (project root)
const __basedir = path.join(__dirname, '..');

/**
 * Render email template from EJS file
 * @param {string} templatePath - Path to template relative to views folder (e.g., '/welcome' or '/otp')
 * @param {object} data - Data to pass to template
 * @returns {Promise<string>} - Rendered HTML string
 */
const renderTemplate = async (templatePath, data = {}) => {
  try {
    const templateFile = `${__basedir}/views${templatePath}/html.ejs`;
    const html = await ejs.renderFile(templateFile, { data: data || null });
    return html;
  } catch (error) {
    console.error('Error rendering email template:', error);
    throw new Error(`Failed to render template: ${templatePath}`);
  }
};

module.exports = { renderTemplate };

