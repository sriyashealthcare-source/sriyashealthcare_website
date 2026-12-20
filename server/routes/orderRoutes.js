const express = require('express');
const rateLimit = require('express-rate-limit');
const { protectAdmin } = require('../middleware/authMiddleware');
const {
  submitProductOrder,
  getAdminOrdersSummary,
  getAdminOrders,
  getAdminOrderById,
  updateAdminOrder,
  deleteAdminOrder
} = require('../controllers/orderController');

const publicOrderRouter = express.Router();
const adminOrderRouter = express.Router();

const orderSubmitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many order submissions from this network. Please wait a moment and try again.'
  }
});

// Public route: submit institutional order request (no pricing)
publicOrderRouter.post('/', orderSubmitLimiter, submitProductOrder);

// Protected Admin routes
adminOrderRouter.use(protectAdmin);
adminOrderRouter.get('/summary', getAdminOrdersSummary);
adminOrderRouter.get('/', getAdminOrders);
adminOrderRouter.get('/:id', getAdminOrderById);
adminOrderRouter.patch('/:id', updateAdminOrder);
adminOrderRouter.delete('/:id', deleteAdminOrder);

module.exports = {
  publicOrderRouter,
  adminOrderRouter
};
