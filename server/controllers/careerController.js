const crypto = require('crypto');
const CareerJob = require('../models/CareerJob');
const CareerInquiry = require('../models/CareerInquiry');
const { uploadBuffer, deleteAsset, CLOUDINARY_FOLDERS } = require('../config/cloudinary');
const { sendCareerAdminNotification, buildCareerEmailPayload, resolveAdminNotificationEmail } = require('../utils/careerMailer');
const {
  normalizeAadhaarDigits,
  isValidAadhaarDigits,
  formatAadhaarDisplay,
  maskAadhaarDigits,
  encryptAadhaar,
  decryptAadhaar
} = require('../utils/kycCrypto');

const VALID_EMPLOYMENT_TYPES = ['Full-Time', 'Part-Time', 'Contract', 'Internship'];
const VALID_INQUIRY_STATUSES = ['New', 'Reviewed', 'Contacted', 'Shortlisted', 'Archived'];

function hashEditToken(token) {
  return crypto.createHash('sha256').update(String(token || '')).digest('hex');
}

function verifyEditToken(providedToken, storedHash) {
  if (!providedToken || !storedHash) return false;
  try {
    const providedBuf = Buffer.from(hashEditToken(providedToken), 'hex');
    const storedBuf = Buffer.from(String(storedHash), 'hex');
    if (providedBuf.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(providedBuf, storedBuf);
  } catch (_) {
    return false;
  }
}

async function generateApplicationReference() {
  const year = new Date().getFullYear();
  for (let attempt = 0; attempt < 8; attempt++) {
    const suffix = crypto.randomBytes(2).toString('hex').toUpperCase();
    const candidate = `SHC-APP-${year}-${suffix}`;
    const exists = await CareerInquiry.findOne({ application_reference: candidate }).lean().catch(() => null);
    if (!exists) return candidate;
  }
  return `SHC-APP-${year}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
}

function normalizeAndValidateProfileUrl(raw) {
  const trimmed = String(raw || '').trim().slice(0, 300);
  if (!trimmed) return { valid: false, url: '' };
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname || !parsed.hostname.includes('.')) {
      return { valid: false, url: '' };
    }
    return { valid: true, url: parsed.toString() };
  } catch (_) {
    return { valid: false, url: '' };
  }
}

function parseBulletList(input) {
  if (Array.isArray(input)) {
    return input
      .map((item) => String(item || '').trim())
      .filter(Boolean)
      .slice(0, 40);
  }
  if (typeof input === 'string') {
    return input
      .split(/\r?\n/)
      .map((line) => line.replace(/^[\s•\-*]+/, '').trim())
      .filter(Boolean)
      .slice(0, 40);
  }
  return [];
}

function serializeJob(job, inquiryCount = undefined) {
  if (!job) return null;
  const plain = typeof job.toObject === 'function' ? job.toObject() : job;
  const out = {
    id: String(plain._id || plain.id),
    _id: String(plain._id || plain.id),
    title: plain.title || '',
    department: plain.department || 'Sales & Clinical Support',
    location: plain.location || 'Chennai, India',
    employment_type: plain.employment_type || 'Full-Time',
    experience_required: plain.experience_required || '',
    summary: plain.summary || '',
    responsibilities: Array.isArray(plain.responsibilities) ? plain.responsibilities : [],
    qualifications: Array.isArray(plain.qualifications) ? plain.qualifications : [],
    is_active: plain.is_active !== false,
    created_at: plain.created_at || plain.createdAt || new Date().toISOString(),
    updated_at: plain.updatedAt || plain.created_at || new Date().toISOString()
  };
  if (inquiryCount !== undefined) {
    out.inquiry_count = inquiryCount;
  }
  return out;
}

function serializeInquiry(inq) {
  if (!inq) return null;
  const plain = typeof inq.toObject === 'function' ? inq.toObject() : inq;
  return {
    id: String(plain._id || plain.id),
    _id: String(plain._id || plain.id),
    application_reference: plain.application_reference || '',
    job_id: plain.job_id ? String(plain.job_id._id || plain.job_id) : null,
    job_title: plain.job_title || 'General Career Inquiry',
    full_name: plain.full_name || '',
    email: plain.email || '',
    phone: plain.phone || '',
    country_city: plain.country_city || '',
    linkedin_or_portfolio_url: plain.linkedin_or_portfolio_url || '',
    resume_url: plain.resume_url || '',
    resume_filename: plain.resume_filename || '',
    candidate_photo_url: plain.candidate_photo_url || '',
    candidate_photo_filename: plain.candidate_photo_filename || '',
    aadhaar_masked: plain.aadhaar_masked || (plain.aadhaar_last4 ? `XXXX-XXXX-${plain.aadhaar_last4}` : ''),
    has_aadhaar_number: Boolean(plain.aadhaar_number_encrypted),
    aadhaar_card_url: plain.aadhaar_card_url || '',
    aadhaar_card_filename: plain.aadhaar_card_filename || '',
    aadhaar_card_resource_type: plain.aadhaar_card_resource_type || '',
    kyc_consent: Boolean(plain.kyc_consent),
    is_edited: Boolean(plain.is_edited),
    edited_at: plain.edited_at || null,
    edit_count: Number(plain.edit_count || 0),
    message: plain.message || '',
    status: plain.status || 'New',
    email_notification_sent: Boolean(plain.email_notification_sent),
    last_notified_at: plain.last_notified_at || null,
    submitted_at: plain.submitted_at || plain.createdAt || new Date().toISOString()
  };
}

// ═══════════════════════════════════════════════════════════
// PUBLIC ENDPOINTS
// ═══════════════════════════════════════════════════════════

// GET /api/careers/jobs — Active job postings for public Careers page
const getPublicJobs = async (req, res, next) => {
  try {
    const jobs = await CareerJob.find({ is_active: true }).sort({ created_at: -1 }).lean();
    const serialized = jobs.map((j) => serializeJob(j));

    const departments = Array.from(new Set(serialized.map((j) => j.department).filter(Boolean))).sort();
    const locations = Array.from(new Set(serialized.map((j) => j.location).filter(Boolean))).sort();

    res.status(200).json({
      success: true,
      jobs: serialized,
      departments,
      locations,
      total: serialized.length
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/careers/jobs/:id — Single active job posting
const getPublicJobById = async (req, res, next) => {
  try {
    const job = await CareerJob.findById(req.params.id).lean();
    if (!job || job.is_active === false) {
      return res.status(404).json({ success: false, message: 'Job opening not found or no longer active.' });
    }
    res.status(200).json({
      success: true,
      job: serializeJob(job)
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/careers/applications (and /api/careers/inquiries) — Unified compulsory application & general inquiry submission
const submitCareerInquiry = async (req, res, next) => {
  try {
    const body = req.body || {};
    const rawJobId = String(body.job_id || '').trim();
    const cleanFullName = String(body.full_name || '').trim().slice(0, 120);
    const cleanEmail = String(body.email || '').trim().toLowerCase().slice(0, 160);
    const cleanPhone = String(body.phone || '').trim().slice(0, 50);
    const cleanCountryCity = String(body.country_city || '').trim().slice(0, 140);
    const cleanMessage = String(body.message || '').trim().slice(0, 4000);

    if (!cleanFullName || cleanFullName.length < 2) {
      return res.status(400).json({ success: false, message: 'Please enter your full name.' });
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (!cleanPhone || cleanPhone.replace(/[^0-9]/g, '').length < 6) {
      return res.status(400).json({ success: false, message: 'Please enter a valid phone or WhatsApp number with country code.' });
    }
    if (!cleanCountryCity || cleanCountryCity.length < 2) {
      return res.status(400).json({ success: false, message: 'Please enter your current city and country.' });
    }

    const linkedinResult = normalizeAndValidateProfileUrl(body.linkedin_or_portfolio_url);
    if (!linkedinResult.valid) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid LinkedIn or Portfolio URL (e.g., https://www.linkedin.com/in/your-profile).'
      });
    }
    const finalLinkedin = linkedinResult.url;

    if (!cleanMessage || cleanMessage.length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a brief introduction, cover note, or questions about the role (at least 10 characters).'
      });
    }

    // Resolve job_id and job_title cleanly
    let resolvedJobId = null;
    let resolvedJobTitle = String(body.job_title || '').trim().slice(0, 200) || 'General Career Inquiry';

    if (rawJobId && rawJobId !== 'general') {
      try {
        const job = await CareerJob.findById(rawJobId).lean();
        if (job) {
          resolvedJobId = job._id;
          resolvedJobTitle = job.title;
        }
      } catch (_) {
        // Invalid ObjectId -> keep as General Career Inquiry unless custom title given
      }
    } else {
      resolvedJobId = null;
      if (!body.job_title || body.job_title === 'general') {
        resolvedJobTitle = 'General Career Inquiry';
      }
    }

    // Extract uploaded files — ALL THREE files are strictly mandatory on initial submission
    const photoFile = req.files?.candidate_photo?.[0] || null;
    const aadhaarCardFile = req.files?.aadhaar_card?.[0] || null;
    const resumeFile = req.files?.resume?.[0] || req.file || null;

    if (!photoFile || !photoFile.buffer) {
      return res.status(400).json({
        success: false,
        message: 'Candidate photograph is required (JPG, JPEG, PNG, or WEBP, max 5 MB).'
      });
    }

    const rawAadhaarInput = String(body.aadhaar_number || '').trim();
    const aadhaarDigits = normalizeAadhaarDigits(rawAadhaarInput);
    if (!isValidAadhaarDigits(aadhaarDigits)) {
      return res.status(400).json({
        success: false,
        message: 'A valid 12-digit Aadhaar number (XXXX XXXX XXXX) is required.'
      });
    }
    const aadhaarEncrypted = encryptAadhaar(aadhaarDigits);
    const aadhaarLast4 = aadhaarDigits.slice(-4);
    const aadhaarMasked = maskAadhaarDigits(aadhaarDigits);

    if (!aadhaarCardFile || !aadhaarCardFile.buffer) {
      return res.status(400).json({
        success: false,
        message: 'Aadhaar / ID Card document upload is required (JPG, JPEG, PNG, or PDF, max 5 MB).'
      });
    }

    if (!resumeFile || !resumeFile.buffer) {
      return res.status(400).json({
        success: false,
        message: 'Resume / CV upload is required (PDF, DOC, or DOCX, max 10 MB).'
      });
    }

    const rawConsent = body.kyc_consent;
    const kycConsent =
      rawConsent === true ||
      rawConsent === 'true' ||
      rawConsent === '1' ||
      rawConsent === 'on';
    if (!kycConsent) {
      return res.status(400).json({
        success: false,
        message:
          'Please confirm your consent for Sriyas Healthcare Private Limited to process your photograph and identity details for recruitment verification.'
      });
    }

    // Upload Candidate Photograph
    const uploadedPhoto = await uploadBuffer(
      photoFile.buffer,
      photoFile.originalname || 'candidate-photo.jpg',
      CLOUDINARY_FOLDERS.careerPhotos || 'sriyas-healthcare/careers/photos',
      'image'
    );
    const candidatePhotoUrl = uploadedPhoto.url || '';
    const candidatePhotoFilename = photoFile.originalname || uploadedPhoto.filename || 'candidate-photo.jpg';
    const candidatePhotoPublicId = uploadedPhoto.publicId || '';

    // Upload Aadhaar / ID Card Document (JPG, PNG, or PDF)
    const lowerIdName = (aadhaarCardFile.originalname || '').toLowerCase();
    const isPdf = aadhaarCardFile.mimetype === 'application/pdf' || lowerIdName.endsWith('.pdf');
    const aadhaarCardResourceType = isPdf ? 'raw' : 'image';
    const uploadedId = await uploadBuffer(
      aadhaarCardFile.buffer,
      aadhaarCardFile.originalname || (isPdf ? 'aadhaar-id.pdf' : 'aadhaar-id.jpg'),
      CLOUDINARY_FOLDERS.careerIds || 'sriyas-healthcare/careers/ids',
      aadhaarCardResourceType
    );
    const aadhaarCardUrl = uploadedId.url || '';
    const aadhaarCardFilename = aadhaarCardFile.originalname || uploadedId.filename || 'id-document';
    const aadhaarCardPublicId = uploadedId.publicId || '';

    // Upload Resume / CV (PDF/DOC/DOCX)
    const uploadedResume = await uploadBuffer(
      resumeFile.buffer,
      resumeFile.originalname || 'resume.pdf',
      CLOUDINARY_FOLDERS.resumes || 'sriyas-healthcare/resumes',
      'raw'
    );
    const resumeUrl = uploadedResume.url || '';
    const resumeFilename = resumeFile.originalname || uploadedResume.filename || 'resume.pdf';
    const resumePublicId = uploadedResume.publicId || '';

    const rawIp = req.ip || req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '';
    const ipHash = rawIp ? crypto.createHash('sha256').update(String(rawIp)).digest('hex').slice(0, 16) : '';
    const now = new Date();
    const applicationReference = await generateApplicationReference();
    const editToken = crypto.randomBytes(24).toString('hex');
    const editTokenHash = hashEditToken(editToken);

    const created = await CareerInquiry.create({
      job_id: resolvedJobId,
      job_title: resolvedJobTitle,
      application_reference: applicationReference,
      edit_token_hash: editTokenHash,
      is_edited: false,
      edited_at: null,
      edit_count: 0,
      full_name: cleanFullName,
      email: cleanEmail,
      phone: cleanPhone,
      country_city: cleanCountryCity,
      linkedin_or_portfolio_url: finalLinkedin,
      resume_url: resumeUrl,
      resume_filename: resumeFilename,
      resume_public_id: resumePublicId,
      candidate_photo_url: candidatePhotoUrl,
      candidate_photo_filename: candidatePhotoFilename,
      candidate_photo_public_id: candidatePhotoPublicId,
      aadhaar_number_encrypted: aadhaarEncrypted,
      aadhaar_last4: aadhaarLast4,
      aadhaar_masked: aadhaarMasked,
      aadhaar_card_url: aadhaarCardUrl,
      aadhaar_card_filename: aadhaarCardFilename,
      aadhaar_card_public_id: aadhaarCardPublicId,
      aadhaar_card_resource_type: aadhaarCardResourceType,
      kyc_consent: true,
      message: cleanMessage,
      status: 'New',
      email_notification_sent: false,
      last_notified_at: null,
      submitted_at: now,
      ipHash
    });

    // Non-blocking admin email notification / dashboard alert
    let notificationResult = null;
    try {
      notificationResult = await sendCareerAdminNotification(created);
      if (notificationResult?.sent) {
        await CareerInquiry.findByIdAndUpdate(created._id, {
          email_notification_sent: true,
          last_notified_at: new Date()
        });
      }
    } catch (mailErr) {
      console.warn('[Careers] Non-blocking notification error:', mailErr.message);
    }

    res.status(201).json({
      success: true,
      message: 'Thank you for applying to Sriyas Healthcare. Your application has been received and our team will review and get back to you shortly.',
      application_reference: applicationReference,
      edit_token: editToken,
      inquiry: serializeInquiry({
        ...(typeof created.toObject === 'function' ? created.toObject() : created),
        email_notification_sent: Boolean(notificationResult?.sent)
      })
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/careers/applications/:id (and /api/careers/inquiries/:id) — Edit submitted response in place
const updateCareerApplication = async (req, res, next) => {
  try {
    const existing = await CareerInquiry.findById(req.params.id).lean();
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Application record not found.' });
    }

    const body = req.body || {};
    const providedToken = String(body.edit_token || req.headers['x-edit-token'] || '').trim();
    if (!verifyEditToken(providedToken, existing.edit_token_hash)) {
      return res.status(403).json({
        success: false,
        message: 'Invalid or expired edit token. Please submit a new response if needed.'
      });
    }

    const rawJobId = String(body.job_id || '').trim();
    const cleanFullName = String(body.full_name || '').trim().slice(0, 120);
    const cleanEmail = String(body.email || '').trim().toLowerCase().slice(0, 160);
    const cleanPhone = String(body.phone || '').trim().slice(0, 50);
    const cleanCountryCity = String(body.country_city || '').trim().slice(0, 140);
    const cleanMessage = String(body.message || '').trim().slice(0, 4000);

    if (!cleanFullName || cleanFullName.length < 2) {
      return res.status(400).json({ success: false, message: 'Please enter your full name.' });
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return res.status(400).json({ success: false, message: 'Please enter a valid email address.' });
    }
    if (!cleanPhone || cleanPhone.replace(/[^0-9]/g, '').length < 6) {
      return res.status(400).json({ success: false, message: 'Please enter a valid phone or WhatsApp number with country code.' });
    }
    if (!cleanCountryCity || cleanCountryCity.length < 2) {
      return res.status(400).json({ success: false, message: 'Please enter your current city and country.' });
    }

    const linkedinResult = normalizeAndValidateProfileUrl(body.linkedin_or_portfolio_url);
    if (!linkedinResult.valid) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a valid LinkedIn or Portfolio URL.'
      });
    }

    if (!cleanMessage || cleanMessage.length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Please enter a brief introduction, cover note, or questions about the role (at least 10 characters).'
      });
    }

    const rawConsent = body.kyc_consent;
    const kycConsent =
      rawConsent === true ||
      rawConsent === 'true' ||
      rawConsent === '1' ||
      rawConsent === 'on';
    if (!kycConsent) {
      return res.status(400).json({
        success: false,
        message:
          'Please confirm your consent for Sriyas Healthcare Private Limited to process your photograph and identity details for recruitment verification.'
      });
    }

    // Validate Aadhaar number (if provided update it; otherwise require existing encrypted Aadhaar)
    const rawAadhaarInput = String(body.aadhaar_number || '').trim();
    let aadhaarEncrypted = existing.aadhaar_number_encrypted || '';
    let aadhaarLast4 = existing.aadhaar_last4 || '';
    let aadhaarMasked = existing.aadhaar_masked || '';
    if (rawAadhaarInput) {
      const aadhaarDigits = normalizeAadhaarDigits(rawAadhaarInput);
      if (!isValidAadhaarDigits(aadhaarDigits)) {
        return res.status(400).json({
          success: false,
          message: 'A valid 12-digit Aadhaar number (XXXX XXXX XXXX) is required.'
        });
      }
      aadhaarEncrypted = encryptAadhaar(aadhaarDigits);
      aadhaarLast4 = aadhaarDigits.slice(-4);
      aadhaarMasked = maskAadhaarDigits(aadhaarDigits);
    } else if (!aadhaarEncrypted) {
      return res.status(400).json({
        success: false,
        message: 'A valid 12-digit Aadhaar number (XXXX XXXX XXXX) is required.'
      });
    }

    // Resolve role selection
    let resolvedJobId = null;
    let resolvedJobTitle = String(body.job_title || '').trim().slice(0, 200) || 'General Career Inquiry';
    if (rawJobId && rawJobId !== 'general') {
      try {
        const job = await CareerJob.findById(rawJobId).lean();
        if (job) {
          resolvedJobId = job._id;
          resolvedJobTitle = job.title;
        }
      } catch (_) {}
    } else {
      resolvedJobId = null;
      if (!body.job_title || body.job_title === 'general') {
        resolvedJobTitle = 'General Career Inquiry';
      }
    }

    // Handle optional replacement files — preserve existing uploaded files if unchanged
    const photoFile = req.files?.candidate_photo?.[0] || null;
    const aadhaarCardFile = req.files?.aadhaar_card?.[0] || null;
    const resumeFile = req.files?.resume?.[0] || null;

    if (!photoFile && !existing.candidate_photo_url) {
      return res.status(400).json({ success: false, message: 'Candidate photograph is required.' });
    }
    if (!aadhaarCardFile && !existing.aadhaar_card_url) {
      return res.status(400).json({ success: false, message: 'Aadhaar / ID Card document is required.' });
    }
    if (!resumeFile && !existing.resume_url) {
      return res.status(400).json({ success: false, message: 'Resume / CV upload is required.' });
    }

    const oldPublicIdsToClean = [];

    let candidatePhotoUrl = existing.candidate_photo_url || '';
    let candidatePhotoFilename = existing.candidate_photo_filename || '';
    let candidatePhotoPublicId = existing.candidate_photo_public_id || '';
    if (photoFile && photoFile.buffer) {
      const uploadedPhoto = await uploadBuffer(
        photoFile.buffer,
        photoFile.originalname || 'candidate-photo.jpg',
        CLOUDINARY_FOLDERS.careerPhotos || 'sriyas-healthcare/careers/photos',
        'image'
      );
      if (candidatePhotoPublicId) {
        oldPublicIdsToClean.push({ publicId: candidatePhotoPublicId, resourceType: 'image' });
      }
      candidatePhotoUrl = uploadedPhoto.url || '';
      candidatePhotoFilename = photoFile.originalname || uploadedPhoto.filename || 'candidate-photo.jpg';
      candidatePhotoPublicId = uploadedPhoto.publicId || '';
    }

    let aadhaarCardUrl = existing.aadhaar_card_url || '';
    let aadhaarCardFilename = existing.aadhaar_card_filename || '';
    let aadhaarCardPublicId = existing.aadhaar_card_public_id || '';
    let aadhaarCardResourceType = existing.aadhaar_card_resource_type || '';
    if (aadhaarCardFile && aadhaarCardFile.buffer) {
      const lowerIdName = (aadhaarCardFile.originalname || '').toLowerCase();
      const isPdf = aadhaarCardFile.mimetype === 'application/pdf' || lowerIdName.endsWith('.pdf');
      const nextResourceType = isPdf ? 'raw' : 'image';
      const uploadedId = await uploadBuffer(
        aadhaarCardFile.buffer,
        aadhaarCardFile.originalname || (isPdf ? 'aadhaar-id.pdf' : 'aadhaar-id.jpg'),
        CLOUDINARY_FOLDERS.careerIds || 'sriyas-healthcare/careers/ids',
        nextResourceType
      );
      if (aadhaarCardPublicId) {
        oldPublicIdsToClean.push({
          publicId: aadhaarCardPublicId,
          resourceType: aadhaarCardResourceType || 'raw'
        });
      }
      aadhaarCardUrl = uploadedId.url || '';
      aadhaarCardFilename = aadhaarCardFile.originalname || uploadedId.filename || 'id-document';
      aadhaarCardPublicId = uploadedId.publicId || '';
      aadhaarCardResourceType = nextResourceType;
    }

    let resumeUrl = existing.resume_url || '';
    let resumeFilename = existing.resume_filename || '';
    let resumePublicId = existing.resume_public_id || '';
    if (resumeFile && resumeFile.buffer) {
      const uploadedResume = await uploadBuffer(
        resumeFile.buffer,
        resumeFile.originalname || 'resume.pdf',
        CLOUDINARY_FOLDERS.resumes || 'sriyas-healthcare/resumes',
        'raw'
      );
      if (resumePublicId) {
        oldPublicIdsToClean.push({ publicId: resumePublicId, resourceType: 'raw' });
      }
      resumeUrl = uploadedResume.url || '';
      resumeFilename = resumeFile.originalname || uploadedResume.filename || 'resume.pdf';
      resumePublicId = uploadedResume.publicId || '';
    }

    const updated = await CareerInquiry.findByIdAndUpdate(
      existing._id,
      {
        job_id: resolvedJobId,
        job_title: resolvedJobTitle,
        full_name: cleanFullName,
        email: cleanEmail,
        phone: cleanPhone,
        country_city: cleanCountryCity,
        linkedin_or_portfolio_url: linkedinResult.url,
        candidate_photo_url: candidatePhotoUrl,
        candidate_photo_filename: candidatePhotoFilename,
        candidate_photo_public_id: candidatePhotoPublicId,
        aadhaar_number_encrypted: aadhaarEncrypted,
        aadhaar_last4: aadhaarLast4,
        aadhaar_masked: aadhaarMasked,
        aadhaar_card_url: aadhaarCardUrl,
        aadhaar_card_filename: aadhaarCardFilename,
        aadhaar_card_public_id: aadhaarCardPublicId,
        aadhaar_card_resource_type: aadhaarCardResourceType,
        resume_url: resumeUrl,
        resume_filename: resumeFilename,
        resume_public_id: resumePublicId,
        kyc_consent: true,
        message: cleanMessage,
        is_edited: true,
        edited_at: new Date(),
        edit_count: Number(existing.edit_count || 0) + 1
      },
      { new: true }
    );

    // Clean up replaced assets non-blockingly
    for (const oldAsset of oldPublicIdsToClean) {
      await deleteAsset(oldAsset.publicId, oldAsset.resourceType, false).catch(() => {});
    }

    res.status(200).json({
      success: true,
      message: 'Your career application response has been updated successfully.',
      application_reference: updated.application_reference || existing.application_reference || '',
      inquiry: serializeInquiry(updated)
    });
  } catch (error) {
    next(error);
  }
};

// ═══════════════════════════════════════════════════════════
// ADMIN ENDPOINTS (Protected by protectAdmin)
// ═══════════════════════════════════════════════════════════

// GET /api/admin/careers/jobs
const getAdminJobs = async (req, res, next) => {
  try {
    const [jobs, inquiries] = await Promise.all([
      CareerJob.find({}).sort({ created_at: -1 }).lean(),
      CareerInquiry.find({}).lean()
    ]);

    const countByJobId = {};
    for (const inq of inquiries) {
      if (inq.job_id) {
        const key = String(inq.job_id._id || inq.job_id);
        countByJobId[key] = (countByJobId[key] || 0) + 1;
      }
    }

    const serialized = jobs.map((j) => serializeJob(j, countByJobId[String(j._id)] || 0));

    res.status(200).json({
      success: true,
      jobs: serialized,
      stats: {
        totalJobs: serialized.length,
        activeJobs: serialized.filter((j) => j.is_active).length,
        inactiveJobs: serialized.filter((j) => !j.is_active).length,
        totalInquiries: inquiries.length,
        newInquiries: inquiries.filter((i) => (i.status || 'New') === 'New').length
      }
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/admin/careers/jobs
const createAdminJob = async (req, res, next) => {
  try {
    const body = req.body || {};
    const title = String(body.title || '').trim().slice(0, 180);
    const department = String(body.department || 'Sales & Clinical Support').trim().slice(0, 120);
    const location = String(body.location || 'Chennai, India').trim().slice(0, 140);
    const employment_type = VALID_EMPLOYMENT_TYPES.includes(body.employment_type)
      ? body.employment_type
      : 'Full-Time';
    const experience_required = String(body.experience_required || '').trim().slice(0, 100);
    const summary = String(body.summary || '').trim().slice(0, 1000);
    const responsibilities = parseBulletList(body.responsibilities);
    const qualifications = parseBulletList(body.qualifications);
    const is_active = body.is_active !== false && body.is_active !== 'false';

    if (!title) {
      return res.status(400).json({ success: false, message: 'Job title is required.' });
    }
    if (!summary) {
      return res.status(400).json({ success: false, message: 'Short summary is required.' });
    }

    const job = await CareerJob.create({
      title,
      department,
      location,
      employment_type,
      experience_required,
      summary,
      responsibilities,
      qualifications,
      is_active,
      created_at: new Date()
    });

    res.status(201).json({
      success: true,
      message: 'Job opening created successfully.',
      job: serializeJob(job, 0)
    });
  } catch (error) {
    next(error);
  }
};

// PUT /api/admin/careers/jobs/:id
const updateAdminJob = async (req, res, next) => {
  try {
    const body = req.body || {};
    const existing = await CareerJob.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Job opening not found.' });
    }

    const title = body.title !== undefined ? String(body.title).trim().slice(0, 180) : existing.title;
    const summary = body.summary !== undefined ? String(body.summary).trim().slice(0, 1000) : existing.summary;

    if (!title) {
      return res.status(400).json({ success: false, message: 'Job title cannot be empty.' });
    }
    if (!summary) {
      return res.status(400).json({ success: false, message: 'Short summary cannot be empty.' });
    }

    const updatePayload = {
      title,
      department: body.department !== undefined ? String(body.department).trim().slice(0, 120) : existing.department,
      location: body.location !== undefined ? String(body.location).trim().slice(0, 140) : existing.location,
      employment_type: VALID_EMPLOYMENT_TYPES.includes(body.employment_type)
        ? body.employment_type
        : existing.employment_type,
      experience_required:
        body.experience_required !== undefined
          ? String(body.experience_required).trim().slice(0, 100)
          : existing.experience_required,
      summary,
      responsibilities:
        body.responsibilities !== undefined ? parseBulletList(body.responsibilities) : existing.responsibilities,
      qualifications:
        body.qualifications !== undefined ? parseBulletList(body.qualifications) : existing.qualifications,
      is_active:
        body.is_active !== undefined ? body.is_active !== false && body.is_active !== 'false' : existing.is_active
    };

    const updated = await CareerJob.findByIdAndUpdate(req.params.id, updatePayload, { new: true });

    res.status(200).json({
      success: true,
      message: 'Job opening updated successfully.',
      job: serializeJob(updated)
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/admin/careers/jobs/:id/toggle
const toggleAdminJobStatus = async (req, res, next) => {
  try {
    const existing = await CareerJob.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Job opening not found.' });
    }

    const nextActive =
      req.body && typeof req.body.is_active === 'boolean' ? req.body.is_active : !existing.is_active;

    const updated = await CareerJob.findByIdAndUpdate(
      req.params.id,
      { is_active: nextActive },
      { new: true }
    );

    res.status(200).json({
      success: true,
      message: nextActive ? 'Job opening published and now visible on /careers.' : 'Job opening unpublished (hidden from public site).',
      job: serializeJob(updated)
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/admin/careers/jobs/:id
const deleteAdminJob = async (req, res, next) => {
  try {
    const existing = await CareerJob.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Job opening not found.' });
    }
    await CareerJob.findByIdAndDelete(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Job opening deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/admin/careers/inquiries
const getAdminInquiries = async (req, res, next) => {
  try {
    const { status = 'all', job_id = 'all', search = '' } = req.query || {};
    const allInquiries = await CareerInquiry.find({}).sort({ submitted_at: -1 }).lean();

    const counts = {
      all: allInquiries.length,
      New: 0,
      Reviewed: 0,
      Contacted: 0,
      Shortlisted: 0,
      Archived: 0
    };
    for (const item of allInquiries) {
      const st = item.status || 'New';
      if (counts[st] !== undefined) counts[st] += 1;
    }

    let filtered = allInquiries;
    if (status && status !== 'all') {
      filtered = filtered.filter((item) => (item.status || 'New') === status);
    }
    if (job_id && job_id !== 'all') {
      if (job_id === 'general') {
        filtered = filtered.filter((item) => !item.job_id);
      } else {
        filtered = filtered.filter((item) => String(item.job_id?._id || item.job_id || '') === String(job_id));
      }
    }
    if (search && String(search).trim()) {
      const q = String(search).trim().toLowerCase();
      filtered = filtered.filter((item) =>
        [
          item.application_reference,
          item.full_name,
          item.email,
          item.phone,
          item.country_city,
          item.job_title,
          item.aadhaar_masked,
          item.message
        ]
          .filter(Boolean)
          .some((val) => String(val).toLowerCase().includes(q))
      );
    }

    const adminEmail = await resolveAdminNotificationEmail();

    res.status(200).json({
      success: true,
      inquiries: filtered.map(serializeInquiry),
      total: filtered.length,
      counts,
      adminEmail
    });
  } catch (error) {
    next(error);
  }
};

// PATCH /api/admin/careers/inquiries/:id/status
const updateAdminInquiryStatus = async (req, res, next) => {
  try {
    const nextStatus = String(req.body?.status || '').trim();
    if (!VALID_INQUIRY_STATUSES.includes(nextStatus)) {
      return res.status(400).json({
        success: false,
        message: `Invalid status. Allowed values: ${VALID_INQUIRY_STATUSES.join(', ')}`
      });
    }

    const updated = await CareerInquiry.findByIdAndUpdate(
      req.params.id,
      { status: nextStatus },
      { new: true }
    );

    if (!updated) {
      return res.status(404).json({ success: false, message: 'Candidate inquiry not found.' });
    }

    res.status(200).json({
      success: true,
      message: `Candidate status updated to "${nextStatus}".`,
      inquiry: serializeInquiry(updated)
    });
  } catch (error) {
    next(error);
  }
};

// POST /api/admin/careers/inquiries/:id/notify — Forward / trigger admin email notification
const notifyAdminForInquiry = async (req, res, next) => {
  try {
    const inquiry = await CareerInquiry.findById(req.params.id).lean();
    if (!inquiry) {
      return res.status(404).json({ success: false, message: 'Candidate inquiry not found.' });
    }

    const result = await sendCareerAdminNotification(inquiry);
    const updated = await CareerInquiry.findByIdAndUpdate(
      req.params.id,
      {
        email_notification_sent: result.sent || Boolean(inquiry.email_notification_sent),
        last_notified_at: new Date()
      },
      { new: true }
    );

    const payload = buildCareerEmailPayload(inquiry, result.adminEmail);

    res.status(200).json({
      success: true,
      sent: result.sent,
      provider: result.provider,
      adminEmail: result.adminEmail,
      mailtoUrl: payload.mailtoUrl,
      message: result.message,
      inquiry: serializeInquiry(updated)
    });
  } catch (error) {
    next(error);
  }
};

// GET /api/admin/careers/inquiries/:id/reveal-aadhaar — Controlled reveal for authenticated admins
const revealAdminInquiryAadhaar = async (req, res, next) => {
  try {
    const inquiry = await CareerInquiry.findById(req.params.id).lean();
    if (!inquiry) {
      return res.status(404).json({ success: false, message: 'Candidate inquiry not found.' });
    }
    if (!inquiry.aadhaar_number_encrypted) {
      return res.status(404).json({ success: false, message: 'No Aadhaar number was provided for this application.' });
    }

    const digits = decryptAadhaar(inquiry.aadhaar_number_encrypted);
    if (!digits) {
      return res.status(500).json({ success: false, message: 'Unable to decrypt Aadhaar number.' });
    }

    res.set('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.status(200).json({
      success: true,
      aadhaar_formatted: formatAadhaarDisplay(digits),
      aadhaar_masked: inquiry.aadhaar_masked || maskAadhaarDigits(digits)
    });
  } catch (error) {
    next(error);
  }
};

// DELETE /api/admin/careers/inquiries/:id
const deleteAdminInquiry = async (req, res, next) => {
  try {
    const existing = await CareerInquiry.findById(req.params.id).lean();
    if (!existing) {
      return res.status(404).json({ success: false, message: 'Candidate inquiry not found.' });
    }

    if (existing.resume_public_id) {
      await deleteAsset(existing.resume_public_id, 'raw', false).catch(() => {});
    }
    if (existing.candidate_photo_public_id) {
      await deleteAsset(existing.candidate_photo_public_id, 'image', false).catch(() => {});
    }
    if (existing.aadhaar_card_public_id) {
      await deleteAsset(
        existing.aadhaar_card_public_id,
        existing.aadhaar_card_resource_type || 'raw',
        false
      ).catch(() => {});
    }

    await CareerInquiry.findByIdAndDelete(req.params.id);
    res.status(200).json({
      success: true,
      message: 'Candidate inquiry deleted.'
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getPublicJobs,
  getPublicJobById,
  submitCareerInquiry,
  updateCareerApplication,
  getAdminJobs,
  createAdminJob,
  updateAdminJob,
  toggleAdminJobStatus,
  deleteAdminJob,
  getAdminInquiries,
  updateAdminInquiryStatus,
  notifyAdminForInquiry,
  revealAdminInquiryAadhaar,
  deleteAdminInquiry
};
