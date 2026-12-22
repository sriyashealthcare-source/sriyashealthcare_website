const jwt = require('jsonwebtoken');
const Customer = require('../models/Customer');
const { getJwtSecret } = require('./authMiddleware');

const CUSTOMER_COOKIE_NAME = 'sriyas_customer_token';

/**
 * Distinct signing secret for customer sessions so customer JWTs can NEVER
 * be accepted by protectAdmin (which verifies against getJwtSecret() + Admin model).
 */
const getCustomerJwtSecret = () => {
  if (process.env.CUSTOMER_JWT_SECRET && process.env.CUSTOMER_JWT_SECRET.trim()) {
    return process.env.CUSTOMER_JWT_SECRET.trim();
  }
  return `${getJwtSecret()}::customer_session_v1`;
};

const signCustomerToken = (customer) => {
  return jwt.sign(
    {
      id: String(customer._id || customer.id),
      email: String(customer.email || '').toLowerCase(),
      type: 'customer'
    },
    getCustomerJwtSecret(),
    { expiresIn: '14d' }
  );
};

const extractCustomerToken = (req) => {
  if (req.cookies && req.cookies[CUSTOMER_COOKIE_NAME]) {
    return req.cookies[CUSTOMER_COOKIE_NAME];
  }
  if (req.headers['x-customer-token']) {
    return String(req.headers['x-customer-token']).trim();
  }
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer ')) {
    return req.headers.authorization.split(' ')[1];
  }
  return null;
};

const protectCustomer = async (req, res, next) => {
  try {
    const token = extractCustomerToken(req);
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Please sign in with Google to view your orders.'
      });
    }

    const decoded = jwt.verify(token, getCustomerJwtSecret());
    if (!decoded || decoded.type !== 'customer' || !decoded.id) {
      return res.status(401).json({
        success: false,
        message: 'Invalid customer session. Please sign in with Google again.'
      });
    }

    const customer = await Customer.findById(decoded.id).lean();
    if (!customer) {
      return res.status(401).json({
        success: false,
        message: 'Customer session expired. Please sign in with Google again.'
      });
    }

    req.customer = {
      id: String(customer._id),
      google_id: customer.google_id,
      email: String(customer.email || '').toLowerCase(),
      name: customer.name || '',
      picture: customer.picture || ''
    };

    return next();
  } catch (error) {
    return res.status(401).json({
      success: false,
      message:
        error.name === 'TokenExpiredError'
          ? 'Your session has expired. Please sign in with Google again.'
          : 'Please sign in with Google to access your orders.'
    });
  }
};

/**
 * Attaches req.customer if a valid customer session is present,
 * while allowing unauthenticated guest checkout without error.
 */
const optionalCustomerAuth = async (req, res, next) => {
  try {
    const token = extractCustomerToken(req);
    if (!token) return next();

    const decoded = jwt.verify(token, getCustomerJwtSecret());
    if (!decoded || decoded.type !== 'customer' || !decoded.id) return next();

    const customer = await Customer.findById(decoded.id).lean();
    if (customer) {
      req.customer = {
        id: String(customer._id),
        google_id: customer.google_id,
        email: String(customer.email || '').toLowerCase(),
        name: customer.name || '',
        picture: customer.picture || ''
      };
    }
  } catch (_) {
    // Guest fallback — never block order submission if stale customer cookie exists
  }
  return next();
};

module.exports = {
  CUSTOMER_COOKIE_NAME,
  getCustomerJwtSecret,
  signCustomerToken,
  protectCustomer,
  optionalCustomerAuth
};
