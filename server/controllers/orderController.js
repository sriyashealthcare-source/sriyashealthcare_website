const crypto = require('crypto');
const ProductOrder = require('../models/ProductOrder');
const {
  VALID_ORDER_STATUSES,
  CANONICAL_ORDER_STATUSES,
  normalizeOrderStatus
} = require('../models/ProductOrder');
const { sendOrderNotifications, resolveOrderAdminEmail } = require('../utils/orderMailer');

function serializeOrder(order, options = {}) {
  if (!order) return null;
  const plain = typeof order.toObject === 'function' ? order.toObject() : order;
  const customer = plain.customer || {};
  const rawItems = Array.isArray(plain.items) ? plain.items : [];
  const items = rawItems.map((it) => ({
    product_id: String(it.product_id || ''),
    product_name: String(it.product_name || ''),
    product_code: String(it.product_code || ''),
    brand_name: String(it.brand_name || ''),
    category_name: String(it.category_name || ''),
    subcategory_name: String(it.subcategory_name || ''),
    image_url: String(it.image_url || ''),
    quantity: Math.max(1, parseInt(it.quantity, 10) || 1)
  }));

  const totalItemsCount = items.length;
  const totalUnitsCount = items.reduce((sum, it) => sum + it.quantity, 0);
  const normalizedStatus = normalizeOrderStatus(plain.status);
  const customerEmail = String(plain.customer_email || customer.email || '').trim().toLowerCase();

  const result = {
    id: String(plain._id || plain.id),
    _id: String(plain._id || plain.id),
    order_reference: plain.order_reference || '',
    customer_id: plain.customer_id ? String(plain.customer_id._id || plain.customer_id) : null,
    customer_email: customerEmail,
    customer: {
      full_name: customer.full_name || '',
      organization_name: customer.organization_name || '',
      email: customer.email || customerEmail,
      phone: customer.phone || '',
      address_city: customer.address_city || '',
      notes: customer.notes || ''
    },
    items,
    total_items_count: plain.total_items_count || totalItemsCount,
    total_units_count: plain.total_units_count || totalUnitsCount,
    status: normalizedStatus,
    tracking_notes: plain.tracking_notes || '',
    email_notification_sent: Boolean(plain.email_notification_sent),
    customer_confirmation_sent: Boolean(plain.customer_confirmation_sent),
    created_at: plain.created_at || plain.createdAt || new Date().toISOString(),
    updated_at: plain.updated_at || plain.updatedAt || plain.created_at || new Date().toISOString()
  };

  if (!options.customerView) {
    result.admin_notes = plain.admin_notes || '';
  }

  return result;
}

async function generateUniqueOrderReference() {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const code = crypto.randomInt(1000, 10000);
    const ref = `SHC-ORD-${year}-${code}`;
    const existing = await ProductOrder.findOne({ order_reference: ref }).lean();
    if (!existing) return ref;
  }
  const fallbackHex = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `SHC-ORD-${year}-${fallbackHex}`;
}

// ═══════════════════════════════════════════════════════════
// PUBLIC ENDPOINT — Submit Institutional Product Order Request
// ═══════════════════════════════════════════════════════════

