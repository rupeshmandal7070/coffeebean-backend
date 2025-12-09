const User = require("../model/user")
const dbService = require("../utils/dbServices");
const userTokens = require("../model/userTokens");
const { JWT, LOGIN_ACCESS,PLATFORM, MAX_LOGIN_RETRY_LIMIT,LOGIN_REACTIVE_TIME,FORGOT_PASSWORD_WITH} = require("../constants/authContstants");
const jwt = require("jsonwebtoken");
const common = require("../utils/common");
const dayjs = require("dayjs");
const emailService = require("./email");
const bcrypt = require("bcrypt");
const otpGenerator = require('otp-generator')

const generateToken = async (user, secret) => {
    return jwt.sign({ id: user.id, 'email': user.email }, secret, {
        expiresIn: JWT.EXPIRES_IN * 60*60*24
    });
}



const loginUser = async (username, password, platform, roleAccess) => {
    try {
        // Trim and normalize username
        username = username.trim();
        
        // Build query - first find by email/phone
        let baseWhere = {};
        const phoneRegex = /^\d{10,}$/;
        if (phoneRegex.test(username)) {
            baseWhere.phone = Number(username);
        } else {
            // Use case-insensitive email search
            baseWhere.email = new RegExp(`^${username.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i');
        }
        
        // Combine with isActive and isDeleted conditions
        // Allow isActive to be true, undefined, or null
        // Allow isDeleted to be false, undefined, or null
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
        
        let user = await dbService.findOne(User, where);

        if (user) {
            if (user.loginRetryLimit >= MAX_LOGIN_RETRY_LIMIT) {
                let now = dayjs();
                if (user.loginReactiveTime) {
                    let limitTime = dayjs(user.loginReactiveTime);
                    if (limitTime > now) {
                        let expireTime = dayjs().add(LOGIN_REACTIVE_TIME, 'minute');
                        if (!(limitTime > expireTime)) {
                            return {
                                flag: true,
                                data: `you have exceed the number of limit.you can login after ${common.getDifferenceOfTwoDatesInTime(now, limitTime)}.`
                            };
                        }
                        await dbService.updateOne(User, { _id: user.id }, {
                            loginReactiveTime: expireTime.toISOString(),
                            loginRetryLimit: user.loginRetryLimit + 1
                        });
                        return {
                            flag: true,
                            data: `you have exceed the number of limit.you can login after ${common.getDifferenceOfTwoDatesInTime(now, expireTime)}.`
                        };
                    } else {
                        user = await dbService.updateOne(User, { _id: user.id }, {
                            loginReactiveTime: '',
                            loginRetryLimit: 0
                        }, { new: true });
                    }
                } else {
                    // send error
                    let expireTime = dayjs().add(LOGIN_REACTIVE_TIME, 'minute');
                    await dbService.updateOne(User,
                        { _id: user.id, isActive: true, isDeleted: false },
                        {
                            loginReactiveTime: expireTime.toISOString(),
                            loginRetryLimit: user.loginRetryLimit + 1
                        });
                    return {
                        flag: true,
                        data: `you have exceed the number of limit.you can login after ${common.getDifferenceOfTwoDatesInTime(now, expireTime)}.`
                    };
                }
            }
        if (password) {
                const isPasswordMatched = await user.isPasswordMatch(password);
                if (!isPasswordMatched) {
                    await dbService.updateOne(User,
                        { _id: user.id, isActive: true, isDeleted: false },
                        { loginRetryLimit: user.loginRetryLimit + 1 });
                    return { flag: true, data: 'Incorrect Password' }
                }
            }
            const userData = user.toJSON()
            let token;
            if (!user.userType) {
                return { flag: true, data: 'You have not been assigned any role' }
            }
            if (platform == PLATFORM.USERAPP) {
                if (!LOGIN_ACCESS[user.userType].includes(PLATFORM.USERAPP)) {
                    return { flag: true, data: 'you are unable to access this platform' }
                }
                token = await generateToken(userData, JWT.USERAPP_SECRET)
            }
            else if (platform == PLATFORM.ADMIN) {
                if (!LOGIN_ACCESS[user.userType].includes(PLATFORM.ADMIN)) {
                    return { flag: true, data: 'you are unable to access this platform' }
                }
                token = await generateToken(userData, JWT.ADMIN_SECRET)
            }
          
         
            let expire = dayjs().add(JWT.EXPIRES_IN, 'second').toISOString();
            await dbService.create(userTokens, { userId: user.id, token: token, tokenExpiredTime: expire });

            let userToReturn = { ...userData, token };
            return { flag: false, data: userToReturn }

        } else {
            return { flag: true, data: 'User not exists' }
        }
    } catch (error) {
        throw new Error(error.message)
    }
};


const sendResetPasswordOtpNotification = async (user) => {
    let resultOfEmail = false;
    try {
        // Use flexible query pattern for consistency
        let where = {
            _id: user.id,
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
        }
       // let token = uuid();
        let token = otpGenerator.generate(4, { digits:true,lowerCaseAlphabets:false ,upperCaseAlphabets: false, specialChars: false });
        // Set expiration to 10 minutes from now
        let expires = dayjs().add(FORGOT_PASSWORD_WITH.EXPIRE_TIME, "minute").toISOString();
        await dbService.updateOne(User, where,
            { resetPasswordLink: { code: token, expireTime: expires } });
        if (user.email) {
            let viewType = "/reset-password/";
        
            let mailObj = {
                subject: "CoffeeBean Reset Password OTP",
                to: user.email,
                template: '/otp',
                data: {
                    user: user || '-',
                    token: token,
                    expireTime: FORGOT_PASSWORD_WITH.EXPIRE_TIME
                }
            };
            try {
                await emailService.sendMail(mailObj);
                resultOfEmail = true;
            } catch (error) {
                // Email sending failed
            }
        }
      
        return { resultOfEmail };
    } catch (error) {
        throw new Error(error.message);
    }
};


const resetPassword = async (user, newPassword) => {
    try {
        // Use flexible query pattern for consistency
        let where = {
            _id: user.id,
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
        }
        const dbUser = await dbService.findOne(User, where);
        if (!dbUser) {
            return {
                flag: true,
                data: "User not found",
            };
        }
        newPassword = await bcrypt.hash(newPassword, 8);
        await dbService.updateOne(User, where, {
            "password": newPassword,
            resetPasswordLink: {},
            loginRetryLimit: 0
        });
     
        return {
            flag: false,
            data: "Password reset successfully",
        };
    } catch (error) {
        throw new Error(error.message)
    }
};



const sendWelcomeRegisterByEmail = async (user) => {
    try {
       
        let mailObj = {
            subject: 'Welcome To CoffeeBean',
            to: user.email,
            template: '/welcome',   
            data: {
                name: user.name || user.email,
                email: user.email,
                ctaUrl: null
            }
        };
        try {
            await emailService.sendMail(mailObj);
            return true;
        } catch (error) {
            return false;
        }
    } catch (error) {
        return false;
    }
};




module.exports = {
    loginUser,
    sendResetPasswordOtpNotification,
    sendWelcomeRegisterByEmail,
    resetPassword
}