const multer = require('multer');

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const ALLOWED_BRAND_LOGO_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/svg+xml'];
const ALLOWED_PDF_TYPES = ['application/pdf'];
const ALLOWED_RESUME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
];
const ALLOWED_RESUME_EXTS = ['.pdf', '.doc', '.docx'];
const ALLOWED_PHOTO_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
const ALLOWED_PHOTO_EXTS = ['.jpg', '.jpeg', '.png', '.webp'];
const ALLOWED_ID_CARD_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'];
const ALLOWED_ID_CARD_EXTS = ['.jpg', '.jpeg', '.png', '.pdf'];

function isSafeSvg(buffer) {
  if (!buffer) return false;
  const content = buffer.toString('utf8');
  if (!content.includes('<svg') && !content.includes('<SVG')) return false;

  // Disallow scripts, event handlers, and remote code embedding
  const dangerousPatterns = [
    /<script/i,
    /javascript:/i,
    /onload\s*=/i,
    /onerror\s*=/i,
    /onclick\s*=/i,
    /onmouseover\s*=/i,
    /onfocus\s*=/i,
    /<foreignObject/i,
    /<iframe/i,
    /<embed/i,
    /<object/i
  ];

  return !dangerousPatterns.some(pattern => pattern.test(content));
}

const storage = multer.memoryStorage();

const fileFilter = (req, file, cb) => {
  if (file.fieldname === 'brochure') {
    if (ALLOWED_PDF_TYPES.includes(file.mimetype)) {
      return cb(null, true);
    }
    const err = new Error('Only PDF files (.pdf) are allowed for product brochures.');
    err.statusCode = 400;
    return cb(err, false);
  }

  if (ALLOWED_IMAGE_TYPES.includes(file.mimetype)) {
    return cb(null, true);
  }

  const err = new Error('Only PNG, JPG, JPEG, and WEBP image files are allowed.');
  err.statusCode = 400;
  return cb(err, false);
};

const brandLogoFileFilter = (req, file, cb) => {
  const isSvg = file.mimetype === 'image/svg+xml' || file.originalname.toLowerCase().endsWith('.svg');
  if (ALLOWED_BRAND_LOGO_TYPES.includes(file.mimetype) || isSvg) {
    return cb(null, true);
  }

  const err = new Error('Only PNG, JPG, JPEG, WEBP, and safe SVG logo files are allowed.');
  err.statusCode = 400;
  return cb(err, false);
};

const upload = multer({
  storage,
  limits: {
    fileSize: 15 * 1024 * 1024, // 15 MB max per file (supports multi-page PDF brochures)
    files: 12
  },
  fileFilter
});

const brandLogoUpload = multer({
  storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max per brand logo image
    files: 1
  },
  fileFilter: brandLogoFileFilter
});

const uploadProductFiles = upload.fields([
  { name: 'images', maxCount: 10 },
  { name: 'brochure', maxCount: 1 }
]);

const uploadCategoryFiles = upload.fields([
  { name: 'heroImage', maxCount: 1 },
  { name: 'logo', maxCount: 1 },
  { name: 'logoImage', maxCount: 1 }
]);

const uploadCategoryHero = (req, res, next) => {
  uploadCategoryFiles(req, res, (err) => {
    if (err) {
      // Fallback to single heroImage in case of unexpected field shape
      return upload.single('heroImage')(req, res, next);
    }
    next();
  });
};
const uploadBrandLogo = brandLogoUpload.single('logo');

const careerResumeFileFilter = (req, file, cb) => {
  const lower = (file.originalname || '').toLowerCase();
  const hasValidExt = ALLOWED_RESUME_EXTS.some((ext) => lower.endsWith(ext));
  if (ALLOWED_RESUME_TYPES.includes(file.mimetype) || hasValidExt) {
    return cb(null, true);
  }
  const err = new Error('Only PDF, DOC, and DOCX files are allowed for resumes / CVs.');
  err.statusCode = 400;
  return cb(err, false);
};