// POST /api/orders
const submitProductOrder = async (req, res, next) => {
  try {
    const body = req.body || {};
    const rawCustomer = body.customer || body;

    const fullName = String(rawCustomer.full_name || req.customer?.name || '').trim().slice(0, 120);
    const organizationName = String(rawCustomer.organization_name || '').trim().slice(0, 180);
    // If signed in with Google, strictly bind order to verified Google email
    const email = String(req.customer?.email || rawCustomer.email || '').trim().toLowerCase().slice(0, 160);
    const phone = String(rawCustomer.phone || '').trim().slice(0, 50);
    const addressCity = String(rawCustomer.address_city || '').trim().slice(0, 320);
    const notes = String(rawCustomer.notes || '').trim().slice(0, 2000);

    if (!fullName) {
      return res.status(400).json({ success: false, message: 'Please enter the contact person full name.' });
    }
    if (!organizationName) {
      return res.status(400).json({ success: false, message: 'Please enter the hospital, clinic, institution, or company name.' });
    }
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (!phone || phone.replace(/[^0-9]/g, '').length < 6) {
      return res.status(400).json({ success: false, message: 'Please enter a valid phone or WhatsApp number with country code.' });
    }
    if (!addressCity) {
      return res.status(400).json({ success: false, message: 'Please enter the delivery city, state, or address.' });
    }

    const rawItems = Array.isArray(body.items) ? body.items : [];
    if (rawItems.length === 0) {
      return res.status(400).json({ success: false, message: 'Your order list is empty. Please add at least one product.' });
    }

    // Strictly map ONLY non-pricing product metadata + requested quantity
    const sanitizedItems = rawItems
      .slice(0, 150)
      .map((item) => {
        const qty = Math.min(99999, Math.max(1, parseInt(item?.quantity, 10) || 1));
        return {
          product_id: String(item?.product_id || item?._id || item?.id || '').trim().slice(0, 100),
          product_name: String(item?.product_name || item?.name || '').trim().slice(0, 220),
          product_code: String(item?.product_code || '').trim().slice(0, 100),
          brand_name: String(item?.brand_name || '').trim().slice(0, 120),
          category_name: String(item?.category_name || '').trim().slice(0, 120),
          subcategory_name: String(item?.subcategory_name || '').trim().slice(0, 120),
          image_url: String(item?.image_url || '').trim().slice(0, 500),
          quantity: qty
        };
      })
      .filter((item) => item.product_id && item.product_name);

    if (sanitizedItems.length === 0) {
      return res.status(400).json({ success: false, message: 'Please include valid product items in your order list.' });
    }

    const totalItemsCount = sanitizedItems.length;
    const totalUnitsCount = sanitizedItems.reduce((sum, item) => sum + item.quantity, 0);
    const orderReference = await generateUniqueOrderReference();

    const now = new Date();
    const created = await ProductOrder.create({
      order_reference: orderReference,
      customer_id: req.customer?.id || null,
      customer_email: email,
      customer: {
        full_name: fullName,
        organization_name: organizationName,
        email,
        phone,
        address_city: addressCity,
        notes
      },
      items: sanitizedItems,
      total_items_count: totalItemsCount,
      total_units_count: totalUnitsCount,
      status: 'Order Received',
      tracking_notes: '',
      admin_notes: '',
      created_at: now,
      updated_at: now
    });

    const serialized = serializeOrder(created);

    // Fire notifications without blocking order persistence if email provider fails
    let notificationResult = { adminSent: false, customerSent: false };
    try {
      notificationResult = await sendOrderNotifications(serialized);
      if (notificationResult.adminSent || notificationResult.customerSent) {
        await ProductOrder.findByIdAndUpdate(created._id, {
          $set: {
            email_notification_sent: Boolean(notificationResult.adminSent),
            customer_confirmation_sent: Boolean(notificationResult.customerSent)
          }
        });
        serialized.email_notification_sent = Boolean(notificationResult.adminSent);
        serialized.customer_confirmation_sent = Boolean(notificationResult.customerSent);
      }
    } catch (mailErr) {
      console.warn('[Orders] Notification dispatch error:', mailErr.message);
    }

    res.status(201).json({
      success: true,
      message: `Order request ${orderReference} submitted successfully.`,
      order: serialized
    });
  } catch (error) {
    next(error);
  }
};

// ═══════════════════════════════════════════════════════════
// CUSTOMER ENDPOINT — Signed-In Buyer Order History & Live Tracker
// ═══════════════════════════════════════════════════════════

// GET /api/orders/my-orders (Protected by protectCustomer)
const getMyOrders = async (req, res, next) => {
  try {
    const customerEmail = String(req.customer?.email || '').trim().toLowerCase();
    if (!customerEmail) {
      return res.status(401).json({ success: false, message: 'Please sign in with Google to view your orders.' });
    }

    const docs = await ProductOrder.find({
      $or: [
        { customer_email: customerEmail },
        { 'customer.email': customerEmail }
      ]
    })
      .sort({ created_at: -1 })
      .lean();

    const orders = docs.map((doc) => serializeOrder(doc, { customerView: true }));

    res.status(200).json({
      success: true,
      customer: req.customer,
      total: orders.length,
      orders
    });
  } catch (error) {
    next(error);
  }
};

