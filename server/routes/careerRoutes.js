const express = require('express');
const rateLimit = require('express-rate-limit');
const {
  getPublicJobs,
  getPublicJobById,
  submitCareerInquiry,
  getAdminJobs,
  createAdminJob,
  updateAdminJob,
  toggleAdminJobStatus,
  deleteAdminJob,
  getAdminInquiries,
  updateAdminInquiryStatus,
  notifyAdminForInquiry,
  deleteAdminInquiry
} = require('../controllers/careerController');
const { protectAdmin } = require('../middleware/authMiddleware');
const { uploadCareerResume } = require('../middleware/uploadMiddleware');

const careerInquiryLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20,
  message: {
    success: false,
    message: 'Too many career submissions from this connection. Please try again shortly.'
  }
});

const publicCareerRouter = express.Router();
publicCareerRouter.get('/jobs', getPublicJobs);
publicCareerRouter.get('/jobs/:id', getPublicJobById);
publicCareerRouter.post('/inquiries', careerInquiryLimiter, uploadCareerResume, submitCareerInquiry);

const adminCareerRouter = express.Router();
adminCareerRouter.use(protectAdmin);
adminCareerRouter.get('/jobs', getAdminJobs);
adminCareerRouter.post('/jobs', createAdminJob);
adminCareerRouter.put('/jobs/:id', updateAdminJob);
adminCareerRouter.patch('/jobs/:id/toggle', toggleAdminJobStatus);
adminCareerRouter.delete('/jobs/:id', deleteAdminJob);

adminCareerRouter.get('/inquiries', getAdminInquiries);
adminCareerRouter.patch('/inquiries/:id/status', updateAdminInquiryStatus);
adminCareerRouter.post('/inquiries/:id/notify', notifyAdminForInquiry);
adminCareerRouter.delete('/inquiries/:id', deleteAdminInquiry);

module.exports = {
  publicCareerRouter,
  adminCareerRouter
};
