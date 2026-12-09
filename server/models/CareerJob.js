const mongoose = require('mongoose');

const careerJobSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Job title is required'],
      trim: true
    },
    department: {
      type: String,
      required: [true, 'Department is required'],
      trim: true,
      default: 'Sales & Clinical Support',
      index: true
    },
    location: {
      type: String,
      required: [true, 'Location is required'],
      trim: true,
      default: 'Chennai, India',
      index: true
    },
    employment_type: {
      type: String,
      enum: ['Full-Time', 'Part-Time', 'Contract', 'Internship'],
      default: 'Full-Time',
      trim: true
    },
    experience_required: {
      type: String,
      trim: true,
      default: '2–4 Years'
    },
    summary: {
      type: String,
      required: [true, 'Short job summary is required'],
      trim: true
    },
    responsibilities: {
      type: [String],
      default: []
    },
    qualifications: {
      type: [String],
      default: []
    },
    is_active: {
      type: Boolean,
      default: true,
      index: true
    },
    created_at: {
      type: Date,
      default: Date.now,
      index: true
    }
  },
  {
    collection: 'careers_jobs',
    timestamps: true
  }
);

careerJobSchema.index({ is_active: 1, created_at: -1 });

module.exports = mongoose.model('CareerJob', careerJobSchema);
