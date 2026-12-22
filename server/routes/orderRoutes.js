const express = require('express');
const rateLimit = require('express-rate-limit');
const { protectAdmin } = require('../middleware/authMiddleware');
const { protectCustomer, optionalCustomerAuth } = require('../middleware/customerAuthMiddleware');
const {
  submitProductOrder,
  getMyOrders,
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

// Public / Customer-linked route: submit institutional order request (no pricing)
publicOrderRouter.post('/', orderSubmitLimiter, optionalCustomerAuth, submitProductOrder);

// Signed-in Buyer Order History & Live Tracker (MUST precede /:id)
publicOrderRouter.get('/my-orders', protectCustomer, getMyOrders);

// Admin-protected routes directly on /api/orders (matching REST convention)
publicOrderRouter.get('/summary', protectAdmin, getAdminOrdersSummary);
publicOrderRouter.get('/', protectAdmin, getAdminOrders);
publicOrderRouter.get('/:id', protectAdmin, getAdminOrderById);
publicOrderRouter.patch('/:id', protectAdmin, updateAdminOrder);
publicOrderRouter.delete('/:id', protectAdmin, deleteAdminOrder);

// Protected Admin alias routes on /api/admin/orders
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
