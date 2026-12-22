import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { careerService } from '../../services/careerService';
import { useContactInfo } from '../../context/ContactContext';
import { trackAnalyticsEvent, resolveAssetUrl } from '../../utils/session';
import SeoHead from '../../components/common/SeoHead';
import { SRIYAS_EMBLEM_URL } from '../../utils/cloudinaryAssets';
import '../../styles/careers.css';

const COUNTRY_CODES = [
  { code: '+91', label: '🇮🇳 +91 (India)' },
  { code: '+1', label: '🇺🇸 +1 (US / CA)' },
  { code: '+44', label: '🇬🇧 +44 (UK)' },
  { code: '+971', label: '🇦🇪 +971 (UAE)' },
  { code: '+65', label: '🇸🇬 +65 (Singapore)' },
  { code: '+61', label: '🇦🇺 +61 (Australia)' },
  { code: '+49', label: '🇩🇪 +49 (Germany)' },
  { code: '+33', label: '🇫🇷 +33 (France)' },
  { code: '+966', label: '🇸🇦 +966 (Saudi)' },
  { code: '+60', label: '🇲🇾 +60 (Malaysia)' },
  { code: '+81', label: '🇯🇵 +81 (Japan)' },
  { code: '+27', label: '🇿🇦 +27 (S. Africa)' },
  { code: 'other', label: '🌐 Other Code' }
];

function formatPostedDate(dt) {
  if (!dt) return '';
  try {
    return new Date(dt).toLocaleDateString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  } catch (_) {
    return '';
  }
}

function formatAadhaarInput(raw) {
  const digits = String(raw || '').replace(/\D/g, '').slice(0, 12);
  if (digits.length <= 4) return digits;
  if (digits.length <= 8) return `${digits.slice(0, 4)} ${digits.slice(4)}`;
  return `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8)}`;
}

const MAX_KYC_BYTES = 5 * 1024 * 1024; // 5 MB

function isValidProfileUrl(raw) {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return false;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    return ['http:', 'https:'].includes(parsed.protocol) && Boolean(parsed.hostname) && parsed.hostname.includes('.');
  } catch (_) {
    return false;
  }
}

