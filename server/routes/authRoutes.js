const express = require('express');
const rateLimit = require('express-rate-limit');
const {
  loginAdmin,
  logoutAdmin,
  getCurrentAdmin,
  updateAdminProfile,
  updateAdminPassword
} = require('../controllers/authController');
const {
  getGoogleAuthConfig,
  googleSignIn,
  getCurrentCustomer,
  logoutCustomer
} = require('../controllers/customerAuthController');
const { protectAdmin } = require('../middleware/authMiddleware');
const { protectCustomer } = require('../middleware/customerAuthMiddleware');
const { validateLoginInput } = require('../middleware/validationMiddleware');

const router = express.Router();

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many login attempts. Please try again after 15 minutes.'
  }
});

// Admin authentication routes (strictly separate from customer Google auth)
router.post('/login', loginLimiter, validateLoginInput, loginAdmin);
router.post('/logout', logoutAdmin);
router.get('/me', protectAdmin, getCurrentAdmin);
router.put('/profile', protectAdmin, updateAdminProfile);
router.put('/password', protectAdmin, updateAdminPassword);

// Customer Google OAuth 2.0 routes
router.get('/google/config', getGoogleAuthConfig);
router.post('/google', loginLimiter, googleSignIn);
router.get('/customer/me', protectCustomer, getCurrentCustomer);
router.post('/customer/logout', logoutCustomer);

module.exports = router;