// ═══════════════════════════════════════════════════════════
// ADMIN ENDPOINTS — Order Processing & Management
// ═══════════════════════════════════════════════════════════

// GET /api/admin/orders/summary
const getAdminOrdersSummary = async (req, res, next) => {
  try {
    const allOrders = await ProductOrder.find({}).lean();
    const newOrdersCount = allOrders.filter(
      (o) => normalizeOrderStatus(o.status) === 'Order Received'
    ).length;
    res.status(200).json({
      success: true,
      totalOrders: allOrders.length,
      newOrdersCount
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/admin/orders
const getAdminOrders = async (req, res, next) => {
  try {
    const statusFilter = String(req.query.status || '').trim();
    const searchQuery = String(req.query.q || '').trim().toLowerCase();

    const allDocs = await ProductOrder.find({}).sort({ created_at: -1 }).lean();
    const allSerialized = allDocs.map((doc) => serializeOrder(doc));

    const statusCounts = {
      All: allSerialized.length,
      'Order Received': 0,
      'Processing & Batch Allocation': 0,
      Dispatched: 0,
      Delivered: 0,
      Cancelled: 0
    };

    for (const ord of allSerialized) {
      if (Object.prototype.hasOwnProperty.call(statusCounts, ord.status)) {
        statusCounts[ord.status] += 1;
      }
    }

    let filtered = allSerialized;
    if (statusFilter && statusFilter !== 'All' && VALID_ORDER_STATUSES.includes(statusFilter)) {
      const normalizedFilter = normalizeOrderStatus(statusFilter);
      filtered = filtered.filter((ord) => ord.status === normalizedFilter);
    }

    if (searchQuery) {
      filtered = filtered.filter((ord) => {
        const haystacks = [
          ord.order_reference,
          ord.customer.full_name,
          ord.customer.organization_name,
          ord.customer.email,
          ord.customer.phone,
          ord.customer.address_city,
          ...(ord.items || []).map((i) => `${i.product_name} ${i.product_code} ${i.brand_name}`)
        ];
        return haystacks.some((val) => String(val || '').toLowerCase().includes(searchQuery));
      });
    }

    const adminEmail = await resolveOrderAdminEmail();

    res.status(200).json({
      success: true,
      orders: filtered,
      total: filtered.length,
      statusCounts,
      newOrdersCount: statusCounts['Order Received'],
      adminEmail
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/admin/orders/:id
const getAdminOrderById = async (req, res, next) => {
  try {
    const doc = await ProductOrder.findById(req.params.id).lean();
    if (!doc) {
      return res.status(404).json({ success: false, message: 'Order request not found.' });
    }
    res.status(200).json({
      success: true,
      order: serializeOrder(doc)
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/admin/orders/:id
const updateAdminOrder = async (req, res, next) => {
  try {
    const body = req.body || {};
    const existing = await ProductOrder.findById(req.params.id).lean();
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Order request not found.' });
    }

    const updates = {
      updated_at: new Date()
    };

    if (body.status !== undefined) {
      const nextStatus = String(body.status).trim();
      if (!VALID_ORDER_STATUSES.includes(nextStatus)) {
        return res.status(400).json({
          success: false,
          message: `Invalid order status. Allowed: ${CANONICAL_ORDER_STATUSES.join(', ')}.`
        });
      }
      updates.status = normalizeOrderStatus(nextStatus);
    }

    if (body.tracking_notes !== undefined) {
      updates.tracking_notes = String(body.tracking_notes || '').trim().slice(0, 2000);
    }

    if (body.admin_notes !== undefined) {
      updates.admin_notes = String(body.admin_notes || '').trim().slice(0, 4000);
    }

    const updated = await ProductOrder.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true }
    ).lean();

    res.status(200).json({
      success: true,
      message: 'Order updated successfully.',
      order: serializeOrder(updated)
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/admin/orders/:id
const deleteAdminOrder = async (req, res, next) => {
  try {
    const deleted = await ProductOrder.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Order request not found.' });
    }
    res.status(200).json({
      success: true,
      message: `Order ${deleted.order_reference || ''} deleted.`
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  submitProductOrder,
  getMyOrders,
  getAdminOrdersSummary,
  getAdminOrders,
  getAdminOrderById,
  updateAdminOrder,
  deleteAdminOrder
};
