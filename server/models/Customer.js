const mongoose = require('mongoose');

const customerSchema = new mongoose.Schema(
  {
    google_id: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true
    },
    email: {
      type: String,
      required: true,
      unique: true,
      index: true,
      trim: true,
      lowercase: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    picture: {
      type: String,
      default: '',
      trim: true
    },
    email_verified: {
      type: Boolean,
      default: true
    },
    last_login_at: {
      type: Date,
      default: Date.now
    }
  },
  {
    collection: 'customers',
    timestamps: {
      createdAt: 'created_at',
      updatedAt: 'updated_at'
    }
  }
);

module.exports = mongoose.model('Customer', customerSchema);
