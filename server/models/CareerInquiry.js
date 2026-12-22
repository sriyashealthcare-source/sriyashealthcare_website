const mongoose = require('mongoose');

const careerInquirySchema = new mongoose.Schema(
  {
    job_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'CareerJob',
      default: null,
      index: true
    },
    job_title: {
      type: String,
      trim: true,
      default: 'General Career Inquiry',
      index: true
    },
    application_reference: {
      type: String,
      trim: true,
      default: '',
      index: true
    },
    edit_token_hash: {
      type: String,
      trim: true,
      default: ''
    },
    is_edited: {
      type: Boolean,
      default: false
    },
    edited_at: {
      type: Date,
      default: null
    },
    edit_count: {
      type: Number,
      default: 0
    },
    full_name: {
      type: String,
      required: [true, 'Full name is required'],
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
    country_city: {
      type: String,
      required: [true, 'Current city and country are required'],
      trim: true
    },
    linkedin_or_portfolio_url: {
      type: String,
      trim: true,
      default: ''
    },
    resume_url: {
      type: String,
      trim: true,
      default: ''
    },
    resume_filename: {
      type: String,
      trim: true,
      default: ''
    },
    resume_public_id: {
      type: String,
      trim: true,
      default: ''
    },
    candidate_photo_url: {
      type: String,
      trim: true,
      default: ''
    },
    candidate_photo_filename: {
      type: String,
      trim: true,
      default: ''
    },
    candidate_photo_public_id: {
      type: String,
      trim: true,
      default: ''
    },
    aadhaar_number_encrypted: {
      type: String,
      trim: true,
      default: ''
    },
    aadhaar_last4: {
      type: String,
      trim: true,
      default: ''
    },
    aadhaar_masked: {
      type: String,
      trim: true,
      default: ''
    },
    aadhaar_card_url: {
      type: String,
      trim: true,
      default: ''
    },
    aadhaar_card_filename: {
      type: String,
      trim: true,
      default: ''
    },
    aadhaar_card_public_id: {
      type: String,
      trim: true,
      default: ''
    },
    aadhaar_card_resource_type: {
      type: String,
      enum: ['image', 'raw', ''],
      default: ''
    },
    kyc_consent: {
      type: Boolean,
      default: false
    },
    message: {
      type: String,
      required: [true, 'Message or question is required'],
      trim: true
    },
    status: {
      type: String,
      enum: ['New', 'Reviewed', 'Contacted', 'Shortlisted', 'Archived'],
      default: 'New',
      index: true
    },
    email_notification_sent: {
      type: Boolean,
      default: false
    },
    last_notified_at: {
      type: Date,
      default: null
    },
    submitted_at: {
      type: Date,
      default: Date.now,
      index: true
    },
    ipHash: {
      type: String,
      default: ''
    }
  },
  {
    collection: 'career_inquiries',
    timestamps: true
  }
);

careerInquirySchema.index({ submitted_at: -1, status: 1 });
careerInquirySchema.index({ job_id: 1, submitted_at: -1 });

module.exports = mongoose.model('CareerInquiry', careerInquirySchema);
