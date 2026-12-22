import React, { useState, useEffect, useCallback } from 'react';
import { careerService } from '../../services/careerService';
import { resolveAssetUrl } from '../../utils/session';

const EMPLOYMENT_TYPES = ['Full-Time', 'Part-Time', 'Contract', 'Internship'];
const DEPARTMENT_SUGGESTIONS = [
  'Sales & Clinical Support',
  'Operations & Supply Chain',
  'Regulatory & Quality',
  'Clinical Education & Training',
  'Administration & Finance',
  'Business Development'
];
const INQUIRY_STATUSES = ['New', 'Reviewed', 'Contacted', 'Shortlisted', 'Archived'];

const EMPTY_JOB_FORM = {
  title: '',
  department: 'Sales & Clinical Support',
  location: 'Chennai, India',
  employment_type: 'Full-Time',
  experience_required: '2–4 Years',
  summary: '',
  responsibilitiesText: '',
  qualificationsText: '',
  is_active: true
};

function formatDate(dt) {
  if (!dt) return '—';
  try {
    return new Date(dt).toLocaleString('en-IN', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (_) {
    return String(dt);
  }
}

function getStatusBadgeStyle(status) {
  switch (status) {
    case 'New':
      return { background: '#FEF3C7', color: '#92400E', borderColor: '#F59E0B' };
    case 'Reviewed':
      return { background: '#E0F2FE', color: '#075985', borderColor: '#38BDF8' };
    case 'Contacted':
      return { background: '#EDE9FE', color: '#5B21B6', borderColor: '#A78BFA' };
    case 'Shortlisted':
      return { background: '#DCFCE7', color: '#166534', borderColor: '#4ADE80' };
    case 'Archived':
      return { background: '#F3F4F6', color: '#4B5563', borderColor: '#D1D5DB' };
    default:
      return {};
  }
}

export default function AdminCareersManagement() {
  const [activeTab, setActiveTab] = useState('jobs'); // 'jobs' | 'inquiries'
  const [jobs, setJobs] = useState([]);
  const [stats, setStats] = useState({
    totalJobs: 0,
    activeJobs: 0,
    inactiveJobs: 0,
    totalInquiries: 0,
    newInquiries: 0
  });
  const [loadingJobs, setLoadingJobs] = useState(true);

  // Inquiries state
  const [inquiries, setInquiries] = useState([]);
  const [inquiryCounts, setInquiryCounts] = useState({
    all: 0,
    New: 0,
    Reviewed: 0,
    Contacted: 0,
    Shortlisted: 0,
    Archived: 0
  });
  const [adminEmail, setAdminEmail] = useState('sriyashealthcare@gmail.com');
  const [loadingInquiries, setLoadingInquiries] = useState(true);
  const [statusFilter, setStatusFilter] = useState('all');
  const [jobFilter, setJobFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Job Create/Edit Modal
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState(null);
  const [jobForm, setJobForm] = useState(EMPTY_JOB_FORM);
  const [savingJob, setSavingJob] = useState(false);

  // Delete confirmation modal
  const [deleteTarget, setDeleteTarget] = useState(null); // { type: 'job'|'inquiry', item }

  // Candidate Inquiry Detail Modal
  const [selectedInquiry, setSelectedInquiry] = useState(null);
  const [notifyingId, setNotifyingId] = useState(null);
  const [notifyFeedback, setNotifyFeedback] = useState(null);
  const [revealedAadhaar, setRevealedAadhaar] = useState('');
  const [revealingAadhaar, setRevealingAadhaar] = useState(false);

  // Toast
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, isError = false) => {
    setToast({ message, isError });
    setTimeout(() => {
      setToast((prev) => (prev && prev.message === message ? null : prev));
    }, 4000);
  }, []);

  useEffect(() => {
    document.title = 'Careers Management | Sriyas Healthcare Admin';
  }, []);

  const loadJobs = useCallback(async () => {
    try {
      setLoadingJobs(true);
      const res = await careerService.getAdminJobs();
      setJobs(res.jobs || []);
      if (res.stats) setStats(res.stats);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load job openings.', true);
    } finally {
      setLoadingJobs(false);
    }
  }, [showToast]);

  const loadInquiries = useCallback(async () => {
    try {
      setLoadingInquiries(true);
      const params = { status: statusFilter, job_id: jobFilter };
      if (searchQuery.trim()) params.search = searchQuery.trim();
      const res = await careerService.getAdminInquiries(params);
      setInquiries(res.inquiries || []);
      if (res.counts) setInquiryCounts(res.counts);
      if (res.adminEmail) setAdminEmail(res.adminEmail);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to load candidate inquiries.', true);
    } finally {
      setLoadingInquiries(false);
    }
  }, [statusFilter, jobFilter, searchQuery, showToast]);

  useEffect(() => {
    loadJobs();
  }, [loadJobs]);

  useEffect(() => {
    loadInquiries();
  }, [loadInquiries]);

  // ── JOB HANDLERS ──
  const openCreateJob = () => {
    setEditingJob(null);
    setJobForm(EMPTY_JOB_FORM);
    setJobModalOpen(true);
  };

  const openEditJob = (job) => {
    setEditingJob(job);
    setJobForm({
      title: job.title || '',
      department: job.department || 'Sales & Clinical Support',
      location: job.location || 'Chennai, India',
      employment_type: job.employment_type || 'Full-Time',
      experience_required: job.experience_required || '',
      summary: job.summary || '',
      responsibilitiesText: Array.isArray(job.responsibilities) ? job.responsibilities.join('\n') : '',
      qualificationsText: Array.isArray(job.qualifications) ? job.qualifications.join('\n') : '',
      is_active: job.is_active !== false
    });
    setJobModalOpen(true);
  };

  const handleSaveJob = async (e) => {
    e.preventDefault();
    if (!jobForm.title.trim()) {
      showToast('Please enter a job title.', true);
      return;
    }
    if (!jobForm.summary.trim()) {
      showToast('Please enter a short summary for the job card.', true);
      return;
    }

    const payload = {
      title: jobForm.title.trim(),
      department: jobForm.department.trim() || 'Sales & Clinical Support',
      location: jobForm.location.trim() || 'Chennai, India',
      employment_type: jobForm.employment_type,
      experience_required: jobForm.experience_required.trim(),
      summary: jobForm.summary.trim(),
      responsibilities: jobForm.responsibilitiesText,
      qualifications: jobForm.qualificationsText,
      is_active: Boolean(jobForm.is_active)
    };

    try {
      setSavingJob(true);
      if (editingJob) {
        const res = await careerService.updateAdminJob(editingJob.id || editingJob._id, payload);
        showToast(res.message || 'Job opening updated.');
      } else {
        const res = await careerService.createAdminJob(payload);
        showToast(res.message || 'Job opening published.');
      }
      setJobModalOpen(false);
      await loadJobs();
    } catch (err) {
      showToast(err.response?.data?.message || 'Could not save job opening.', true);
    } finally {
      setSavingJob(false);
    }
  };

  const handleToggleJob = async (job) => {
    try {
      const res = await careerService.toggleAdminJobStatus(job.id || job._id, !job.is_active);
      showToast(res.message || 'Job status updated.');
      await loadJobs();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to toggle job status.', true);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'job') {
        const res = await careerService.deleteAdminJob(deleteTarget.item.id || deleteTarget.item._id);
        showToast(res.message || 'Job opening deleted.');
        await loadJobs();
      } else {
        const res = await careerService.deleteAdminInquiry(deleteTarget.item.id || deleteTarget.item._id);
        showToast(res.message || 'Candidate inquiry deleted.');
        if (selectedInquiry && (selectedInquiry.id || selectedInquiry._id) === (deleteTarget.item.id || deleteTarget.item._id)) {
          setSelectedInquiry(null);
        }
        await Promise.all([loadInquiries(), loadJobs()]);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Delete failed.', true);
    } finally {
      setDeleteTarget(null);
    }
  };

  // ── INQUIRY HANDLERS ──
  const handleStatusChange = async (inquiryId, nextStatus) => {
    try {
      const res = await careerService.updateInquiryStatus(inquiryId, nextStatus);
      showToast(res.message || `Status updated to ${nextStatus}.`);
      if (selectedInquiry && (selectedInquiry.id || selectedInquiry._id) === inquiryId) {
        setSelectedInquiry((prev) => (prev ? { ...prev, status: nextStatus } : null));
      }
      await Promise.all([loadInquiries(), loadJobs()]);
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to update status.', true);
    }
  };

  const handleNotifyAdmin = async (inquiry) => {
    const id = inquiry.id || inquiry._id;
    try {
      setNotifyingId(id);
      setNotifyFeedback(null);
      const res = await careerService.notifyAdminForInquiry(id);
      setNotifyFeedback({
        sent: Boolean(res.sent),
        message: res.message,
        mailtoUrl: res.mailtoUrl,
        adminEmail: res.adminEmail || adminEmail
      });
      showToast(res.message || `Notification triggered for ${res.adminEmail || adminEmail}.`);
      await loadInquiries();
    } catch (err) {
      showToast(err.response?.data?.message || 'Failed to trigger email notification.', true);
    } finally {
      setNotifyingId(null);
    }
  };

  const handleCloseInquiryModal = () => {
    setSelectedInquiry(null);
    setNotifyFeedback(null);
    setRevealedAadhaar('');
    setRevealingAadhaar(false);
  };

  const handleToggleRevealAadhaar = async () => {
    if (!selectedInquiry) return;
    if (revealedAadhaar) {
      setRevealedAadhaar('');
      return;
    }
    const id = selectedInquiry.id || selectedInquiry._id;
    try {
      setRevealingAadhaar(true);
      const res = await careerService.revealInquiryAadhaar(id);
      if (res?.aadhaar_formatted) {
        setRevealedAadhaar(res.aadhaar_formatted);
      } else {
        showToast('No Aadhaar number recorded for this candidate.', true);
      }
    } catch (err) {
      showToast(err.response?.data?.message || 'Unable to reveal Aadhaar number.', true);
    } finally {
      setRevealingAadhaar(false);
    }
  };

  const viewInquiriesForJob = (jobId) => {
    setJobFilter(String(jobId));
    setStatusFilter('all');
    setActiveTab('inquiries');
  };

  return (
    <div className="fade-in-up">
      {/* Page Header */}
      <div className="admin-page-header">
        <div>
          <h1>Careers &amp; Talent Management</h1>
          <p>
            Manage published job openings on <code>/careers</code> and review candidate applications &amp; role inquiries from India and worldwide.
          </p>
        </div>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <a
            href="/careers"
            target="_blank"
            rel="noreferrer"
            className="adm-btn adm-btn-secondary"
          >
            ↗ View Public Careers Page
          </a>
          <button
            type="button"
            className="adm-btn adm-btn-primary"
            onClick={openCreateJob}
            id="btn-add-career-job"
          >
            + Post New Job Opening
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: '14px',
          marginBottom: '22px'
        }}
      >
        <div className="admin-card" style={{ padding: '16px 18px', marginBottom: 0 }}>
          <div style={{ fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-mute)', fontWeight: 600 }}>
            Active Published Jobs
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, color: 'var(--gold-dark)', marginTop: '4px' }}>
            {stats.activeJobs}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-mute)' }}>
            {stats.totalJobs} total ({stats.inactiveJobs} unpublished)
          </div>
        </div>

        <div className="admin-card" style={{ padding: '16px 18px', marginBottom: 0 }}>
          <div style={{ fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-mute)', fontWeight: 600 }}>
            Total Candidate Inquiries
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, color: 'var(--ink)', marginTop: '4px' }}>
            {inquiryCounts.all}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-mute)' }}>
            Applications &amp; role questions
          </div>
        </div>

        <div className="admin-card" style={{ padding: '16px 18px', marginBottom: 0 }}>
          <div style={{ fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-mute)', fontWeight: 600 }}>
            New Unreviewed
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, color: '#B45309', marginTop: '4px' }}>
            {inquiryCounts.New}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-mute)' }}>
            Awaiting admin review
          </div>
        </div>

        <div className="admin-card" style={{ padding: '16px 18px', marginBottom: 0 }}>
          <div style={{ fontSize: '0.74rem', textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--text-mute)', fontWeight: 600 }}>
            Shortlisted Candidates
          </div>
          <div style={{ fontSize: '1.8rem', fontWeight: 700, color: '#15803D', marginTop: '4px' }}>
            {inquiryCounts.Shortlisted}
          </div>
          <div style={{ fontSize: '0.76rem', color: 'var(--text-mute)' }}>
            Admin inbox: {adminEmail}
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div
        style={{
          display: 'flex',
          gap: '10px',
          marginBottom: '20px',
          borderBottom: '1px solid rgba(169, 130, 44, 0.22)',
          paddingBottom: '12px',
          flexWrap: 'wrap'
        }}
        role="tablist"
        aria-label="Careers management sections"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'jobs'}
          className={`adm-btn ${activeTab === 'jobs' ? 'adm-btn-primary' : 'adm-btn-secondary'}`}
          onClick={() => setActiveTab('jobs')}
          id="tab-manage-jobs"
        >
          💼 Manage Job Openings ({jobs.length})
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'inquiries'}
          className={`adm-btn ${activeTab === 'inquiries' ? 'adm-btn-primary' : 'adm-btn-secondary'}`}
          onClick={() => setActiveTab('inquiries')}
          id="tab-candidate-inquiries"
        >
          📩 Candidate Inquiries &amp; Applications ({inquiryCounts.all})
          {inquiryCounts.New > 0 && (
            <span
              style={{
                marginLeft: '8px',
                background: activeTab === 'inquiries' ? '#FFFFFF' : '#B45309',
                color: activeTab === 'inquiries' ? '#8A6A1F' : '#FFFFFF',
                borderRadius: '999px',
                padding: '1px 7px',
                fontSize: '0.72rem',
                fontWeight: 700
              }}
            >
              {inquiryCounts.New} New
            </span>
          )}
        </button>
      </div>

      {/* ═══════════════════════════════════════════════════════════
          SUB-TAB 1: MANAGE JOB OPENINGS
      ═══════════════════════════════════════════════════════════ */}
      {activeTab === 'jobs' && (
        <div className="admin-card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.15rem' }}>Job Openings Directory</h2>
              <p style={{ margin: '3px 0 0', fontSize: '0.82rem', color: 'var(--text-mute)' }}>
                Toggle Active/Inactive to publish or hide any role on the public <code>/careers</code> page immediately.
              </p>
            </div>
            <button type="button" className="adm-btn adm-btn-primary adm-btn-sm" onClick={openCreateJob}>
              + Create Job Posting
            </button>
          </div>

          {loadingJobs ? (
            <div className="state-container">
              <div className="spinner" />
              <div className="state-title">Loading job openings...</div>
            </div>
          ) : jobs.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-mute)' }}>
              <div style={{ fontSize: '2rem', marginBottom: '10px' }}>💼</div>
              <h3 style={{ margin: '0 0 8px', color: 'var(--ink)' }}>No Job Openings Created Yet</h3>
              <p style={{ maxWidth: '480px', margin: '0 auto 18px', fontSize: '0.88rem' }}>
                Post your first role to start receiving targeted applications on <code>/careers</code>. Candidates can still submit General Career Inquiries even when no jobs are listed.
              </p>
              <button type="button" className="adm-btn adm-btn-primary" onClick={openCreateJob}>
                + Post First Job Opening
              </button>
            </div>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Role Title &amp; Department</th>
                    <th>Location &amp; Type</th>
                    <th>Experience</th>
                    <th>Applicants</th>
                    <th>Status</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {jobs.map((job) => (
                    <tr key={job.id || job._id}>
                      <td>
                        <div className="admin-prod-name">{job.title}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--gold-dark)', fontWeight: 600 }}>
                          {job.department}
                        </div>
                        {job.summary && (
                          <div className="admin-prod-sub" style={{ maxWidth: '340px' }}>
                            {job.summary.slice(0, 90)}
                            {job.summary.length > 90 ? '…' : ''}
                          </div>
                        )}
                      </td>
                      <td>
                        <div style={{ fontSize: '0.85rem', fontWeight: 500 }}>{job.location}</div>
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-mute)' }}>{job.employment_type}</div>
                      </td>
                      <td>{job.experience_required || '—'}</td>
                      <td>
                        <button
                          type="button"
                          className="adm-btn adm-btn-secondary adm-btn-sm"
                          onClick={() => viewInquiriesForJob(job.id || job._id)}
                          style={{ padding: '3px 10px', fontSize: '0.75rem' }}
                        >
                          {job.inquiry_count || 0} {job.inquiry_count === 1 ? 'Inquiry' : 'Inquiries'}
                        </button>
                      </td>
                      <td>
                        <span className={`status-badge ${job.is_active ? 'active' : 'inactive'}`}>
                          {job.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <button
                            type="button"
                            className="adm-btn adm-btn-secondary adm-btn-sm"
                            onClick={() => handleToggleJob(job)}
                          >
                            {job.is_active ? 'Unpublish' : 'Publish'}
                          </button>
                          <button
                            type="button"
                            className="adm-btn adm-btn-secondary adm-btn-sm"
                            onClick={() => openEditJob(job)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="adm-btn adm-btn-danger adm-btn-sm"
                            onClick={() => setDeleteTarget({ type: 'job', item: job })}
                          >
                            Delete
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          SUB-TAB 2: CANDIDATE INQUIRIES & APPLICATIONS
      ═══════════════════════════════════════════════════════════ */}
      {activeTab === 'inquiries' && (
        <div className="admin-card">
          {/* Status filter pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '16px' }}>
            <button
              type="button"
              className={`adm-btn adm-btn-sm ${statusFilter === 'all' ? 'adm-btn-primary' : 'adm-btn-secondary'}`}
              onClick={() => setStatusFilter('all')}
            >
              All ({inquiryCounts.all})
            </button>
            {INQUIRY_STATUSES.map((st) => (
              <button
                key={st}
                type="button"
                className={`adm-btn adm-btn-sm ${statusFilter === st ? 'adm-btn-primary' : 'adm-btn-secondary'}`}
                onClick={() => setStatusFilter(st)}
              >
                {st} ({inquiryCounts[st] || 0})
              </button>
            ))}
          </div>

          {/* Role filter & search bar */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginBottom: '18px', alignItems: 'center' }}>
            <select
              aria-label="Filter inquiries by job role"
              value={jobFilter}
              onChange={(e) => setJobFilter(e.target.value)}
              style={{
                padding: '8px 12px',
                borderRadius: '8px',
                border: '1px solid #d8d0c0',
                fontSize: '0.85rem',
                minWidth: '220px'
              }}
            >
              <option value="all">All Roles &amp; General Inquiries</option>
              <option value="general">General Career Inquiries Only</option>
              {jobs.map((j) => (
                <option key={j.id || j._id} value={String(j.id || j._id)}>
                  {j.title} ({j.inquiry_count || 0})
                </option>
              ))}
            </select>

            <input
              type="search"
              placeholder="Search candidate name, email, city, or message..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                flex: 1,
                minWidth: '220px',
                padding: '8px 12px',
                borderRadius: '8px',
                border: '1px solid #d8d0c0',
                fontSize: '0.85rem'
              }}
            />

            {(statusFilter !== 'all' || jobFilter !== 'all' || searchQuery) && (
              <button
                type="button"
                className="adm-btn adm-btn-secondary adm-btn-sm"
                onClick={() => {
                  setStatusFilter('all');
                  setJobFilter('all');
                  setSearchQuery('');
                }}
              >
                Reset Filters
              </button>
            )}
          </div>

          {loadingInquiries ? (
            <div className="state-container">
              <div className="spinner" />
              <div className="state-title">Loading candidate inquiries...</div>
            </div>
          ) : inquiries.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--text-mute)' }}>
              <div style={{ fontSize: '2rem', marginBottom: '10px' }}>📩</div>
              <h3 style={{ margin: '0 0 6px', color: 'var(--ink)' }}>No Candidate Submissions Found</h3>
              <p style={{ margin: 0, fontSize: '0.88rem' }}>
                Incoming applications and &ldquo;Know More&rdquo; career inquiries from <code>/careers</code> will appear here.
              </p>
            </div>
          ) : (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th style={{ width: '58px' }}>Photo</th>
                    <th>Candidate</th>
                    <th>Role / Inquiry Type</th>
                    <th>Contact</th>
                    <th>ID / Aadhaar</th>
                    <th>Resume</th>
                    <th>Status</th>
                    <th>Submitted</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {inquiries.map((inq) => {
                    const id = inq.id || inq._id;
                    const badgeStyle = getStatusBadgeStyle(inq.status);
                    const initials = (inq.full_name || '?')
                      .split(/\s+/)
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((part) => part[0]?.toUpperCase())
                      .join('');
                    return (
                      <tr key={id}>
                        <td>
                          {inq.candidate_photo_url ? (
                            <img
                              src={resolveAssetUrl(inq.candidate_photo_url)}
                              alt={inq.full_name}
                              style={{
                                width: '40px',
                                height: '40px',
                                borderRadius: '50%',
                                objectFit: 'cover',
                                border: '1.5px solid rgba(197, 160, 89, 0.55)',
                                display: 'block'
                              }}
                            />
                          ) : (
                            <span
                              aria-label="No photograph uploaded"
                              style={{
                                width: '40px',
                                height: '40px',
                                borderRadius: '50%',
                                background: '#FBF9F4',
                                border: '1px solid rgba(197, 160, 89, 0.38)',
                                color: '#8A6A1F',
                                fontWeight: 700,
                                fontSize: '0.76rem',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center'
                              }}
                            >
                              {initials}
                            </span>
                          )}
                        </td>
                        <td>
                          <div className="admin-prod-name">{inq.full_name}</div>
                          {inq.application_reference && (
                            <div
                              style={{
                                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                color: '#8A6A1F'
                              }}
                            >
                              {inq.application_reference}
                            </div>
                          )}
                          <div style={{ fontSize: '0.76rem', color: 'var(--text-mute)' }}>
                            📍 {inq.country_city}
                          </div>
                        </td>
                        <td>
                          <div style={{ fontWeight: 600, fontSize: '0.85rem', color: 'var(--ink)' }}>
                            {inq.job_title}
                          </div>
                          {!inq.job_id && (
                            <span style={{ fontSize: '0.72rem', color: 'var(--gold-dark)' }}>General Inquiry</span>
                          )}
                        </td>
                        <td>
                          <div style={{ fontSize: '0.82rem' }}>
                            <a href={`mailto:${inq.email}`} style={{ color: 'var(--gold-dark)' }}>
                              {inq.email}
                            </a>
                          </div>
                          <div style={{ fontSize: '0.78rem', color: 'var(--text-mute)' }}>{inq.phone}</div>
                        </td>
                        <td>
                          {inq.aadhaar_masked ? (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'flex-start' }}>
                              <span
                                style={{
                                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                                  fontSize: '0.76rem',
                                  fontWeight: 600,
                                  padding: '2px 7px',
                                  borderRadius: '6px',
                                  background: '#FBF9F4',
                                  border: '1px solid rgba(197, 160, 89, 0.4)',
                                  color: '#6E5316',
                                  whiteSpace: 'nowrap'
                                }}
                              >
                                {inq.aadhaar_masked}
                              </span>
                              {inq.aadhaar_card_url && (
                                <span style={{ fontSize: '0.7rem', color: '#047857', fontWeight: 600 }}>
                                  🪪 ID Doc Attached
                                </span>
                              )}
                            </div>
                          ) : inq.aadhaar_card_url ? (
                            <span style={{ fontSize: '0.74rem', color: '#047857', fontWeight: 600 }}>
                              🪪 ID Doc Only
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.76rem', color: 'var(--text-mute)' }}>Not provided</span>
                          )}
                        </td>
                        <td>
                          {inq.resume_url ? (
                            <a
                              href={resolveAssetUrl(inq.resume_url)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="adm-btn adm-btn-secondary adm-btn-sm"
                              style={{ padding: '3px 9px', fontSize: '0.74rem', textDecoration: 'none' }}
                            >
                              📄 View CV
                            </a>
                          ) : (
                            <span style={{ fontSize: '0.78rem', color: 'var(--text-mute)' }}>Inquiry Only</span>
                          )}
                        </td>
                        <td>
                          <select
                            aria-label={`Status for ${inq.full_name}`}
                            value={inq.status || 'New'}
                            onChange={(e) => handleStatusChange(id, e.target.value)}
                            style={{
                              padding: '4px 8px',
                              borderRadius: '999px',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              border: `1px solid ${badgeStyle.borderColor || '#ddd'}`,
                              background: badgeStyle.background || '#fff',
                              color: badgeStyle.color || '#333',
                              cursor: 'pointer'
                            }}
                          >
                            {INQUIRY_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td style={{ fontSize: '0.78rem', color: 'var(--text-mute)', whiteSpace: 'nowrap' }}>
                          <div>{formatDate(inq.submitted_at)}</div>
                          {inq.is_edited && (
                            <div
                              title={inq.edited_at ? `Last edited: ${formatDate(inq.edited_at)}` : 'Candidate edited this response'}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                marginTop: '4px',
                                padding: '2px 7px',
                                borderRadius: '999px',
                                background: '#FEF3C7',
                                border: '1px solid #F59E0B',
                                color: '#92400E',
                                fontSize: '0.7rem',
                                fontWeight: 700
                              }}
                            >
                              ✎ Edited{inq.edited_at ? ` · ${formatDate(inq.edited_at)}` : ''}
                            </div>
                          )}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className="adm-btn adm-btn-primary adm-btn-sm"
                              onClick={() => {
                                setSelectedInquiry(inq);
                                setNotifyFeedback(null);
                                setRevealedAadhaar('');
                                setRevealingAadhaar(false);
                              }}
                            >
                              View Details
                            </button>
                            <button
                              type="button"
                              className="adm-btn adm-btn-danger adm-btn-sm"
                              onClick={() => setDeleteTarget({ type: 'inquiry', item: inq })}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          MODAL: CREATE / EDIT JOB OPENING
      ═══════════════════════════════════════════════════════════ */}
      {jobModalOpen && (
        <div className="admin-modal-backdrop" onClick={() => !savingJob && setJobModalOpen(false)}>
          <div
            className="admin-modal-dialog"
            style={{ maxWidth: '680px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <h3>{editingJob ? 'Edit Job Opening' : 'Post New Job Opening'}</h3>
            <form onSubmit={handleSaveJob}>
              <div className="admin-form-grid">
                <div className="admin-field">
                  <label htmlFor="cj-title">Job Title *</label>
                  <input
                    id="cj-title"
                    type="text"
                    required
                    value={jobForm.title}
                    onChange={(e) => setJobForm((prev) => ({ ...prev, title: e.target.value }))}
                    placeholder="e.g., Medical Device Sales Specialist"
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="cj-dept">Department *</label>
                  <input
                    id="cj-dept"
                    type="text"
                    list="career-dept-suggestions"
                    required
                    value={jobForm.department}
                    onChange={(e) => setJobForm((prev) => ({ ...prev, department: e.target.value }))}
                    placeholder="e.g., Sales & Clinical Support"
                  />
                  <datalist id="career-dept-suggestions">
                    {DEPARTMENT_SUGGESTIONS.map((d) => (
                      <option key={d} value={d} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="admin-form-grid">
                <div className="admin-field">
                  <label htmlFor="cj-loc">Location *</label>
                  <input
                    id="cj-loc"
                    type="text"
                    required
                    value={jobForm.location}
                    onChange={(e) => setJobForm((prev) => ({ ...prev, location: e.target.value }))}
                    placeholder="e.g., Chennai, India or Remote / Global"
                  />
                </div>
                <div className="admin-field">
                  <label htmlFor="cj-type">Employment Type *</label>
                  <select
                    id="cj-type"
                    value={jobForm.employment_type}
                    onChange={(e) => setJobForm((prev) => ({ ...prev, employment_type: e.target.value }))}
                  >
                    {EMPLOYMENT_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="admin-form-grid">
                <div className="admin-field">
                  <label htmlFor="cj-exp">Experience Required</label>
                  <input
                    id="cj-exp"
                    type="text"
                    value={jobForm.experience_required}
                    onChange={(e) => setJobForm((prev) => ({ ...prev, experience_required: e.target.value }))}
                    placeholder="e.g., 2–4 Years"
                  />
                </div>
                <div className="admin-field" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', cursor: 'pointer', marginTop: '14px' }}>
                    <input
                      type="checkbox"
                      checked={jobForm.is_active}
                      onChange={(e) => setJobForm((prev) => ({ ...prev, is_active: e.target.checked }))}
                      style={{ width: '18px', height: '18px', accentColor: '#a9822c' }}
                    />
                    Publish immediately (Active on /careers)
                  </label>
                </div>
              </div>

              <div className="admin-field">
                <label htmlFor="cj-summary">Short Card Summary *</label>
                <textarea
                  id="cj-summary"
                  rows={3}
                  required
                  value={jobForm.summary}
                  onChange={(e) => setJobForm((prev) => ({ ...prev, summary: e.target.value }))}
                  placeholder="Brief 1–2 sentence overview displayed on the public job card..."
                />
              </div>

              <div className="admin-field">
                <label htmlFor="cj-resp">Key Responsibilities (One bullet point per line)</label>
                <textarea
                  id="cj-resp"
                  rows={5}
                  value={jobForm.responsibilitiesText}
                  onChange={(e) => setJobForm((prev) => ({ ...prev, responsibilitiesText: e.target.value }))}
                  placeholder={'Build and maintain surgeon and hospital procurement relationships\nProvide clinical product support in operating theatres\nCoordinate inventory planning and timely dispatch'}
                />
              </div>

              <div className="admin-field">
                <label htmlFor="cj-qual">Qualifications &amp; Requirements (One bullet point per line)</label>
                <textarea
                  id="cj-qual"
                  rows={4}
                  value={jobForm.qualificationsText}
                  onChange={(e) => setJobForm((prev) => ({ ...prev, qualificationsText: e.target.value }))}
                  placeholder={'Bachelor’s degree in Life Sciences, Biomedical Engineering, or Pharmacy\n2+ years of surgical consumables or medical device sales experience\nStrong clinical communication and hospital liaison skills'}
                />
              </div>

              <div className="admin-modal-actions">
                <button
                  type="button"
                  className="adm-btn adm-btn-secondary"
                  onClick={() => setJobModalOpen(false)}
                  disabled={savingJob}
                >
                  Cancel
                </button>
                <button type="submit" className="adm-btn adm-btn-primary" disabled={savingJob}>
                  {savingJob ? 'Saving...' : editingJob ? 'Save Changes' : 'Publish Job Opening'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          MODAL: CANDIDATE INQUIRY DETAIL & EMAIL FORWARDING
      ═══════════════════════════════════════════════════════════ */}
      {selectedInquiry && (
        <div className="admin-modal-backdrop" onClick={handleCloseInquiryModal}>
          <div
            className="admin-modal-dialog"
            style={{ maxWidth: '680px', maxHeight: '90vh', overflowY: 'auto' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '12px', marginBottom: '14px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                {selectedInquiry.candidate_photo_url && (
                  <a
                    href={resolveAssetUrl(selectedInquiry.candidate_photo_url)}
                    target="_blank"
                    rel="noopener noreferrer"
                    title="Open full photograph in new tab"
                    style={{ flexShrink: 0 }}
                  >
                    <img
                      src={resolveAssetUrl(selectedInquiry.candidate_photo_url)}
                      alt={`${selectedInquiry.full_name} photograph`}
                      style={{
                        width: '76px',
                        height: '76px',
                        borderRadius: '12px',
                        objectFit: 'cover',
                        border: '2px solid rgba(197, 160, 89, 0.65)',
                        boxShadow: '0 4px 12px rgba(15, 18, 16, 0.1)',
                        display: 'block'
                      }}
                    />
                  </a>
                )}
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em', color: 'var(--gold-dark)' }}>
                      {selectedInquiry.job_title}
                    </span>
                    {selectedInquiry.application_reference && (
                      <span
                        style={{
                          fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: '6px',
                          background: '#FBF9F4',
                          border: '1px solid rgba(197, 160, 89, 0.45)',
                          color: '#6E5316'
                        }}
                      >
                        {selectedInquiry.application_reference}
                      </span>
                    )}
                    {selectedInquiry.is_edited && (
                      <span
                        style={{
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: '999px',
                          background: '#FEF3C7',
                          border: '1px solid #F59E0B',
                          color: '#92400E'
                        }}
                      >
                        ✎ Edited{selectedInquiry.edit_count > 1 ? ` (${selectedInquiry.edit_count}×)` : ''}
                      </span>
                    )}
                  </div>
                  <h3 style={{ margin: '4px 0 0' }}>{selectedInquiry.full_name}</h3>
                  {selectedInquiry.candidate_photo_url && (
                    <a
                      href={resolveAssetUrl(selectedInquiry.candidate_photo_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ fontSize: '0.74rem', color: 'var(--gold-dark)', textDecoration: 'underline' }}
                    >
                      Open full photograph ↗
                    </a>
                  )}
                </div>
              </div>
              <button
                type="button"
                className="adm-btn adm-btn-secondary adm-btn-sm"
                onClick={handleCloseInquiryModal}
              >
                ✕ Close
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
                gap: '12px',
                padding: '14px',
                background: '#FBF9F4',
                borderRadius: '10px',
                border: '1px solid rgba(169, 130, 44, 0.22)',
                marginBottom: '16px',
                fontSize: '0.84rem'
              }}
            >
              <div>
                <strong style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-mute)', textTransform: 'uppercase' }}>Email</strong>
                <a href={`mailto:${selectedInquiry.email}`} style={{ color: 'var(--gold-dark)', fontWeight: 600 }}>
                  {selectedInquiry.email}
                </a>
              </div>
              <div>
                <strong style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-mute)', textTransform: 'uppercase' }}>Phone / WhatsApp</strong>
                <span>{selectedInquiry.phone}</span>
              </div>
              <div>
                <strong style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-mute)', textTransform: 'uppercase' }}>City &amp; Country</strong>
                <span>{selectedInquiry.country_city}</span>
              </div>
              <div>
                <strong style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-mute)', textTransform: 'uppercase' }}>Submitted</strong>
                <span>{formatDate(selectedInquiry.submitted_at)}</span>
                {selectedInquiry.is_edited && selectedInquiry.edited_at && (
                  <div style={{ fontSize: '0.74rem', color: '#92400E', fontWeight: 600, marginTop: '2px' }}>
                    ✎ Last Edited: {formatDate(selectedInquiry.edited_at)}
                  </div>
                )}
              </div>
              {selectedInquiry.linkedin_or_portfolio_url && (
                <div style={{ gridColumn: '1 / -1' }}>
                  <strong style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-mute)', textTransform: 'uppercase' }}>LinkedIn / Portfolio</strong>
                  <a
                    href={selectedInquiry.linkedin_or_portfolio_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: 'var(--gold-dark)', wordBreak: 'break-all' }}
                  >
                    {selectedInquiry.linkedin_or_portfolio_url}
                  </a>
                </div>
              )}
            </div>

            {/* Identity & KYC Verification Summary */}
            <div
              style={{
                padding: '14px',
                background: '#FFFFFF',
                borderRadius: '10px',
                border: '1px solid rgba(197, 160, 89, 0.35)',
                marginBottom: '16px',
                fontSize: '0.84rem'
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: '8px',
                  marginBottom: '10px'
                }}
              >
                <strong style={{ fontSize: '0.74rem', color: 'var(--gold-dark)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  Identity &amp; Aadhaar Verification
                </strong>
                {selectedInquiry.kyc_consent && (
                  <span
                    style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '999px',
                      background: '#ECFDF5',
                      border: '1px solid #6EE7B7',
                      color: '#065F46'
                    }}
                  >
                    ✓ DPDP Recruitment Consent Verified
                  </span>
                )}
              </div>

              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  flexWrap: 'wrap',
                  gap: '10px'
                }}
              >
                <div>
                  <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-mute)', textTransform: 'uppercase' }}>
                    Aadhaar Number
                  </span>
                  {selectedInquiry.aadhaar_masked ? (
                    <span
                      id="admin-detail-aadhaar-value"
                      style={{
                        fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
                        fontSize: '0.94rem',
                        fontWeight: 700,
                        letterSpacing: '0.08em',
                        color: '#1F2937'
                      }}
                    >
                      {revealedAadhaar || selectedInquiry.aadhaar_masked}
                    </span>
                  ) : (
                    <span style={{ color: 'var(--text-mute)', fontSize: '0.82rem' }}>Not provided</span>
                  )}
                </div>

                {selectedInquiry.has_aadhaar_number && (
                  <button
                    type="button"
                    className="adm-btn adm-btn-secondary adm-btn-sm"
                    aria-pressed={Boolean(revealedAadhaar)}
                    onClick={handleToggleRevealAadhaar}
                    disabled={revealingAadhaar}
                  >
                    {revealingAadhaar
                      ? 'Decrypting...'
                      : revealedAadhaar
                        ? '🙈 Hide Number'
                        : '👁 Reveal Full Aadhaar'}
                  </button>
                )}
              </div>
            </div>

            <div style={{ marginBottom: '16px' }}>
              <div style={{ fontSize: '0.76rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em', color: 'var(--text-mute)', marginBottom: '6px' }}>
                Candidate Message / Questions
              </div>
              <div
                style={{
                  padding: '14px 16px',
                  background: '#FFFFFF',
                  border: '1px solid #E5DFD2',
                  borderRadius: '10px',
                  whiteSpace: 'pre-wrap',
                  lineHeight: 1.65,
                  fontSize: '0.9rem'
                }}
              >
                {selectedInquiry.message}
              </div>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', alignItems: 'center', marginBottom: '16px' }}>
              {selectedInquiry.resume_url ? (
                <a
                  href={resolveAssetUrl(selectedInquiry.resume_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={selectedInquiry.resume_filename || undefined}
                  className="adm-btn adm-btn-secondary"
                  style={{ textDecoration: 'none' }}
                >
                  📄 Download / View Resume ({selectedInquiry.resume_filename || 'CV'})
                </a>
              ) : (
                <span style={{ fontSize: '0.82rem', color: 'var(--text-mute)' }}>
                  No resume file attached (role inquiry).
                </span>
              )}

              {selectedInquiry.aadhaar_card_url && (
                <a
                  href={resolveAssetUrl(selectedInquiry.aadhaar_card_url)}
                  target="_blank"
                  rel="noopener noreferrer"
                  download={selectedInquiry.aadhaar_card_filename || undefined}
                  className="adm-btn adm-btn-secondary"
                  style={{ textDecoration: 'none' }}
                >
                  🪪 View / Download ID Card ({selectedInquiry.aadhaar_card_filename || 'ID'})
                </a>
              )}

              <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <label htmlFor="detail-inq-status" style={{ fontSize: '0.78rem', fontWeight: 600 }}>
                  Status:
                </label>
                <select
                  id="detail-inq-status"
                  value={selectedInquiry.status || 'New'}
                  onChange={(e) => handleStatusChange(selectedInquiry.id || selectedInquiry._id, e.target.value)}
                  style={{ padding: '6px 10px', borderRadius: '8px', border: '1px solid #d8d0c0', fontSize: '0.84rem' }}
                >
                  {INQUIRY_STATUSES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {notifyFeedback && (
              <div
                style={{
                  padding: '12px 14px',
                  borderRadius: '10px',
                  background: '#ECFDF5',
                  border: '1px solid #6EE7B7',
                  color: '#065F46',
                  fontSize: '0.83rem',
                  marginBottom: '14px'
                }}
              >
                <div>{notifyFeedback.message}</div>
                {notifyFeedback.mailtoUrl && (
                  <a
                    href={notifyFeedback.mailtoUrl}
                    style={{ display: 'inline-block', marginTop: '6px', color: '#047857', fontWeight: 700 }}
                  >
                    ✉ Open Pre-Filled Email to {notifyFeedback.adminEmail} →
                  </a>
                )}
              </div>
            )}

            <div className="admin-modal-actions" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="adm-btn adm-btn-secondary"
                onClick={() => handleNotifyAdmin(selectedInquiry)}
                disabled={notifyingId === (selectedInquiry.id || selectedInquiry._id)}
              >
                {notifyingId === (selectedInquiry.id || selectedInquiry._id)
                  ? 'Sending Notification...'
                  : `✉ Forward / Notify Admin (${adminEmail})`}
              </button>
              <a
                href={`mailto:${encodeURIComponent(selectedInquiry.email)}?subject=${encodeURIComponent(`Re: ${selectedInquiry.job_title} — Sriyas Healthcare`)}`}
                className="adm-btn adm-btn-primary"
                style={{ textDecoration: 'none' }}
              >
                Reply to Candidate →
              </a>
            </div>
          </div>
        </div>
      )}

      {/* ═══════════════════════════════════════════════════════════
          MODAL: DELETE CONFIRMATION
      ═══════════════════════════════════════════════════════════ */}
      {deleteTarget && (
        <div className="admin-modal-backdrop" onClick={() => setDeleteTarget(null)}>
          <div className="admin-modal-dialog" onClick={(e) => e.stopPropagation()}>
            <h3 style={{ color: 'var(--status-danger)' }}>Confirm Deletion</h3>
            <p>
              Are you sure you want to permanently delete{' '}
              <strong>
                {deleteTarget.type === 'job'
                  ? deleteTarget.item.title
                  : `${deleteTarget.item.full_name} (${deleteTarget.item.job_title})`}
              </strong>
              ?
            </p>
            <div className="admin-modal-actions">
              <button type="button" className="adm-btn adm-btn-secondary" onClick={() => setDeleteTarget(null)}>
                Cancel
              </button>
              <button type="button" className="adm-btn adm-btn-danger" onClick={handleConfirmDelete}>
                Confirm Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`admin-toast ${toast.isError ? 'error' : ''}`} role="status">
          {toast.message}
        </div>
      )}
    </div>
  );
}
