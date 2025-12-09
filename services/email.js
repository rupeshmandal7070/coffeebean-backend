require('dotenv').config({ path: './../../.env' });

const { renderTemplate } = require('../utils/emailTemplate');

// SendGrid support
let sgMail = null;
try {
    sgMail = require('@sendgrid/mail');
    if (process.env.SENDGRID_API_KEY) {
        sgMail.setApiKey(process.env.SENDGRID_API_KEY);
    }
} catch (error) {
    throw new Error('@sendgrid/mail is required. Please run: npm install @sendgrid/mail');
}

/**
 * Send email using SendGrid API
 * @param {object} mailOptions - Email options
 * @returns {Promise<object>} - SendGrid response
 */
const sendViaSendGrid = async (mailOptions) => {
    if (!sgMail) {
        throw new Error('SendGrid is not installed. Run: npm install @sendgrid/mail');
    }
    
    if (!process.env.SENDGRID_API_KEY) {
        throw new Error('SENDGRID_API_KEY must be set in .env file');
    }

    const msg = {
        to: mailOptions.to,
        from: mailOptions.from || process.env.SENDGRID_FROM_EMAIL || process.env.MAIL_FROM,
        subject: mailOptions.subject,
        html: mailOptions.html
    };

    return await sgMail.send(msg);
};

/**
 * Sending mail using nodemailer with different templates
 * @param {object} data - Email data
 * @param {string} data.email - Recipient email
 * @param {string} data.to - Recipient email (alternative)
 * @param {string} data.subject - Email subject
 * @param {string} data.template - Template path (e.g., '/welcome' or '/otp')
 * @param {object} data.data - Data to pass to template
 * @param {string} data.html - Direct HTML content
 * @param {string} type - Email type ('fogot', 'verify', 'welcome', etc.)
 * @returns {Promise<object>} - Email sending result
 */
exports.sendMail = async (data, type) => {
    try {
        let html = '';

        // Use template if provided
        if (data.template) {
            const templateData = data.data || data;
            html = await renderTemplate(data.template, templateData);
        }
        // Use direct HTML if provided
        else if (data.html) {
            html = data.html;
        }
        // Fallback: generate HTML based on type
        else if (type) {
            if (type === 'forgot' || type === 'fogot') {
                const name = data.name || data.fullName || 'User';
                const otp = data.token || data.otp || '';
                html = `<h1>One Time Password for your CoffeeBean account.</h1></br><p>Dear <b>${name}</b>,</p><p><b>${otp}</b> This is your one time password for Reset your account Password. Please Do not share it with anyone.</p></br><p>Thanks & Regards</p><P>Team CoffeeBean</p>`;
            } else if (type === 'verify') {
                const otp = data.token || data.otp || '';
                html = `<h1>One Time Password for your CoffeeBean account.</h1></br><p>Dear <b>Customer</b>,</p><p><b>${otp}</b> This is your one time password for Verify your account. Please Do not share it with anyone.</p></br><p>Thanks & Regards</p><P>Team CoffeeBean</p>`;
            } else if (type === 'welcome') {
                const name = data.name || data.fullName || 'User';
                html = `<h1>Welcome To CoffeeBean.</h1></br><p>Dear <b>${name}</b>,</p><p>Welcome to CoffeeBean! Your account has been successfully created.</p></br><p>Thanks & Regards</p><P>Team CoffeeBean</p>`;
            } else if (type === 'moderator') {
                const name = data.name || data.fullName || 'User';
                const email = data.email || '';
                const otp = data.token || data.otp || '';
                html = `<h1>Welcome To CoffeeBean.</h1></br><p>Dear <b>${name}</b>,</p><p>You are invitied by <b>${data?.userName}</b> as <b>Moderator</b> to manage <b>Dealers</b> And <b>Leads</b> those belongs to <b>${data?.companyName}</b> company.</p> <p>Your Login credentials are given below </p> <p>Username - <b>${email}</b></p> <p>Password - <b>${data?.password}</b></p> <p>OTP - <b>${otp}</b></p><p>Please verify your account.</p></br><p>Thanks & Regards</p><P>Team CoffeeBean</p>`;
            } else if (type === 'dealer') {
                const name = data.name || data.fullName || 'User';
                const email = data.email || '';
                const otp = data.token || data.otp || '';
                html = `<h1>Welcome To CoffeeBean.</h1></br><p>Dear <b>${name}</b>,</p><p>You are invitied by <b>${data?.userName}</b> as <b>Dealer</b> to manage <b>Leads</b> those belongs to <b>${data?.companyName}</b> company.</p> <p>Your Login credentials are given below </p> <p>Username - <b>${email}</b></p> <p>Password - <b>${data?.password}</b></p> <p>OTP - <b>${otp}</b></p><p>Please verify your account.</p></br><p>Thanks & Regards</p><P>Team CoffeeBean</p>`;
            }
        } else {
            throw new Error('Either template, html, or type must be provided');
        }

        // Validate SendGrid configuration
        if (!process.env.SENDGRID_API_KEY) {
            throw new Error('SENDGRID_API_KEY must be set in .env file');
        }

        if (!process.env.SENDGRID_FROM_EMAIL && !process.env.MAIL_FROM) {
            throw new Error('SENDGRID_FROM_EMAIL or MAIL_FROM must be set in .env file');
        }

        const mailOptions = {
            from: process.env.SENDGRID_FROM_EMAIL || process.env.MAIL_FROM,
            to: data.to || data.email,
            subject: data.subject || "Welcome To CoffeeBean",
            html: html
        };

        const result = await sendViaSendGrid(mailOptions);
        console.log('Email sent successfully via SendGrid');
        return { messageId: result[0]?.headers?.['x-message-id'] || 'sent' };
    } catch (error) {
        console.error('Error sending email:', error.message);
        
        // Provide helpful error messages for SendGrid issues
        if (error.response) {
            console.error('SendGrid API Error:', error.response.body);
            if (error.response.body?.errors) {
                error.response.body.errors.forEach(err => {
                    console.error(`- ${err.message}`);
                });
            }
        }
        
        return error;
    }
};
