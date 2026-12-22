const { OAuth2Client } = require('google-auth-library');
const Customer = require('../models/Customer');
const {
  CUSTOMER_COOKIE_NAME,
  signCustomerToken
} = require('../middleware/customerAuthMiddleware');

function getGoogleClientId() {
  return String(process.env.GOOGLE_CLIENT_ID || process.env.VITE_GOOGLE_CLIENT_ID || '').trim();
}

function serializeCustomer(doc) {
  if (!doc) return null;
  const plain = typeof doc.toObject === 'function' ? doc.toObject() : doc;
  return {
    id: String(plain._id || plain.id),
    google_id: plain.google_id || '',
    email: String(plain.email || '').toLowerCase(),
    name: plain.name || '',
    picture: plain.picture || '',
    email_verified: plain.email_verified !== false,
    last_login_at: plain.last_login_at || plain.updated_at || new Date().toISOString()
  };
}

function getCustomerCookieOptions() {
  const isProd = process.env.NODE_ENV === 'production';
  return {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax',
    maxAge: 14 * 24 * 60 * 60 * 1000 // 14 days
  };
}

// GET /api/auth/google/config — Publicly expose configured Google OAuth Client ID (not secret)
const getGoogleAuthConfig = (req, res) => {
  const clientId = getGoogleClientId();
  res.status(200).json({
    success: true,
    configured: Boolean(clientId),
    clientId
  });
};

// POST /api/auth/google — Cryptographically verify Google Identity Services ID token
const googleSignIn = async (req, res, next) => {
  try {
    const credential = String(req.body?.credential || req.body?.idToken || '').trim();
    if (!credential) {
      return res.status(400).json({
        success: false,
        message: 'Google Sign-In credential token is required.'
      });
    }

    const googleClientId = getGoogleClientId();
    if (!googleClientId) {
      return res.status(503).json({
        success: false,
        message: 'Google Sign-In is not yet configured on the server (missing GOOGLE_CLIENT_ID).'
      });
    }

    let payload;
    try {
      const oauthClient = new OAuth2Client(googleClientId);
      const ticket = await oauthClient.verifyIdToken({
        idToken: credential,
        audience: googleClientId
      });
      payload = ticket.getPayload();
    } catch (verifyErr) {
      console.warn('[GoogleAuth] ID token verification failed:', verifyErr.message);
      return res.status(401).json({
        success: false,
        message: 'Google Sign-In verification failed. Please try signing in again.'
      });
    }

    if (!payload || !payload.sub || !payload.email) {
      return res.status(401).json({
        success: false,
        message: 'Unable to verify Google account email address.'
      });
    }

    if (payload.email_verified === false) {
      return res.status(403).json({
        success: false,
        message: 'Please use a verified Google email address to sign in.'
      });
    }

    const googleId = String(payload.sub).trim();
    const email = String(payload.email).trim().toLowerCase();
    const name = String(payload.name || email.split('@')[0]).trim().slice(0, 120);
    const picture = String(payload.picture || '').trim().slice(0, 500);
    const now = new Date();

    let customer = await Customer.findOne({
      $or: [{ google_id: googleId }, { email }]
    }).lean();

    if (customer) {
      customer = await Customer.findByIdAndUpdate(
        customer._id,
        {
          $set: {
            google_id: googleId,
            email,
            name,
            picture,
            email_verified: true,
            last_login_at: now
          }
        },
        { new: true }
      ).lean();
    } else {
      const created = await Customer.create({
        google_id: googleId,
        email,
        name,
        picture,
        email_verified: true,
        last_login_at: now
      });
      customer = typeof created.toObject === 'function' ? created.toObject() : created;
    }

    const token = signCustomerToken(customer);
    res.cookie(CUSTOMER_COOKIE_NAME, token, getCustomerCookieOptions());

    res.status(200).json({
      success: true,
      message: `Signed in as ${name}`,
      token,
      customer: serializeCustomer(customer)
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/auth/customer/me
const getCurrentCustomer = async (req, res) => {
  res.status(200).json({
    success: true,
    customer: req.customer
  });
};

// POST /api/auth/customer/logout
const logoutCustomer = (req, res) => {
  const isProd = process.env.NODE_ENV === 'production';
  res.clearCookie(CUSTOMER_COOKIE_NAME, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'none' : 'lax'
  });
  res.status(200).json({
    success: true,
    message: 'Signed out successfully.'
  });
};

module.exports = {
  getGoogleAuthConfig,
  googleSignIn,
  getCurrentCustomer,
  logoutCustomer
};