const careerResumeUpload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB max per resume
    files: 1
  },
  fileFilter: careerResumeFileFilter
});

const uploadCareerResume = careerResumeUpload.single('resume');

const careerApplicationFileFilter = (req, file, cb) => {
  const lower = (file.originalname || '').toLowerCase();

  if (file.fieldname === 'candidate_photo') {
    const validExt = ALLOWED_PHOTO_EXTS.some((ext) => lower.endsWith(ext));
    if (ALLOWED_PHOTO_TYPES.includes(file.mimetype) || validExt) {
      return cb(null, true);
    }
    const err = new Error('Only JPG, JPEG, PNG, and WEBP image files are allowed for Candidate Photograph.');
    err.statusCode = 400;
    return cb(err, false);
  }

  if (file.fieldname === 'aadhaar_card') {
    const validExt = ALLOWED_ID_CARD_EXTS.some((ext) => lower.endsWith(ext));
    if (ALLOWED_ID_CARD_TYPES.includes(file.mimetype) || validExt) {
      return cb(null, true);
    }
    const err = new Error('Only JPG, JPEG, PNG, and PDF files are allowed for Aadhaar / ID Card.');
    err.statusCode = 400;
    return cb(err, false);
  }

  if (file.fieldname === 'resume') {
    const validExt = ALLOWED_RESUME_EXTS.some((ext) => lower.endsWith(ext));
    if (ALLOWED_RESUME_TYPES.includes(file.mimetype) || validExt) {
      return cb(null, true);
    }
    const err = new Error('Only PDF, DOC, and DOCX files are allowed for resumes / CVs.');
    err.statusCode = 400;
    return cb(err, false);
  }

  const err = new Error(`Unexpected file field: ${file.fieldname}`);
  err.statusCode = 400;
  return cb(err, false);
};

const careerApplicationUpload = multer({
  storage,
  limits: {
    fileSize: 10 * 1024 * 1024, // 10 MB upper bound (per-field 5 MB checks enforced below)
    files: 3
  },
  fileFilter: careerApplicationFileFilter
}).fields([
  { name: 'resume', maxCount: 1 },
  { name: 'candidate_photo', maxCount: 1 },
  { name: 'aadhaar_card', maxCount: 1 }
]);

const MAX_KYC_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

const uploadCareerApplicationFiles = (req, res, next) => {
  careerApplicationUpload(req, res, (err) => {
    if (err) {
      let message = err.message || 'File upload failed.';
      if (err.name === 'MulterError') {
        if (err.code === 'LIMIT_FILE_SIZE') {
          message = 'Uploaded file exceeds the maximum allowed size.';
        } else if (err.code === 'LIMIT_UNEXPECTED_FILE') {
          message = `Unexpected file upload field: ${err.field || 'unknown'}. Allowed fields: candidate_photo, aadhaar_card, resume.`;
        }
      }
      return res.status(err.statusCode || 400).json({
        success: false,
        error: message,
        message
      });
    }

    const photoFile = req.files?.candidate_photo?.[0];
    if (photoFile && photoFile.size > MAX_KYC_FILE_BYTES) {
      const message = 'Candidate photograph exceeds the 5 MB size limit.';
      return res.status(400).json({ success: false, error: message, message });
    }

    const idCardFile = req.files?.aadhaar_card?.[0];
    if (idCardFile && idCardFile.size > MAX_KYC_FILE_BYTES) {
      const message = 'Aadhaar / ID Card document exceeds the 5 MB size limit.';
      return res.status(400).json({ success: false, error: message, message });
    }

    return next();
  });
};

module.exports = {
  upload,
  uploadProductFiles,
  uploadCategoryHero,
  uploadBrandLogo,
  uploadCareerResume,
  uploadCareerApplicationFiles,
  isSafeSvg
};

