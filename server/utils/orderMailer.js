const ContactInformation = require('../models/ContactInformation');

async function resolveOrderAdminEmail() {
  if (process.env.ORDER_ADMIN_EMAIL && process.env.ORDER_ADMIN_EMAIL.trim()) {
    return process.env.ORDER_ADMIN_EMAIL.trim();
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

function buildOrderEmailPayload(order, adminEmail) {
  const ref = order.order_reference || 'SHC-ORD';
  const customer = order.customer || {};
  const items = Array.isArray(order.items) ? order.items : [];
  const createdStr = order.created_at
    ? new Date(order.created_at).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })
    : new Date().toLocaleString('en-IN');

  const subject = `[Sriyas Order Request] ${ref} — ${customer.organization_name || customer.full_name}`;

  const itemLines = items.map((it, idx) => {
    const meta = [it.brand_name, it.category_name, it.subcategory_name].filter(Boolean).join(' · ');
    const codePart = it.product_code ? ` [Ref: ${it.product_code}]` : '';
    return `${idx + 1}. ${it.product_name}${codePart}${meta ? ` (${meta})` : ''} — Qty: ${it.quantity}`;
  });

  const textLines = [
    'New Institutional Product Order Request — Sriyas Healthcare Pvt. Ltd.',
    '====================================================================',
    `Order Reference: ${ref}`,
    `Submitted At: ${createdStr}`,
    `Status: ${order.status || 'New Order'}`,
    '',
    'Customer / Institution Details:',
    `Contact Person: ${customer.full_name || ''}`,
    `Hospital / Institution / Company: ${customer.organization_name || ''}`,
    `Email: ${customer.email || ''}`,
    `Phone / WhatsApp: ${customer.phone || ''}`,
    `Delivery City / Address: ${customer.address_city || ''}`,
    customer.notes ? `Additional Notes: ${customer.notes}` : null,
    '',
    `Requested Products (${order.total_items_count || items.length} items · ${order.total_units_count || 0} total units):`,
    ...itemLines
  ].filter((line) => line !== null);

  const textBody = textLines.join('\n');

  const itemRowsHtml = items
    .map((it, idx) => {
      const catLine = [it.brand_name, it.category_name, it.subcategory_name].filter(Boolean).join(' · ');
      return `
        <tr style="border-bottom: 1px solid #ede5d3;">
          <td style="padding: 10px 8px; color: #6b7280; vertical-align: top;">${idx + 1}</td>
          <td style="padding: 10px 8px; vertical-align: top;">
            <div style="font-weight: 600; color: #141815;">${escapeHtml(it.product_name)}</div>
            ${it.product_code ? `<div style="font-size: 12px; color: #8a6a1f; margin-top: 2px;">Ref / SKU: ${escapeHtml(it.product_code)}</div>` : ''}
            ${catLine ? `<div style="font-size: 12px; color: #6b7280; margin-top: 2px;">${escapeHtml(catLine)}</div>` : ''}
          </td>
          <td style="padding: 10px 8px; text-align: right; font-weight: 700; color: #141815; vertical-align: top; white-space: nowrap;">
            Qty: ${Number(it.quantity) || 1}
          </td>
        </tr>
      `;
    })
    .join('');

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; color: #1f2937; max-width: 680px; margin: 0 auto; border: 1px solid #e5d8b8; border-radius: 12px; overflow: hidden;">
      <div style="background: #141815; color: #fbf9f4; padding: 20px 24px; border-bottom: 2px solid #c5a059;">
        <div style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #d4af37;">Sriyas Healthcare · Product Order Request</div>
        <h2 style="margin: 6px 0 0; font-size: 20px; color: #ffffff;">${escapeHtml(ref)}</h2>
      </div>
      <div style="padding: 22px 24px; background: #ffffff;">
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; margin-bottom: 18px;">
          <tr><td style="padding: 5px 0; color: #6b7280; width: 185px;">Contact Person</td><td style="padding: 5px 0; font-weight: 600;">${escapeHtml(customer.full_name)}</td></tr>
          <tr><td style="padding: 5px 0; color: #6b7280;">Hospital / Institution</td><td style="padding: 5px 0; font-weight: 600;">${escapeHtml(customer.organization_name)}</td></tr>
          <tr><td style="padding: 5px 0; color: #6b7280;">Email</td><td style="padding: 5px 0;"><a href="mailto:${escapeHtml(customer.email)}">${escapeHtml(customer.email)}</a></td></tr>
          <tr><td style="padding: 5px 0; color: #6b7280;">Phone / WhatsApp</td><td style="padding: 5px 0;">${escapeHtml(customer.phone)}</td></tr>
          <tr><td style="padding: 5px 0; color: #6b7280;">Delivery City / Address</td><td style="padding: 5px 0;">${escapeHtml(customer.address_city)}</td></tr>
          <tr><td style="padding: 5px 0; color: #6b7280;">Submitted</td><td style="padding: 5px 0;">${escapeHtml(createdStr)}</td></tr>
        </table>

        ${
          customer.notes
            ? `<div style="margin-bottom: 18px; padding: 12px 14px; background: #fbf9f4; border-left: 3px solid #c5a059; border-radius: 6px;">
                <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #8a6a1f; margin-bottom: 4px;">Special Instructions / Notes</div>
                <div style="white-space: pre-wrap; font-size: 13px; line-height: 1.55;">${escapeHtml(customer.notes)}</div>
              </div>`
            : ''
        }

        <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #8a6a1f; margin-bottom: 8px;">
          Ordered Items (${order.total_items_count || items.length} products · ${order.total_units_count || 0} total units)
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; border-top: 1px solid #d4af37;">
          <thead>
            <tr style="background: #fbf9f4; border-bottom: 1px solid #e5d8b8;">
              <th style="padding: 8px; text-align: left; width: 32px; color: #6b7280; font-size: 12px;">#</th>
              <th style="padding: 8px; text-align: left; color: #6b7280; font-size: 12px;">Product Details</th>
              <th style="padding: 8px; text-align: right; color: #6b7280; font-size: 12px;">Requested Qty</th>
            </tr>
          </thead>
          <tbody>
            ${itemRowsHtml}
          </tbody>
        </table>
      </div>
    </div>
  `;

  const customerSubject = `Order Request Received — ${ref} | Sriyas Healthcare`;
  const customerHtml = `
    <div style="font-family: Arial, sans-serif; color: #1f2937; max-width: 660px; margin: 0 auto; border: 1px solid #e5d8b8; border-radius: 12px; overflow: hidden;">
      <div style="background: #141815; color: #fbf9f4; padding: 20px 24px; border-bottom: 2px solid #c5a059;">
        <div style="font-size: 11px; letter-spacing: 2px; text-transform: uppercase; color: #d4af37;">Sriyas Healthcare Pvt. Ltd.</div>
        <h2 style="margin: 6px 0 0; font-size: 20px; color: #ffffff;">Order Request Confirmed: ${escapeHtml(ref)}</h2>
      </div>
      <div style="padding: 22px 24px; background: #ffffff;">
        <p style="margin: 0 0 14px; line-height: 1.6;">Dear ${escapeHtml(customer.full_name)},</p>
        <p style="margin: 0 0 18px; line-height: 1.6;">
          Thank you for submitting your institutional product order request for <strong>${escapeHtml(customer.organization_name)}</strong>. Our clinical distribution team has received your request and will review availability and dispatch details promptly.
        </p>
        <div style="font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #8a6a1f; margin-bottom: 8px;">
          Order Summary (${order.total_items_count || items.length} products · ${order.total_units_count || 0} total units)
        </div>
        <table style="width: 100%; border-collapse: collapse; font-size: 14px; border-top: 1px solid #d4af37;">
          <tbody>${itemRowsHtml}</tbody>
        </table>
        <p style="margin: 18px 0 0; font-size: 13px; color: #6b7280; line-height: 1.6;">
          Please quote reference <strong>${escapeHtml(ref)}</strong> in any follow-up communication with Sriyas Healthcare (${escapeHtml(adminEmail)}).
        </p>
      </div>
    </div>
  `;

  const mailtoUrl = `mailto:${encodeURIComponent(adminEmail)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(textBody)}`;

  return { adminEmail, subject, textBody, htmlBody, customerSubject, customerHtml, mailtoUrl };
}

async function sendOrderNotifications(order) {
  const adminEmail = await resolveOrderAdminEmail();
  const payload = buildOrderEmailPayload(order, adminEmail);

  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  const fromAddress = (process.env.ORDER_FROM_EMAIL || process.env.CAREER_FROM_EMAIL || 'Sriyas Healthcare Orders <onboarding@resend.dev>').trim();

  let adminSent = false;
  let customerSent = false;

  if (resendApiKey) {
    try {
      const adminRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [adminEmail],
          reply_to: order.customer?.email || undefined,
          subject: payload.subject,
          html: payload.htmlBody,
          text: payload.textBody
        })
      });
      if (adminRes.ok) {
        adminSent = true;
        console.log(`[Orders Mailer] Sent admin order alert ${order.order_reference} to ${adminEmail}`);
      } else {
        const errText = await adminRes.text().catch(() => '');
        console.warn('[Orders Mailer] Resend admin alert non-200:', adminRes.status, errText);
      }
    } catch (err) {
      console.warn('[Orders Mailer] Admin alert dispatch error:', err.message);
    }

    if (order.customer?.email) {
      try {
        const custRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            from: fromAddress,
            to: [order.customer.email],
            reply_to: adminEmail,
            subject: payload.customerSubject,
            html: payload.customerHtml,
            text: payload.textBody
          })
        });
        if (custRes.ok) {
          customerSent = true;
        }
      } catch (err) {
        console.warn('[Orders Mailer] Customer confirmation dispatch error:', err.message);
      }
    }
  } else {
    console.log(
      `[Orders Alert] Recorded order ${order.order_reference} from ${order.customer?.full_name} (${order.customer?.organization_name}) — ${order.total_items_count} products / ${order.total_units_count} units -> Admin inbox: ${adminEmail}`
    );
  }

  return {
    adminSent,
    customerSent,
    adminEmail,
    mailtoUrl: payload.mailtoUrl
  };
}

module.exports = {
  resolveOrderAdminEmail,
  buildOrderEmailPayload,
  sendOrderNotifications
};
