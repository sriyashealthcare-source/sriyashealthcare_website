const mongoose = require('mongoose');

const CANONICAL_ORDER_STATUSES = [
  'Order Received',
  'Processing & Batch Allocation',
  'Dispatched',
  'Delivered',
  'Cancelled'
];

const VALID_ORDER_STATUSES = [
  ...CANONICAL_ORDER_STATUSES,
  // Legacy status values retained for seamless backwards compatibility with existing records
  'New Order',
  'Under Review',
  'Confirmed / Processing',
  'Completed'
];

function normalizeOrderStatus(rawStatus) {
  const s = String(rawStatus || '').trim();
  if (s === 'New Order' || !s) return 'Order Received';
  if (s === 'Under Review' || s === 'Confirmed / Processing') return 'Processing & Batch Allocation';
  if (s === 'Completed') return 'Delivered';
  if (CANONICAL_ORDER_STATUSES.includes(s)) return s;
  return 'Order Received';
}

const orderItemSchema = new mongoose.Schema(
  {
    product_id: {
      type: String,
      required: true,
      trim: true
    },
    product_name: {
      type: String,
      required: true,
      trim: true
    },
    product_code: {
      type: String,
      default: '',
      trim: true
    },
    brand_name: {
      type: String,
      default: '',
      trim: true
    },
    category_name: {
      type: String,
      default: '',
      trim: true
    },
    subcategory_name: {
      type: String,
      default: '',
      trim: true
    },
    image_url: {
      type: String,
      default: '',
      trim: true
    },
    quantity: {
      type: Number,
      required: true,
      min: 1
    }
  },
  { _id: false }
);

const productOrderSchema = new mongoose.Schema(
  {
    order_reference: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true
    },
    customer_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Customer',
      default: null,
      index: true
    },
    customer_email: {
      type: String,
      default: '',
      trim: true,
      lowercase: true,
      index: true
    },
    customer: {
      full_name: {
        type: String,
        required: [true, 'Contact person full name is required'],
        trim: true
      },
      organization_name: {
        type: String,
        required: [true, 'Hospital, clinic, institution, or company name is required'],
        trim: true
      },
      email: {
        type: String,
        required: [true, 'Email address is required'],
        trim: true,
        lowercase: true
      },
      phone: {
        type: String,
        required: [true, 'Phone / WhatsApp number is required'],
        trim: true
      },
      address_city: {
        type: String,
        required: [true, 'Delivery city, state, or address is required'],
        trim: true
      },
      notes: {
        type: String,
        default: '',
        trim: true
      }
    },
    items: {
      type: [orderItemSchema],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length > 0,
        message: 'At least one product item is required.'
      }
    },
    total_items_count: {
      type: Number,
      required: true,
      min: 1
    },
    total_units_count: {
      type: Number,
      required: true,
      min: 1
    },
    status: {
      type: String,
      enum: VALID_ORDER_STATUSES,
      default: 'Order Received',
      index: true
    },
    tracking_notes: {
      type: String,
      default: '',
      trim: true
    },
    admin_notes: {
      type: String,
      default: '',
      trim: true
    },
    email_notification_sent: {
      type: Boolean,
      default: false
    },
    customer_confirmation_sent: {
      type: Boolean,
      default: false
    }
  },
  {
    collection: 'product_orders',
    timestamps: {
      createdAt: 'created_at',
      updatedAt: 'updated_at'
    }
  }
);

productOrderSchema.index({ status: 1, created_at: -1 });
productOrderSchema.index({ customer_email: 1, created_at: -1 });
productOrderSchema.index({ created_at: -1 });

module.exports = mongoose.model('ProductOrder', productOrderSchema);
module.exports.VALID_ORDER_STATUSES = VALID_ORDER_STATUSES;
module.exports.CANONICAL_ORDER_STATUSES = CANONICAL_ORDER_STATUSES;
module.exports.normalizeOrderStatus = normalizeOrderStatus;
