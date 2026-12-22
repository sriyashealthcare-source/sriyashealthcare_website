const ContactInformation = require('../models/ContactInformation');

async function resolveAdminNotificationEmail() {
  if (process.env.CAREER_ADMIN_EMAIL && process.env.CAREER_ADMIN_EMAIL.trim()) {
    return process.env.CAREER_ADMIN_EMAIL.trim();
  }
  try {
    const contactDoc = await ContactInformation.findOne({ singletonKey: 'main_contact_info' }).lean();
    const emails = Array.isArray(contactDoc?.emails) ? contactDoc.emails : [];
    const primary = emails.find((e) => e && e.isPrimary && e.email) || emails.find((e) => e && e.email);
    if (primary?.email) return primary.email.trim();
  } catch (_) {
    // Fallback below
  }
  return 'sriyashealthcare@gmail.com';
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildCareerEmailPayload(inquiry, adminEmail) {
  const roleLabel = inquiry.job_title || 'General Career Inquiry';
  const subject = `[Sriyas Careers] ${roleLabel} — ${inquiry.full_name}`;
  const submittedStr = inquiry.submitted_at
    ? new Date(inquiry.submitted_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    : new Date().toLocaleString('en-IN');

  const textLines = [
    'New Career Application / Role Inquiry — Sriyas Healthcare Pvt. Ltd.',
    '----------------------------------------------------------------',
    `Role / Position: ${roleLabel}`,
    inquiry.application_reference ? `Application Reference: ${inquiry.application_reference}` : null,
    `Candidate Name: ${inquiry.full_name}`,
    `Email: ${inquiry.email}`,
    `Phone / WhatsApp: ${inquiry.phone}`,
    `Location (City & Country): ${inquiry.country_city}`,
    inquiry.linkedin_or_portfolio_url ? `LinkedIn / Portfolio: ${inquiry.linkedin_or_portfolio_url}` : null,
    inquiry.candidate_photo_url ? 'Candidate Photograph: Attached (view in Admin Portal)' : null,
    inquiry.aadhaar_masked ? `Aadhaar (Masked): ${inquiry.aadhaar_masked}` : null,
    inquiry.aadhaar_card_url ? 'ID / Aadhaar Document: Attached (view in Admin Portal)' : null,
    inquiry.resume_url ? `Resume / CV: ${inquiry.resume_url}` : 'Resume / CV: Not attached',
    `Status: ${inquiry.status || 'New'}`,
    `Submitted At: ${submittedStr}`,
    '',
    'Message / Questions:',
    inquiry.message || ''
  ].filter((line) => line !== null);

  const textBody = textLines.join('\n');

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #1f2937; max-width: 640px; margin: 0 auto; border: 1px solid #e5d8b8; border-radius: 12px; overflow: hidden;">
      <div style="background: #141815; color: #fbf9f4; padding: 20px 24px; border-bottom: 2px solid #c5a059;">
        <div style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #d4af37;">Sriyas Healthcare · Careers Portal</div>
        <h2 style="margin: 6px 0 0; font-size: 20px; color: #ffffff;">${escapeHtml(roleLabel)}</h2>
      </div>
      <div style="padding: 22px 24px; background: #ffffff;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
          <tr><td style="padding: 6px 0; color: #6b7280; width: 165px;">Candidate Name</td><td style="padding: 6px 0; font-weight: 600;">${escapeHtml(inquiry.full_name)}</td></tr>
          ${inquiry.application_reference ? `<tr><td style="padding: 6px 0; color: #6b7280;">Application Ref</td><td style="padding: 6px 0; font-weight: 600;">${escapeHtml(inquiry.application_reference)}</td></tr>` : ''}
          <tr><td style="padding: 6px 0; color: #6b7280;">Email</td><td style="padding: 6px 0;"><a href="mailto:${escapeHtml(inquiry.email)}">${escapeHtml(inquiry.email)}</a></td></tr>
          <tr><td style="padding: 6px 0; color: #6b7280;">Phone / WhatsApp</td><td style="padding: 6px 0;">${escapeHtml(inquiry.phone)}</td></tr>
          <tr><td style="padding: 6px 0; color: #6b7280;">City &amp; Country</td><td style="padding: 6px 0;">${escapeHtml(inquiry.country_city)}</td></tr>
          ${inquiry.linkedin_or_portfolio_url ? `<tr><td style="padding: 6px 0; color: #6b7280;">LinkedIn / Portfolio</td><td style="padding: 6px 0;"><a href="${escapeHtml(inquiry.linkedin_or_portfolio_url)}">${escapeHtml(inquiry.linkedin_or_portfolio_url)}</a></td></tr>` : ''}
          ${inquiry.candidate_photo_url ? `<tr><td style="padding: 6px 0; color: #6b7280;">Candidate Photograph</td><td style="padding: 6px 0;">Attached (view in Admin Portal)</td></tr>` : ''}
          ${inquiry.aadhaar_masked ? `<tr><td style="padding: 6px 0; color: #6b7280;">Aadhaar (Masked)</td><td style="padding: 6px 0;">${escapeHtml(inquiry.aadhaar_masked)}</td></tr>` : ''}
          ${inquiry.aadhaar_card_url ? `<tr><td style="padding: 6px 0; color: #6b7280;">ID / Aadhaar Document</td><td style="padding: 6px 0;">Attached (view in Admin Portal)</td></tr>` : ''}
          ${inquiry.resume_url ? `<tr><td style="padding: 6px 0; color: #6b7280;">Resume / CV</td><td style="padding: 6px 0;"><a href="${escapeHtml(inquiry.resume_url)}">${escapeHtml(inquiry.resume_filename || 'Download Resume')}</a></td></tr>` : ''}
          <tr><td style="padding: 6px 0; color: #6b7280;">Submitted</td><td style="padding: 6px 0;">${escapeHtml(submittedStr)}</td></tr>
        </table>
        <div style="margin-top: 18px; padding: 14px 16px; background: #fbf9f4; border-left: 3px solid #c5a059; border-radius: 6px;">
          <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #8a6a1f; margin-bottom: 6px;">Message / Questions</div>
          <div style="white-space: pre-wrap; line-height: 1.6; font-size: 14px;">${escapeHtml(inquiry.message)}</div>
        </div>
      </div>
    </div>
  `;

  const mailtoUrl = `mailto:${encodeURIComponent(adminEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(textBody)}`;

  return { adminEmail, subject, textBody, htmlBody, mailtoUrl };
}

/**
 * Triggers an email notification via Resend API (if RESEND_API_KEY is configured)
 * or logs a structured dashboard alert and returns a ready mailto fallback.
 */
async function sendCareerAdminNotification(inquiry) {
  const adminEmail = await resolveAdminNotificationEmail();
  const payload = buildCareerEmailPayload(inquiry, adminEmail);

  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  const fromAddress = (process.env.CAREER_FROM_EMAIL || 'Sriyas Careers <onboarding@resend.dev>').trim();

  if (resendApiKey) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [adminEmail],
          reply_to: inquiry.email,
          subject: payload.subject,
          html: payload.htmlBody,
          text: payload.textBody
        })
      });

      if (response.ok) {
        const data = await response.json().catch(() => ({}));
        console.log(`[Careers Mailer] Sent admin email alert to ${adminEmail} (id: ${data.id || 'ok'})`);
        return {
          sent: true,
          provider: 'resend',
          adminEmail,
          mailtoUrl: payload.mailtoUrl,
          message: `Notification email sent to ${adminEmail}.`
        };
      }
      const errText = await response.text().catch(() => '');
      console.warn('[Careers Mailer] Resend API returned non-200:', response.status, errText);
    } catch (err) {
      console.warn('[Careers Mailer] Email dispatch error:', err.message);
    }
  }

  console.log(`[Careers Alert] Recorded inquiry for "${inquiry.job_title}" from ${inquiry.full_name} <${inquiry.email}> -> Admin inbox: ${adminEmail}`);
  return {
    sent: false,
    provider: 'dashboard-alert',
    adminEmail,
    mailtoUrl: payload.mailtoUrl,
    message: `Alert logged for ${adminEmail}. Configure RESEND_API_KEY for automatic SMTP/API email delivery, or open your email client directly.`
  };
}

module.exports = {
  resolveAdminNotificationEmail,
  buildCareerEmailPayload,
  sendCareerAdminNotification
};