export default function Careers() {
  const { primaryEmail, primaryPhone } = useContactInfo();

  const [jobs, setJobs] = useState([]);
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [jobsError, setJobsError] = useState('');

  // Filters
  const [selectedDept, setSelectedDept] = useState('all');
  const [selectedLocation, setSelectedLocation] = useState('all');

  // Job details modal
  const [detailJob, setDetailJob] = useState(null);

  // Application / Inquiry form state
  const [selectedRoleId, setSelectedRoleId] = useState('general');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [countryCode, setCountryCode] = useState('+91');
  const [customCode, setCustomCode] = useState('+');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [countryCity, setCountryCity] = useState('');
  const [linkedinUrl, setLinkedinUrl] = useState('');
  const [candidatePhotoFile, setCandidatePhotoFile] = useState(null);
  const [candidatePhotoPreviewUrl, setCandidatePhotoPreviewUrl] = useState('');
  const [aadhaarNumber, setAadhaarNumber] = useState('');
  const [aadhaarCardFile, setAadhaarCardFile] = useState(null);
  const [kycConsent, setKycConsent] = useState(false);
  const [resumeFile, setResumeFile] = useState(null);
  const [message, setMessage] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submitError, setSubmitError] = useState('');

  // Post-submission confirmation & Google Forms-style "Edit your response" state
  const [submittedReceipt, setSubmittedReceipt] = useState(null);
  const [isEditingResponse, setIsEditingResponse] = useState(false);
  const [existingFiles, setExistingFiles] = useState({
    photo: null,
    aadhaarCard: null,
    resume: null
  });

  const formSectionRef = useRef(null);
  const fullNameInputRef = useRef(null);
  const emailInputRef = useRef(null);
  const phoneInputRef = useRef(null);
  const locationInputRef = useRef(null);
  const linkedinInputRef = useRef(null);
  const photoInputRef = useRef(null);
  const aadhaarInputRef = useRef(null);
  const aadhaarCardInputRef = useRef(null);
  const kycConsentInputRef = useRef(null);
  const messageInputRef = useRef(null);
  const resumeInputRef = useRef(null);

  useEffect(() => {
    document.title = 'Careers at Sriyas Healthcare | Join Our Medical & Surgical Team';
    trackAnalyticsEvent('page_view', { pagePath: '/careers', pageTitle: 'Careers at Sriyas Healthcare' });
  }, []);

  // Revoke object URL whenever candidate photo preview changes or component unmounts
  useEffect(() => {
    return () => {
      if (candidatePhotoPreviewUrl) {
        URL.revokeObjectURL(candidatePhotoPreviewUrl);
      }
    };
  }, [candidatePhotoPreviewUrl]);

  useEffect(() => {
    let mounted = true;
    async function loadActiveJobs() {
      try {
        setLoadingJobs(true);
        setJobsError('');
        const res = await careerService.getPublicJobs();
        if (mounted) {
          setJobs(Array.isArray(res?.jobs) ? res.jobs : []);
        }
      } catch (err) {
        if (mounted) {
          setJobs([]);
          setJobsError('');
        }
      } finally {
        if (mounted) setLoadingJobs(false);
      }
    }
    loadActiveJobs();
    return () => {
      mounted = false;
    };
  }, []);

  // Escape key & scroll lock for job details modal
  useEffect(() => {
    if (!detailJob) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setDetailJob(null);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow || '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [detailJob]);

  const departments = useMemo(
    () => Array.from(new Set(jobs.map((j) => j.department).filter(Boolean))).sort(),
    [jobs]
  );

  const locations = useMemo(
    () => Array.from(new Set(jobs.map((j) => j.location).filter(Boolean))).sort(),
    [jobs]
  );

  const filteredJobs = useMemo(() => {
    return jobs.filter((job) => {
      if (selectedDept !== 'all' && job.department !== selectedDept) return false;
      if (selectedLocation !== 'all' && job.location !== selectedLocation) return false;
      return true;
    });
  }, [jobs, selectedDept, selectedLocation]);

  const handleApplyForJob = (job) => {
    setDetailJob(null);
    setSubmittedReceipt(null);
    setIsEditingResponse(false);
    setExistingFiles({ photo: null, aadhaarCard: null, resume: null });
    setSelectedRoleId(job ? String(job.id || job._id) : 'general');
    setSubmitSuccess('');
    setSubmitError('');
    setTimeout(() => {
      if (formSectionRef.current) {
        formSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
      setTimeout(() => {
        fullNameInputRef.current?.focus({ preventScroll: true });
      }, 400);
    }, 60);
  };

  const resetFormFields = () => {
    setFullName('');
    setEmail('');
    setCountryCode('+91');
    setCustomCode('+');
    setPhoneNumber('');
    setCountryCity('');
    setLinkedinUrl('');
    setCandidatePhotoFile(null);
    setCandidatePhotoPreviewUrl('');
    setAadhaarNumber('');
    setAadhaarCardFile(null);
    setKycConsent(false);
    setMessage('');
    setResumeFile(null);
    setExistingFiles({ photo: null, aadhaarCard: null, resume: null });
    if (photoInputRef.current) photoInputRef.current.value = '';
    if (aadhaarCardInputRef.current) aadhaarCardInputRef.current.value = '';
    if (resumeInputRef.current) resumeInputRef.current.value = '';
    setFieldErrors({});
  };

  const handleStartEditResponse = () => {
    if (!submittedReceipt) return;
    const snap = submittedReceipt.snapshot;
    const inq = submittedReceipt.inquiry || {};

    setSelectedRoleId(snap.selectedRoleId || (inq.job_id ? String(inq.job_id) : 'general'));
    setFullName(snap.fullName ?? inq.full_name ?? '');
    setEmail(snap.email ?? inq.email ?? '');
    setCountryCode(snap.countryCode || '+91');
    setCustomCode(snap.customCode || '+');
    setPhoneNumber(snap.phoneNumber || '');
    setCountryCity(snap.countryCity ?? inq.country_city ?? '');
    setLinkedinUrl(snap.linkedinUrl ?? inq.linkedin_or_portfolio_url ?? '');
    setAadhaarNumber(snap.aadhaarNumber || '');
    setMessage(snap.message ?? inq.message ?? '');
    setKycConsent(true);

    // Preserve previously uploaded files unless user explicitly picks replacements
    setCandidatePhotoFile(null);
    setCandidatePhotoPreviewUrl('');
    setAadhaarCardFile(null);
    setResumeFile(null);
    if (photoInputRef.current) photoInputRef.current.value = '';
    if (aadhaarCardInputRef.current) aadhaarCardInputRef.current.value = '';
    if (resumeInputRef.current) resumeInputRef.current.value = '';

    setExistingFiles({
      photo: inq.candidate_photo_url
        ? { url: inq.candidate_photo_url, filename: inq.candidate_photo_filename || 'Uploaded Photograph' }
        : null,
      aadhaarCard: inq.aadhaar_card_url
        ? { url: inq.aadhaar_card_url, filename: inq.aadhaar_card_filename || 'Uploaded ID Card' }
        : null,
      resume: inq.resume_url
        ? { url: inq.resume_url, filename: inq.resume_filename || 'Uploaded Resume' }
        : null
    });

    setFieldErrors({});
    setSubmitError('');
    setSubmitSuccess('');
    setIsEditingResponse(true);

    setTimeout(() => {
      formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 50);
  };

  const handleCancelEditResponse = () => {
    setIsEditingResponse(false);
    setSubmitError('');
    setFieldErrors({});
  };

  const handleSubmitAnotherResponse = () => {
    setSubmittedReceipt(null);
    setIsEditingResponse(false);
    setSubmitSuccess('');
    setSubmitError('');
    resetFormFields();
    setTimeout(() => {
      formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      fullNameInputRef.current?.focus({ preventScroll: true });
    }, 50);
  };

  const validateSingleField = (name, value) => {
    const val = String(value || '').trim();
    if (name === 'full_name') {
      return val.length >= 2 ? '' : 'Please enter your full name.';
    }
    if (name === 'email') {
      return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) ? '' : 'Please enter a valid email address.';
    }
    if (name === 'phone') {
      const digits = val.replace(/[^0-9]/g, '');
      return digits.length >= 6 ? '' : 'Please enter a valid phone or WhatsApp number.';
    }
    if (name === 'country_city') {
      return val.length >= 2 ? '' : 'Please enter your current city and country.';
    }
    if (name === 'linkedin_or_portfolio_url') {
      return isValidProfileUrl(val)
        ? ''
        : 'Please enter a valid LinkedIn or Portfolio URL (e.g., https://www.linkedin.com/in/your-profile).';
    }
    if (name === 'aadhaar_number') {
      const digits = val.replace(/\D/g, '');
      return digits.length === 12
        ? ''
        : 'Please enter a valid 12-digit Aadhaar number (XXXX XXXX XXXX).';
    }
    if (name === 'message') {
      return val.length >= 10 ? '' : 'Please share a brief introduction or cover note (at least 10 characters).';
    }
    return '';
  };

  const handleFieldBlur = (name, value) => {
    const err = validateSingleField(name, value);
    setFieldErrors((prev) => ({ ...prev, [name]: err }));
  };

  const clearFieldError = (name) => {
    setFieldErrors((prev) => (prev[name] ? { ...prev, [name]: '' } : prev));
  };

  const handleCandidatePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const lower = file.name.toLowerCase();
    const validExt =
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.png') ||
      lower.endsWith('.webp');
    const validMime = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type);
    if (!validExt && !validMime) {
      setFieldErrors((prev) => ({
        ...prev,
        candidate_photo: 'Please upload a JPG, JPEG, PNG, or WEBP photograph.'
      }));
      e.target.value = '';
      return;
    }
    if (file.size > MAX_KYC_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        candidate_photo: 'Photograph exceeds the 5 MB size limit.'
      }));
      e.target.value = '';
      return;
    }

    const previewUrl = URL.createObjectURL(file);
    setCandidatePhotoFile(file);
    setCandidatePhotoPreviewUrl(previewUrl);
    clearFieldError('candidate_photo');
  };

  const handleClearCandidatePhoto = () => {
    setCandidatePhotoFile(null);
    setCandidatePhotoPreviewUrl('');
    if (photoInputRef.current) photoInputRef.current.value = '';
    clearFieldError('candidate_photo');
  };

  const handleAadhaarCardChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const lower = file.name.toLowerCase();
    const validExt =
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.png') ||
      lower.endsWith('.pdf');
    const validMime = ['image/jpeg', 'image/jpg', 'image/png', 'application/pdf'].includes(file.type);
    if (!validExt && !validMime) {
      setFieldErrors((prev) => ({
        ...prev,
        aadhaar_card: 'Please upload a JPG, JPEG, PNG, or PDF ID document.'
      }));
      e.target.value = '';
      return;
    }
    if (file.size > MAX_KYC_BYTES) {
      setFieldErrors((prev) => ({
        ...prev,
        aadhaar_card: 'ID document exceeds the 5 MB size limit.'
      }));
      e.target.value = '';
      return;
    }

    setAadhaarCardFile(file);
    clearFieldError('aadhaar_card');
  };

  const handleClearAadhaarCard = () => {
    setAadhaarCardFile(null);
    if (aadhaarCardInputRef.current) aadhaarCardInputRef.current.value = '';
    clearFieldError('aadhaar_card');
  };

  const handleResumeChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const lower = file.name.toLowerCase();
    const validExt = lower.endsWith('.pdf') || lower.endsWith('.doc') || lower.endsWith('.docx');
    if (!validExt) {
      setFieldErrors((prev) => ({
        ...prev,
        resume: 'Please upload a PDF, DOC, or DOCX resume file.'
      }));
      e.target.value = '';
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setFieldErrors((prev) => ({
        ...prev,
        resume: 'Resume file exceeds the 10 MB size limit.'
      }));
      e.target.value = '';
      return;
    }

    setResumeFile(file);
    clearFieldError('resume');
  };

  const handleClearResume = () => {
    setResumeFile(null);
    if (resumeInputRef.current) resumeInputRef.current.value = '';
    clearFieldError('resume');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitSuccess('');
    setSubmitError('');

    const isEditing = Boolean(isEditingResponse && submittedReceipt?.id);
    const hasPhoto = Boolean(candidatePhotoFile || (isEditing && existingFiles.photo?.url));
    const hasAadhaarCard = Boolean(aadhaarCardFile || (isEditing && existingFiles.aadhaarCard?.url));
    const hasResume = Boolean(resumeFile || (isEditing && existingFiles.resume?.url));

    const errors = {
      full_name: validateSingleField('full_name', fullName),
      email: validateSingleField('email', email),
      phone: validateSingleField('phone', phoneNumber),
      country_city: validateSingleField('country_city', countryCity),
      linkedin_or_portfolio_url: validateSingleField('linkedin_or_portfolio_url', linkedinUrl),
      candidate_photo: hasPhoto
        ? ''
        : 'Candidate photograph is required (JPG, JPEG, PNG, or WEBP, max 5 MB).',
      aadhaar_number: validateSingleField('aadhaar_number', aadhaarNumber),
      aadhaar_card: hasAadhaarCard
        ? ''
        : 'Aadhaar / ID Card document upload is required (JPG, JPEG, PNG, or PDF, max 5 MB).',
      resume: hasResume
        ? ''
        : 'Resume / CV upload is required (PDF, DOC, or DOCX, max 10 MB).',
      message: validateSingleField('message', message),
      kyc_consent: kycConsent
        ? ''
        : 'Please check the consent box to proceed with your application.'
    };

    const firstInvalidKey = Object.keys(errors).find((k) => Boolean(errors[k]));
    if (firstInvalidKey) {
      setFieldErrors(errors);
      const refMap = {
        full_name: fullNameInputRef,
        email: emailInputRef,
        phone: phoneInputRef,
        country_city: locationInputRef,
        linkedin_or_portfolio_url: linkedinInputRef,
        candidate_photo: photoInputRef,
        aadhaar_number: aadhaarInputRef,
        aadhaar_card: aadhaarCardInputRef,
        resume: resumeInputRef,
        message: messageInputRef,
        kyc_consent: kycConsentInputRef
      };
      refMap[firstInvalidKey]?.current?.focus();
      return;
    }

    const activeDial =
      countryCode === 'other'
        ? (customCode.trim().startsWith('+') ? customCode.trim() : `+${customCode.trim()}`)
        : countryCode;
    const combinedPhone = `${activeDial} ${phoneNumber.trim()}`.trim();

    const matchedJob = jobs.find((j) => String(j.id || j._id) === String(selectedRoleId));
    const resolvedTitle = matchedJob ? matchedJob.title : 'General Career Inquiry';

    const fd = new FormData();
    fd.append('job_id', matchedJob ? String(matchedJob.id || matchedJob._id) : '');
    fd.append('job_title', resolvedTitle);
    fd.append('full_name', fullName.trim());
    fd.append('email', email.trim().toLowerCase());
    fd.append('phone', combinedPhone);
    fd.append('country_city', countryCity.trim());
    fd.append('linkedin_or_portfolio_url', linkedinUrl.trim());
    fd.append('aadhaar_number', aadhaarNumber.replace(/\D/g, ''));
    fd.append('kyc_consent', 'true');
    fd.append('message', message.trim());

    if (candidatePhotoFile) {
      fd.append('candidate_photo', candidatePhotoFile);
    }
    if (aadhaarCardFile) {
      fd.append('aadhaar_card', aadhaarCardFile);
    }
    if (resumeFile) {
      fd.append('resume', resumeFile);
    }

    const formSnapshot = {
      selectedRoleId,
      fullName: fullName.trim(),
      email: email.trim().toLowerCase(),
      countryCode,
      customCode,
      phoneNumber: phoneNumber.trim(),
      countryCity: countryCity.trim(),
      linkedinUrl: linkedinUrl.trim(),
      aadhaarNumber: formatAadhaarInput(aadhaarNumber),
      message: message.trim()
    };

    try {
      setSubmitting(true);
      if (isEditing) {
        fd.append('edit_token', submittedReceipt.edit_token);
        const res = await careerService.updateCareerApplication(
          submittedReceipt.id,
          fd,
          submittedReceipt.edit_token
        );
        const updatedInquiry = res?.inquiry || submittedReceipt.inquiry;
        setSubmittedReceipt({
          ...submittedReceipt,
          application_reference:
            res?.application_reference ||
            updatedInquiry?.application_reference ||
            submittedReceipt.application_reference,
          inquiry: updatedInquiry,
          isEdited: true,
          snapshot: formSnapshot
        });
        setIsEditingResponse(false);
        setSubmitSuccess(
          res?.message || 'Your career application response has been updated successfully.'
        );
        setFieldErrors({});
        trackAnalyticsEvent('career_application_edit', {
          jobTitle: resolvedTitle
        });
      } else {
        const res = await careerService.submitCareerInquiry(fd);
        const createdInquiry = res?.inquiry || {};
        setSubmittedReceipt({
          id: createdInquiry.id || createdInquiry._id,
          application_reference:
            res?.application_reference || createdInquiry.application_reference || '',
          edit_token: res?.edit_token || '',
          inquiry: createdInquiry,
          isEdited: false,
          snapshot: formSnapshot
        });
        setIsEditingResponse(false);
        setSubmitSuccess(
          res?.message ||
            'Thank you for applying to Sriyas Healthcare. Your application has been received and our team will review and get back to you shortly.'
        );
        resetFormFields();
        trackAnalyticsEvent('career_inquiry_submit', {
          jobTitle: resolvedTitle,
          hasResume: true,
          hasIdDocument: true
        });
      }
      setTimeout(() => {
        formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } catch (err) {
      setSubmitError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          'Unable to submit your career application right now. Please try again or email us directly.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const careerSchemas = [
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Home', item: 'https://sriyashealthcare.com/' },
        { '@type': 'ListItem', position: 2, name: 'Careers', item: 'https://sriyashealthcare.com/careers' }
      ]
    }
  ];

  const selectedRoleLabel = useMemo(() => {
    const found = jobs.find((j) => String(j.id || j._id) === String(selectedRoleId));
    return found ? found.title : 'General Inquiry / Future Opportunities';
  }, [jobs, selectedRoleId]);

  return (
    <div className="careers-page">
      <SeoHead
        title="Careers at Sriyas Healthcare | Join Our Medical & Surgical Team"
        description="Explore career opportunities in medical device sales, clinical support, regulatory quality, and healthcare operations at Sriyas Healthcare Private Limited in India and globally."
        canonicalUrl="https://sriyashealthcare.com/careers"
        ogImage={SRIYAS_EMBLEM_URL}
        ogType="website"
        schema={careerSchemas}
      />

      {/* 1. HERO / HEADER BANNER */}
      <header className="careers-hero">
        <div className="careers-container">
          <nav className="careers-breadcrumb" aria-label="Breadcrumb">
            <Link to="/">Home</Link>
            <span className="careers-breadcrumb-sep" aria-hidden="true">/</span>
            <span aria-current="page">Careers</span>
          </nav>

          <div className="careers-hero-content">
            <div className="careers-eyebrow">Join Our Team</div>
            <h1 className="careers-hero-title">Careers at Sriyas Healthcare</h1>
            <div className="careers-hero-rule" aria-hidden="true" />
            <p className="careers-hero-intro">
              We partner with leading global surgical manufacturers to support hospitals, surgeons, and
              clinical teams across India. We welcome dedicated healthcare, medical sales, clinical
              support, regulatory, and operations professionals from India and around the world who
              share our commitment to Care, Trust, and Innovation.
            </p>

            <div className="careers-hero-highlights">
              <span className="careers-highlight-pill">
                <span className="careers-highlight-dot" aria-hidden="true" />
                Global Medical Device Alliances
              </span>
              <span className="careers-highlight-pill">
                <span className="careers-highlight-dot" aria-hidden="true" />
                Clinical &amp; Operating Room Impact
              </span>
              <span className="careers-highlight-pill">
                <span className="careers-highlight-dot" aria-hidden="true" />
                India &amp; International Talent Welcome
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* 2. OPEN POSITIONS GRID */}
      <section className="careers-positions-section" aria-labelledby="open-positions-heading">
        <div className="careers-container">
          <div className="careers-section-top">
            <div>
              <h2 id="open-positions-heading" className="careers-section-heading">
                Open Positions
              </h2>
              <p className="careers-section-sub">
                Explore current opportunities or click &ldquo;Apply / Enquire&rdquo; on any role to ask our team questions.
              </p>
            </div>
            {!loadingJobs && (
              <div className="careers-open-count">
                <span>{filteredJobs.length}</span>
                <span>{filteredJobs.length === 1 ? 'Active Role' : 'Active Roles'}</span>
              </div>
            )}
          </div>

          {/* Optional Filter Pills by Department & Location */}
          {!loadingJobs && jobs.length > 0 && (departments.length > 1 || locations.length > 1) && (
            <div className="careers-filter-bar" role="region" aria-label="Filter job openings">
              <div className="careers-filter-pills" role="group" aria-label="Filter by department">
                <button
                  type="button"
                  className={`careers-filter-pill ${selectedDept === 'all' ? 'is-active' : ''}`}
                  onClick={() => setSelectedDept('all')}
                  aria-pressed={selectedDept === 'all'}
                >
                  All Roles ({jobs.length})
                </button>
                {departments.map((dept) => (
                  <button
                    key={dept}
                    type="button"
                    className={`careers-filter-pill ${selectedDept === dept ? 'is-active' : ''}`}
                    onClick={() => setSelectedDept(dept)}
                    aria-pressed={selectedDept === dept}
                  >
                    {dept}
                  </button>
                ))}
              </div>

              {locations.length > 1 && (
                <div className="careers-location-filter">
                  <label htmlFor="careers-location-select">Location</label>
                  <select
                    id="careers-location-select"
                    className="careers-location-select"
                    value={selectedLocation}
                    onChange={(e) => setSelectedLocation(e.target.value)}
                  >
                    <option value="all">All Locations</option>
                    {locations.map((loc) => (
                      <option key={loc} value={loc}>
                        {loc}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          )}

          {jobsError && (
            <div className="careers-alert careers-alert--error" role="alert">
              {jobsError}
            </div>
          )}

          {loadingJobs ? (
            <div className="careers-loading-grid" aria-label="Loading job openings">
              <div className="careers-skeleton-card" />
              <div className="careers-skeleton-card" />
            </div>
          ) : filteredJobs.length === 0 ? (
            <div className="careers-empty-state">
              <div className="careers-empty-icon" aria-hidden="true">💼</div>
              <h3>
                {jobs.length === 0
                  ? 'No Active Openings Listed Right Now'
                  : 'No Positions Match Your Selected Filter'}
              </h3>
              <p>
                {jobs.length === 0
                  ? 'We are always eager to connect with talented clinical specialists, medical device sales professionals, and operations leaders. Share your details or ask us about upcoming roles below.'
                  : 'Try viewing all departments and locations, or submit a general career inquiry below.'}
              </p>
              {jobs.length > 0 ? (
                <button
                  type="button"
                  className="careers-btn-secondary"
                  onClick={() => {
                    setSelectedDept('all');
                    setSelectedLocation('all');
                  }}
                >
                  Show All Open Roles
                </button>
              ) : (
                <button
                  type="button"
                  className="careers-btn-primary"
                  onClick={() => handleApplyForJob(null)}
                >
                  Submit General Career Inquiry ↓
                </button>
              )}
            </div>
          ) : (
            <div className="careers-jobs-grid">
              {filteredJobs.map((job) => (
                <article key={job.id || job._id} className="careers-job-card">
                  <div className="careers-job-card-badges">
                    <span className="careers-dept-badge">{job.department}</span>
                    <span className="careers-type-badge">{job.employment_type}</span>
                  </div>

                  <h3 className="careers-job-title">{job.title}</h3>

                  <div className="careers-job-meta">
                    <span className="careers-job-meta-item">
                      <span aria-hidden="true">📍</span>
                      <span>{job.location}</span>
                    </span>
                    {job.experience_required && (
                      <span className="careers-job-meta-item">
                        <span aria-hidden="true">🧭</span>
                        <span>{job.experience_required}</span>
                      </span>
                    )}
                    {job.created_at && (
                      <span className="careers-job-meta-item">
                        <span aria-hidden="true">🗓️</span>
                        <span>{formatPostedDate(job.created_at)}</span>
                      </span>
                    )}
                  </div>

                  <p className="careers-job-summary">{job.summary}</p>

                  <div className="careers-job-actions">
                    <button
                      type="button"
                      className="careers-btn-secondary"
                      onClick={() => setDetailJob(job)}
                    >
                      View Details
                    </button>
                    <button
                      type="button"
                      className="careers-btn-primary"
                      onClick={() => handleApplyForJob(job)}
                    >
                      Apply / Enquire →
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* 3. CANDIDATE APPLICATION & "KNOW MORE" INQUIRY SECTION */}
      <section
        ref={formSectionRef}
        id="career-application-section"
        className="careers-form-section"
        aria-labelledby="career-form-heading"
      >
        <div className="careers-container">
          <div className="careers-form-grid-shell">
            {/* Left Info Column */}
            <aside className="careers-form-aside">
              <div className="careers-eyebrow">Apply or Ask a Question</div>
              <h2>Start a Conversation With Our Team</h2>
              <p>
                Whether you are ready to apply for an open role or simply want to ask our hiring
                team about responsibilities, locations, or international opportunities, we would
                love to hear from you.
              </p>

              <ul className="careers-aside-points">
                <li>
                  <span className="careers-aside-check" aria-hidden="true">✓</span>
                  <span>Unified application for open job roles and general career inquiries.</span>
                </li>
                <li>
                  <span className="careers-aside-check" aria-hidden="true">✓</span>
                  <span>International candidates welcome — include your country code &amp; city.</span>
                </li>
                <li>
                  <span className="careers-aside-check" aria-hidden="true">✓</span>
                  <span>Edit your submitted response anytime immediately after submission.</span>
                </li>
              </ul>

              <div className="careers-aside-contact-box">
                <strong>Direct Talent &amp; HR Desk</strong>
                <div>
                  Email:{' '}
                  <a href={primaryEmail.mailtoUrl || `mailto:${primaryEmail.email}`}>
                    {primaryEmail.email || 'sriyashealthcare@gmail.com'}
                  </a>
                </div>
                <div>
                  Phone:{' '}
                  <a href={primaryPhone.clickUrl || `tel:${primaryPhone.number}`}>
                    {primaryPhone.displayPhone || '+91 96008 04456'}
                  </a>
                </div>
              </div>
            </aside>

            {/* Right Application & Inquiry Form OR Post-Submission Confirmation Card */}
            <div className="careers-form-card">
              {submittedReceipt && !isEditingResponse ? (
                <div className="careers-confirmation-card" role="status" aria-live="polite">
                  <div className="careers-confirmation-icon" aria-hidden="true">✓</div>
                  <h2 id="career-form-heading" className="careers-form-title">
                    {submittedReceipt.isEdited
                      ? 'Your Response Has Been Updated'
                      : 'Application Submitted Successfully'}
                  </h2>
                  <p className="careers-form-subtitle" style={{ marginBottom: '16px' }}>
                    {submitSuccess ||
                      'Thank you for applying to Sriyas Healthcare. Your application has been received by our hiring team.'}
                  </p>

                  {submittedReceipt.application_reference && (
                    <div className="careers-ref-badge" id="careers-application-reference">
                      <span className="careers-ref-label">Application Reference ID</span>
                      <strong className="careers-ref-value">
                        {submittedReceipt.application_reference}
                      </strong>
                    </div>
                  )}

                  <div className="careers-confirmation-summary">
                    <div>
                      <span className="careers-summary-k">Position / Inquiry</span>
                      <strong className="careers-summary-v">
                        {submittedReceipt.inquiry?.job_title || 'General Career Inquiry'}
                      </strong>
                    </div>
                    <div>
                      <span className="careers-summary-k">Applicant</span>
                      <strong className="careers-summary-v">
                        {submittedReceipt.inquiry?.full_name || submittedReceipt.snapshot?.fullName}
                      </strong>
                    </div>
                    <div>
                      <span className="careers-summary-k">Email</span>
                      <strong className="careers-summary-v">
                        {submittedReceipt.inquiry?.email || submittedReceipt.snapshot?.email}
                      </strong>
                    </div>
                    <div>
                      <span className="careers-summary-k">Aadhaar (Masked)</span>
                      <strong className="careers-summary-v" style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace' }}>
                        {submittedReceipt.inquiry?.aadhaar_masked || 'Verified'}
                      </strong>
                    </div>
                  </div>

                  <div className="careers-confirmation-files">
                    <span className="careers-attached-pill">📷 Photograph Attached</span>
                    <span className="careers-attached-pill">🪪 ID Card Attached</span>
                    <span className="careers-attached-pill">📄 Resume / CV Attached</span>
                    {submittedReceipt.isEdited && (
                      <span className="careers-attached-pill careers-attached-pill--edited">
                        ✎ Updated in Place
                      </span>
                    )}
                  </div>

                  <div className="careers-confirmation-actions">
                    <button
                      type="button"
                      id="careers-edit-response-btn"
                      className="careers-btn-primary"
                      onClick={handleStartEditResponse}
                    >
                      ✎ Edit your response
                    </button>
                    <button
                      type="button"
                      id="careers-submit-another-btn"
                      className="careers-btn-secondary"
                      onClick={handleSubmitAnotherResponse}
                    >
                      Submit another response
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  <h2 id="career-form-heading" className="careers-form-title">
                    {isEditingResponse
                      ? 'Edit Your Application Response'
                      : 'Career Application & General Inquiry'}
                  </h2>
                  <p className="careers-form-subtitle">
                    Applying or enquiring for: <strong>{selectedRoleLabel}</strong> · All fields below are required.
                  </p>

                  {isEditingResponse && submittedReceipt && (
                    <div className="careers-edit-banner" role="status">
                      <div>
                        <strong>
                          Editing {submittedReceipt.application_reference || 'Submitted Application'}
                        </strong>
                        <p>
                          Your previously uploaded Photograph, ID Document, and Resume remain attached
                          unless you click Change to replace them.
                        </p>
                      </div>
                      <button
                        type="button"
                        className="careers-btn-secondary"
                        onClick={handleCancelEditResponse}
                      >
                        Cancel Edit
                      </button>
                    </div>
                  )}

                  {submitError && (
                    <div className="careers-alert careers-alert--error" role="alert" aria-live="assertive">
                      <span aria-hidden="true">⚠</span>
                      <span>{submitError}</span>
                    </div>
                  )}

                  <form
                    onSubmit={handleSubmit}
                    method="POST"
                    action="/api/careers/applications"
                    aria-labelledby="career-form-heading"
                    noValidate
                  >
                <div className="careers-field">
                  <label htmlFor="career-role">
                    Select Role <span className="careers-req-star" aria-hidden="true">*</span>
                  </label>
                  <select
                    id="career-role"
                    name="job_id"
                    className="careers-select"
                    value={selectedRoleId}
                    onChange={(e) => setSelectedRoleId(e.target.value)}
                  >
                    <option value="general">General Inquiry / Future Opportunities</option>
                    {jobs.map((job) => (
                      <option key={job.id || job._id} value={String(job.id || job._id)}>
                        {job.title} — {job.department} ({job.location})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="careers-form-row-2">
                  <div className="careers-field">
                    <label htmlFor="career-full-name">
                      Full Name <span className="careers-req-star" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={fullNameInputRef}
                      id="career-full-name"
                      name="full_name"
                      type="text"
                      className="careers-input"
                      value={fullName}
                      onChange={(e) => {
                        setFullName(e.target.value);
                        clearFieldError('full_name');
                      }}
                      onBlur={(e) => handleFieldBlur('full_name', e.target.value)}
                      autoComplete="name"
                      enterKeyHint="next"
                      placeholder="e.g., Dr. Priya Menon"
                      required
                      aria-invalid={fieldErrors.full_name ? 'true' : 'false'}
                      aria-describedby={fieldErrors.full_name ? 'err-full-name' : undefined}
                    />
                    {fieldErrors.full_name && (
                      <span id="err-full-name" className="careers-field-error">
                        {fieldErrors.full_name}
                      </span>
                    )}
                  </div>

                  <div className="careers-field">
                    <label htmlFor="career-email">
                      Email Address <span className="careers-req-star" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={emailInputRef}
                      id="career-email"
                      name="email"
                      type="email"
                      className="careers-input"
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        clearFieldError('email');
                      }}
                      onBlur={(e) => handleFieldBlur('email', e.target.value)}
                      autoComplete="email"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      enterKeyHint="next"
                      placeholder="name@example.com"
                      required
                      aria-invalid={fieldErrors.email ? 'true' : 'false'}
                      aria-describedby={fieldErrors.email ? 'err-email' : undefined}
                    />
                    {fieldErrors.email && (
                      <span id="err-email" className="careers-field-error">
                        {fieldErrors.email}
                      </span>
                    )}
                  </div>
                </div>

                <div className="careers-form-row-2">
                  <div className="careers-field">
                    <label htmlFor="career-phone">
                      Phone / WhatsApp Number <span className="careers-req-star" aria-hidden="true">*</span>
                    </label>
                    <div className="careers-phone-group">
                      <select
                        id="career-country-code"
                        name="country_code"
                        aria-label="Country dialing code"
                        className="careers-select"
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                      >
                        {COUNTRY_CODES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <input
                        ref={phoneInputRef}
                        id="career-phone"
                        name="phone"
                        type="tel"
                        inputMode="tel"
                        className="careers-input"
                        value={phoneNumber}
                        onChange={(e) => {
                          setPhoneNumber(e.target.value);
                          clearFieldError('phone');
                        }}
                        onBlur={(e) => handleFieldBlur('phone', e.target.value)}
                        autoComplete="tel-national"
                        enterKeyHint="next"
                        placeholder="98765 43210"
                        required
                        aria-invalid={fieldErrors.phone ? 'true' : 'false'}
                        aria-describedby={fieldErrors.phone ? 'err-phone' : 'hint-phone'}
                      />
                    </div>
                    {countryCode === 'other' && (
                      <input
                        type="text"
                        name="custom_country_code"
                        aria-label="Custom country dialing code"
                        className="careers-input"
                        style={{ marginTop: '6px' }}
                        value={customCode}
                        onChange={(e) => setCustomCode(e.target.value)}
                        placeholder="Enter country code (e.g. +31)"
                      />
                    )}
                    {fieldErrors.phone ? (
                      <span id="err-phone" className="careers-field-error">
                        {fieldErrors.phone}
                      </span>
                    ) : (
                      <span id="hint-phone" className="careers-field-hint">
                        Include your country code for WhatsApp or call follow-up.
                      </span>
                    )}
                  </div>

                  <div className="careers-field">
                    <label htmlFor="career-location">
                      Current City &amp; Country <span className="careers-req-star" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={locationInputRef}
                      id="career-location"
                      name="country_city"
                      type="text"
                      className="careers-input"
                      value={countryCity}
                      onChange={(e) => {
                        setCountryCity(e.target.value);
                        clearFieldError('country_city');
                      }}
                      onBlur={(e) => handleFieldBlur('country_city', e.target.value)}
                      enterKeyHint="next"
                      placeholder="e.g., Chennai, India or Dubai, UAE"
                      required
                      aria-invalid={fieldErrors.country_city ? 'true' : 'false'}
                      aria-describedby={fieldErrors.country_city ? 'err-location' : undefined}
                    />
                    {fieldErrors.country_city && (
                      <span id="err-location" className="careers-field-error">
                        {fieldErrors.country_city}
                      </span>
                    )}
                  </div>
                </div>

                <div className="careers-field">
                  <label htmlFor="career-linkedin">
                    LinkedIn or Portfolio URL <span className="careers-req-star" aria-hidden="true">*</span>
                  </label>
                  <input
                    ref={linkedinInputRef}
                    id="career-linkedin"
                    name="linkedin_or_portfolio_url"
                    type="url"
                    className="careers-input"
                    value={linkedinUrl}
                    onChange={(e) => {
                      setLinkedinUrl(e.target.value);
                      clearFieldError('linkedin_or_portfolio_url');
                    }}
                    onBlur={(e) => handleFieldBlur('linkedin_or_portfolio_url', e.target.value)}
                    autoComplete="url"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="next"
                    placeholder="https://www.linkedin.com/in/your-profile"
                    required
                    aria-invalid={fieldErrors.linkedin_or_portfolio_url ? 'true' : 'false'}
                    aria-describedby={fieldErrors.linkedin_or_portfolio_url ? 'err-linkedin' : undefined}
                  />
                  {fieldErrors.linkedin_or_portfolio_url && (
                    <span id="err-linkedin" className="careers-field-error">
                      {fieldErrors.linkedin_or_portfolio_url}
                    </span>
                  )}
                </div>

                <div className="careers-field">
                  <label htmlFor="career-photo">
                    Candidate Photograph <span className="careers-req-star" aria-hidden="true">*</span>
                  </label>
                  <div
                    className={`careers-upload-box careers-photo-upload-box${
                      fieldErrors.candidate_photo ? ' careers-upload-box--error' : ''
                    }`}
                  >
                    <div className="careers-photo-upload-inner">
                      <div
                        className="careers-photo-preview-frame"
                        aria-hidden={!candidatePhotoPreviewUrl && !(isEditingResponse && existingFiles.photo?.url)}
                      >
                        {candidatePhotoPreviewUrl ? (
                          <img
                            src={candidatePhotoPreviewUrl}
                            alt="Selected candidate photograph preview"
                            className="careers-photo-preview-img"
                          />
                        ) : isEditingResponse && existingFiles.photo?.url ? (
                          <img
                            src={resolveAssetUrl(existingFiles.photo.url)}
                            alt="Previously uploaded candidate photograph"
                            className="careers-photo-preview-img"
                          />
                        ) : (
                          <span className="careers-photo-placeholder" aria-hidden="true">
                            👤
                          </span>
                        )}
                      </div>

                      <div className="careers-photo-upload-controls">
                        <input
                          ref={photoInputRef}
                          id="career-photo"
                          name="candidate_photo"
                          type="file"
                          accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                          className="careers-visually-hidden"
                          onChange={handleCandidatePhotoChange}
                          aria-required="true"
                          aria-invalid={fieldErrors.candidate_photo ? 'true' : 'false'}
                          aria-describedby={fieldErrors.candidate_photo ? 'err-photo' : 'hint-photo'}
                        />
                        <label htmlFor="career-photo" className="careers-upload-label">
                          <span aria-hidden="true">📷</span>
                          <span>
                            {candidatePhotoFile || (isEditingResponse && existingFiles.photo?.url)
                              ? 'Change Photograph'
                              : 'Upload Candidate Photo (JPG / PNG / WEBP)'}
                          </span>
                        </label>
                        {candidatePhotoFile ? (
                          <div className="careers-upload-file-meta">
                            <span className="careers-upload-filename" title={candidatePhotoFile.name}>
                              {candidatePhotoFile.name}
                            </span>
                            <span>({Math.max(1, Math.round(candidatePhotoFile.size / 1024))} KB)</span>
                            <button
                              type="button"
                              className="careers-upload-clear"
                              onClick={handleClearCandidatePhoto}
                            >
                              {isEditingResponse && existingFiles.photo?.url ? 'Revert' : 'Remove'}
                            </button>
                          </div>
                        ) : isEditingResponse && existingFiles.photo?.url ? (
                          <div className="careers-upload-file-meta">
                            <span className="careers-attached-pill">✓ Uploaded</span>
                            <span className="careers-upload-filename" title={existingFiles.photo.filename}>
                              {existingFiles.photo.filename}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </div>
                  </div>
                  {fieldErrors.candidate_photo ? (
                    <span id="err-photo" className="careers-field-error">
                      {fieldErrors.candidate_photo}
                    </span>
                  ) : (
                    <span id="hint-photo" className="careers-field-hint">
                      Required · Recent passport-style headshot in JPG, JPEG, PNG, or WEBP (max 5 MB).
                    </span>
                  )}
                </div>

                <fieldset className="careers-kyc-fieldset">
                  <legend className="careers-kyc-legend">
                    Government ID / Aadhaar Verification
                  </legend>
                  <p className="careers-kyc-intro">
                    Mandatory identity verification for recruitment screening. Your Aadhaar number is
                    encrypted at rest and displayed masked (<code>XXXX-XXXX-1234</code>) by default.
                  </p>

                  <div className="careers-field">
                    <label htmlFor="career-aadhaar-number">
                      Aadhaar Number (12 Digits) <span className="careers-req-star" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={aadhaarInputRef}
                      id="career-aadhaar-number"
                      name="aadhaar_number"
                      type="text"
                      inputMode="numeric"
                      maxLength={14}
                      autoComplete="off"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      enterKeyHint="next"
                      className="careers-input careers-aadhaar-input"
                      value={aadhaarNumber}
                      onChange={(e) => {
                        setAadhaarNumber(formatAadhaarInput(e.target.value));
                        clearFieldError('aadhaar_number');
                      }}
                      onBlur={(e) => handleFieldBlur('aadhaar_number', e.target.value)}
                      placeholder="XXXX XXXX XXXX"
                      required
                      aria-invalid={fieldErrors.aadhaar_number ? 'true' : 'false'}
                      aria-describedby={fieldErrors.aadhaar_number ? 'err-aadhaar' : 'hint-aadhaar'}
                    />
                    {fieldErrors.aadhaar_number ? (
                      <span id="err-aadhaar" className="careers-field-error">
                        {fieldErrors.aadhaar_number}
                      </span>
                    ) : (
                      <span id="hint-aadhaar" className="careers-field-hint">
                        Required · Enter 12 numeric digits (auto-formatted as XXXX XXXX XXXX). Stored encrypted; only the last 4 digits are displayed by default.
                      </span>
                    )}
                  </div>

                  <div className="careers-field" style={{ marginBlockEnd: 0 }}>
                    <label htmlFor="career-aadhaar-card">
                      Aadhaar / ID Card Document Upload <span className="careers-req-star" aria-hidden="true">*</span>
                    </label>
                    <div
                      className={`careers-upload-box${
                        fieldErrors.aadhaar_card ? ' careers-upload-box--error' : ''
                      }`}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                        <input
                          ref={aadhaarCardInputRef}
                          id="career-aadhaar-card"
                          name="aadhaar_card"
                          type="file"
                          accept=".jpg,.jpeg,.png,.pdf,image/jpeg,image/png,application/pdf"
                          className="careers-visually-hidden"
                          onChange={handleAadhaarCardChange}
                          aria-required="true"
                          aria-invalid={fieldErrors.aadhaar_card ? 'true' : 'false'}
                          aria-describedby={fieldErrors.aadhaar_card ? 'err-aadhaar-card' : 'hint-aadhaar-card'}
                        />
                        <label htmlFor="career-aadhaar-card" className="careers-upload-label">
                          <span aria-hidden="true">🪪</span>
                          <span>
                            {aadhaarCardFile || (isEditingResponse && existingFiles.aadhaarCard?.url)
                              ? 'Change ID Document'
                              : 'Upload Masked Aadhaar / ID Card (JPG / PNG / PDF)'}
                          </span>
                        </label>
                        {aadhaarCardFile ? (
                          <div className="careers-upload-file-meta">
                            <span className="careers-upload-filename" title={aadhaarCardFile.name}>
                              {aadhaarCardFile.name}
                            </span>
                            <span>({Math.max(1, Math.round(aadhaarCardFile.size / 1024))} KB)</span>
                            <button
                              type="button"
                              className="careers-upload-clear"
                              onClick={handleClearAadhaarCard}
                            >
                              {isEditingResponse && existingFiles.aadhaarCard?.url ? 'Revert' : 'Remove'}
                            </button>
                          </div>
                        ) : isEditingResponse && existingFiles.aadhaarCard?.url ? (
                          <div className="careers-upload-file-meta">
                            <span className="careers-attached-pill">✓ Uploaded</span>
                            <span className="careers-upload-filename" title={existingFiles.aadhaarCard.filename}>
                              {existingFiles.aadhaarCard.filename}
                            </span>
                          </div>
                        ) : null}
                      </div>
                    </div>
                    {fieldErrors.aadhaar_card ? (
                      <span id="err-aadhaar-card" className="careers-field-error">
                        {fieldErrors.aadhaar_card}
                      </span>
                    ) : (
                      <span id="hint-aadhaar-card" className="careers-field-hint">
                        Required · Recommended: Upload a <strong>Masked Aadhaar</strong> copy (downloaded from myAadhaar / UIDAI with the first 8 digits masked). Accepts JPG, JPEG, PNG, or PDF (max 5 MB).
                      </span>
                    )}
                  </div>
                </fieldset>

                <div className="careers-field">
                  <label htmlFor="career-resume">
                    Resume / CV Upload <span className="careers-req-star" aria-hidden="true">*</span>
                  </label>
                  <div
                    className={`careers-upload-box${
                      fieldErrors.resume ? ' careers-upload-box--error' : ''
                    }`}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                      <input
                        ref={resumeInputRef}
                        id="career-resume"
                        name="resume"
                        type="file"
                        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        className="careers-visually-hidden"
                        onChange={handleResumeChange}
                        aria-required="true"
                        aria-invalid={fieldErrors.resume ? 'true' : 'false'}
                        aria-describedby={fieldErrors.resume ? 'err-resume' : 'hint-resume'}
                      />
                      <label htmlFor="career-resume" className="careers-upload-label">
                        <span aria-hidden="true">📎</span>
                        <span>
                          {resumeFile || (isEditingResponse && existingFiles.resume?.url)
                            ? 'Change Resume File'
                            : 'Upload Resume / CV (PDF / DOC / DOCX)'}
                        </span>
                      </label>
                      {resumeFile ? (
                        <div className="careers-upload-file-meta">
                          <span className="careers-upload-filename" title={resumeFile.name}>
                            {resumeFile.name}
                          </span>
                          <span>({Math.max(1, Math.round(resumeFile.size / 1024))} KB)</span>
                          <button
                            type="button"
                            className="careers-upload-clear"
                            onClick={handleClearResume}
                          >
                            {isEditingResponse && existingFiles.resume?.url ? 'Revert' : 'Remove'}
                          </button>
                        </div>
                      ) : isEditingResponse && existingFiles.resume?.url ? (
                        <div className="careers-upload-file-meta">
                          <span className="careers-attached-pill">✓ Uploaded</span>
                          <span className="careers-upload-filename" title={existingFiles.resume.filename}>
                            {existingFiles.resume.filename}
                          </span>
                        </div>
                      ) : null}
                    </div>
                  </div>
                  {fieldErrors.resume ? (
                    <span id="err-resume" className="careers-field-error">
                      {fieldErrors.resume}
                    </span>
                  ) : (
                    <span id="hint-resume" className="careers-field-hint">
                      Required · Upload your latest Resume or CV in PDF, DOC, or DOCX format (max 10 MB).
                    </span>
                  )}
                </div>

                <div className="careers-field">
                  <label htmlFor="career-message">
                    Cover Note / Brief Introduction{' '}
                    <span className="careers-req-star" aria-hidden="true">*</span>
                  </label>
                  <textarea
                    ref={messageInputRef}
                    id="career-message"
                    name="message"
                    className="careers-textarea"
                    rows={5}
                    value={message}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      clearFieldError('message');
                    }}
                    onBlur={(e) => handleFieldBlur('message', e.target.value)}
                    placeholder="Introduce your background or ask any questions you would like our admin team to answer about this role..."
                    required
                    aria-invalid={fieldErrors.message ? 'true' : 'false'}
                    aria-describedby={fieldErrors.message ? 'err-message' : undefined}
                  />
                  {fieldErrors.message && (
                    <span id="err-message" className="careers-field-error">
                      {fieldErrors.message}
                    </span>
                  )}
                </div>

                <div className="careers-field">
                  <div
                    className={`careers-consent-box${
                      fieldErrors.kyc_consent ? ' careers-consent-box--error' : ''
                    }`}
                  >
                    <input
                      ref={kycConsentInputRef}
                      id="career-kyc-consent"
                      name="kyc_consent"
                      type="checkbox"
                      className="careers-consent-checkbox"
                      checked={kycConsent}
                      onChange={(e) => {
                        setKycConsent(e.target.checked);
                        if (e.target.checked) clearFieldError('kyc_consent');
                      }}
                      required
                      aria-invalid={fieldErrors.kyc_consent ? 'true' : 'false'}
                      aria-describedby={fieldErrors.kyc_consent ? 'err-kyc-consent' : undefined}
                    />
                    <label htmlFor="career-kyc-consent" className="careers-consent-label">
                      <span>
                        I consent to Sriyas Healthcare Private Limited processing my photograph and
                        identity details strictly for recruitment verification.{' '}
                        <span className="careers-req-star" aria-hidden="true">*</span>
                      </span>
                    </label>
                  </div>
                  {fieldErrors.kyc_consent && (
                    <span id="err-kyc-consent" className="careers-field-error">
                      {fieldErrors.kyc_consent}
                    </span>
                  )}
                </div>

                <div className="careers-submit-row">
                  <p className="careers-submit-note">
                    All fields marked with <span className="careers-req-star">*</span> are strictly required.
                  </p>
                  <button
                    type="submit"
                    className="careers-btn-primary"
                    disabled={submitting}
                    id="careers-submit-btn"
                  >
                    {submitting
                      ? isEditingResponse
                        ? 'Saving Updated Response...'
                        : 'Submitting Application...'
                      : isEditingResponse
                        ? 'Save Updated Response →'
                        : 'Submit Application →'}
                  </button>
                </div>
              </form>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* JOB DETAILS MODAL */}
      {detailJob &&
        createPortal(
          <div
            className="careers-modal-backdrop"
            role="presentation"
            onClick={() => setDetailJob(null)}
          >
            <div
              className="careers-modal-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="careers-modal-job-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="careers-modal-header">
                <div>
                  <div className="careers-job-card-badges" style={{ marginBottom: '8px' }}>
                    <span className="careers-dept-badge">{detailJob.department}</span>
                    <span className="careers-type-badge">{detailJob.employment_type}</span>
                  </div>
                  <h3 id="careers-modal-job-title" className="careers-job-title" style={{ marginBottom: '6px' }}>
                    {detailJob.title}
                  </h3>
                  <div className="careers-job-meta" style={{ marginBottom: 0 }}>
                    <span className="careers-job-meta-item">
                      <span aria-hidden="true">📍</span>
                      <span>{detailJob.location}</span>
                    </span>
                    {detailJob.experience_required && (
                      <span className="careers-job-meta-item">
                        <span aria-hidden="true">🧭</span>
                        <span>{detailJob.experience_required}</span>
                      </span>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  className="careers-modal-close"
                  onClick={() => setDetailJob(null)}
                  aria-label="Close job details"
                >
                  &times;
                </button>
              </div>

              <div className="careers-modal-body">
                <div className="careers-modal-section">
                  <h4>Role Overview</h4>
                  <p style={{ margin: 0, fontSize: '0.92rem', lineHeight: 1.68, color: '#444' }}>
                    {detailJob.summary}
                  </p>
                </div>

                {Array.isArray(detailJob.responsibilities) && detailJob.responsibilities.length > 0 && (
                  <div className="careers-modal-section">
                    <h4>Key Responsibilities</h4>
                    <ul className="careers-modal-list">
                      {detailJob.responsibilities.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {Array.isArray(detailJob.qualifications) && detailJob.qualifications.length > 0 && (
                  <div className="careers-modal-section">
                    <h4>Qualifications &amp; Experience</h4>
                    <ul className="careers-modal-list">
                      {detailJob.qualifications.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="careers-modal-footer">
                <button
                  type="button"
                  className="careers-btn-secondary"
                  onClick={() => setDetailJob(null)}
                >
                  Close
                </button>
                <button
                  type="button"
                  className="careers-btn-primary"
                  onClick={() => handleApplyForJob(detailJob)}
                >
                  Apply / Enquire for this Role →
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
