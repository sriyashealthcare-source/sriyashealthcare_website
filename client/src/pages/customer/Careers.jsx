import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { careerService } from '../../services/careerService';
import { useContactInfo } from '../../context/ContactContext';
import { trackAnalyticsEvent } from '../../utils/session';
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
  const [resumeFile, setResumeFile] = useState(null);
  const [message, setMessage] = useState('');

  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitSuccess, setSubmitSuccess] = useState('');
  const [submitError, setSubmitError] = useState('');

  const formSectionRef = useRef(null);
  const fullNameInputRef = useRef(null);
  const emailInputRef = useRef(null);
  const phoneInputRef = useRef(null);
  const locationInputRef = useRef(null);
  const messageInputRef = useRef(null);
  const resumeInputRef = useRef(null);

  useEffect(() => {
    document.title = 'Careers at Sriyas Healthcare | Join Our Medical & Surgical Team';
    trackAnalyticsEvent('page_view', { pagePath: '/careers', pageTitle: 'Careers at Sriyas Healthcare' });
  }, []);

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
    if (name === 'message') {
      return val.length >= 10 ? '' : 'Please share a brief message or question (at least 10 characters).';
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

    const errors = {
      full_name: validateSingleField('full_name', fullName),
      email: validateSingleField('email', email),
      phone: validateSingleField('phone', phoneNumber),
      country_city: validateSingleField('country_city', countryCity),
      message: validateSingleField('message', message)
    };

    const firstInvalidKey = Object.keys(errors).find((k) => Boolean(errors[k]));
    if (firstInvalidKey) {
      setFieldErrors(errors);
      const refMap = {
        full_name: fullNameInputRef,
        email: emailInputRef,
        phone: phoneInputRef,
        country_city: locationInputRef,
        message: messageInputRef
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
    fd.append('message', message.trim());
    if (resumeFile) {
      fd.append('resume', resumeFile);
    }

    try {
      setSubmitting(true);
      const res = await careerService.submitCareerInquiry(fd);
      setSubmitSuccess(
        res?.message ||
          'Thank you for reaching out to Sriyas Healthcare. Your application / role inquiry has been submitted successfully.'
      );
      setFullName('');
      setEmail('');
      setPhoneNumber('');
      setCountryCity('');
      setLinkedinUrl('');
      setMessage('');
      setResumeFile(null);
      if (resumeInputRef.current) resumeInputRef.current.value = '';
      setFieldErrors({});
      trackAnalyticsEvent('career_inquiry_submit', {
        jobTitle: resolvedTitle,
        hasResume: Boolean(resumeFile)
      });
    } catch (err) {
      setSubmitError(
        err.response?.data?.message ||
          'Unable to submit your career inquiry right now. Please try again or email us directly.'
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
                  <span>Resume upload is optional — enquire first without any barriers.</span>
                </li>
                <li>
                  <span className="careers-aside-check" aria-hidden="true">✓</span>
                  <span>International candidates welcome — include your country code &amp; city.</span>
                </li>
                <li>
                  <span className="careers-aside-check" aria-hidden="true">✓</span>
                  <span>Every inquiry goes directly to the Sriyas Healthcare administration team.</span>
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

            {/* Right Application & Inquiry Form */}
            <div className="careers-form-card">
              <h2 id="career-form-heading" className="careers-form-title">
                Career Application &amp; Role Inquiry
              </h2>
              <p className="careers-form-subtitle">
                Applying or enquiring for: <strong>{selectedRoleLabel}</strong>
              </p>

              {submitSuccess && (
                <div className="careers-alert careers-alert--success" role="status" aria-live="polite">
                  <span aria-hidden="true">✓</span>
                  <span>{submitSuccess}</span>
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
                action="/api/careers/inquiries"
                aria-labelledby="career-form-heading"
                noValidate
              >
                <div className="careers-field">
                  <label htmlFor="career-role">Select Role</label>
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
                  <label htmlFor="career-linkedin">LinkedIn or Portfolio URL (Optional)</label>
                  <input
                    id="career-linkedin"
                    name="linkedin_or_portfolio_url"
                    type="url"
                    className="careers-input"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    autoComplete="url"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    enterKeyHint="next"
                    placeholder="https://www.linkedin.com/in/your-profile"
                  />
                </div>

                <div className="careers-field">
                  <label htmlFor="career-resume">Resume / CV Upload (Optional)</label>
                  <div className="careers-upload-box">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                      <input
                        ref={resumeInputRef}
                        id="career-resume"
                        name="resume"
                        type="file"
                        accept=".pdf,.doc,.docx,application/pdf,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
                        className="careers-visually-hidden"
                        onChange={handleResumeChange}
                        aria-describedby="hint-resume"
                      />
                      <label htmlFor="career-resume" className="careers-upload-label">
                        <span aria-hidden="true">📎</span>
                        <span>{resumeFile ? 'Change Resume File' : 'Attach Resume (PDF / DOC / DOCX)'}</span>
                      </label>
                      {resumeFile && (
                        <div className="careers-upload-file-meta">
                          <span className="careers-upload-filename" title={resumeFile.name}>
                            {resumeFile.name}
                          </span>
                          <span>({(resumeFile.size / 1024).toFixed(0)} KB)</span>
                          <button
                            type="button"
                            className="careers-upload-clear"
                            onClick={handleClearResume}
                          >
                            Remove
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                  {fieldErrors.resume ? (
                    <span className="careers-field-error">{fieldErrors.resume}</span>
                  ) : (
                    <span id="hint-resume" className="careers-field-hint">
                      Optional (max 10 MB). Leave blank if you only wish to enquire about the role first.
                    </span>
                  )}
                </div>

                <div className="careers-field">
                  <label htmlFor="career-message">
                    Message / Questions about the Job{' '}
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

                <div className="careers-submit-row">
                  <p className="careers-submit-note">
                    Fields marked with <span className="careers-req-star">*</span> are required.
                  </p>
                  <button
                    type="submit"
                    className="careers-btn-primary"
                    disabled={submitting}
                    id="careers-submit-btn"
                  >
                    {submitting ? 'Submitting Inquiry...' : 'Submit Application / Inquiry →'}
                  </button>
                </div>
              </form>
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
