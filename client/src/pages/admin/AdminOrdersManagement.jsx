import React, { useState, useEffect, useCallback, useRef } from 'react';
import { orderService } from '../../services/orderService';
import { resolveAssetUrl } from '../../utils/session';
import '../../styles/cart.css';

const ORDER_STATUSES = [
  'Order Received',
  'Processing & Batch Allocation',
  'Dispatched',
  'Delivered',
  'Cancelled'
];

const STATUS_STYLES = {
  'Order Received': { bg: '#fef4e5', color: '#9a5b00', border: '#f0c782' },
  'Processing & Batch Allocation': { bg: '#f3eefc', color: '#6d28d9', border: '#d8c4fa' },
  Dispatched: { bg: '#e6f7f5', color: '#0f766e', border: '#99e2d8' },
  Delivered: { bg: '#e8f5ee', color: '#1b7a43', border: '#a3dcb9' },
  Cancelled: { bg: '#fdecea', color: '#b03a2e', border: '#f2b8b5' }
};

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateTime(iso) {
  if (!iso) return '—';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (_) {
    return String(iso);
  }
}

function buildWhatsAppHref(phone, orderRef, contactName) {
  const digits = String(phone || '').replace(/[^0-9]/g, '');
  if (!digits) return '';
  const text = `Hello ${contactName || ''}, this is Sriyas Healthcare regarding your institutional order request ${orderRef}.`;
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

/**
 * Opens a clean institutional Packing / Order Slip (strictly Product + Quantity ONLY, zero prices)
 */
function printPackingOrderSlip(order) {
  if (!order || typeof window === 'undefined') return;
  const c = order.customer || {};
  const items = Array.isArray(order.items) ? order.items : [];
  const createdStr = formatDateTime(order.created_at);

  const rowsHtml = items
    .map((item, idx) => {
      const catMeta = [item.brand_name, item.category_name, item.subcategory_name]
        .filter(Boolean)
        .join(' · ');
      return `
        <tr>
          <td class="col-num">${idx + 1}</td>
          <td class="col-prod">
            <div class="prod-name">${escapeHtml(item.product_name)}</div>
            ${item.product_code ? `<div class="prod-code">SKU / Ref: ${escapeHtml(item.product_code)}</div>` : ''}
            ${catMeta ? `<div class="prod-meta">${escapeHtml(catMeta)}</div>` : ''}
          </td>
          <td class="col-qty">${Number(item.quantity) || 1}</td>
          <td class="col-check">☐</td>
        </tr>
      `;
    })
    .join('');

  const slipHtml = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Packing / Order Slip — ${escapeHtml(order.order_reference)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      font-family: 'Segoe UI', Arial, sans-serif;
      color: #141815;
      margin: 0;
      padding: 28px 34px;
      background: #ffffff;
    }
    .slip-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #c5a059;
      padding-bottom: 16px;
      margin-bottom: 20px;
    }
    .brand-eyebrow {
      font-size: 10px;
      letter-spacing: 2px;
      text-transform: uppercase;
      color: #8a6a1f;
      font-weight: 700;
    }
    .brand-title {
      font-family: Georgia, 'Times New Roman', serif;
      font-size: 24px;
      font-weight: 700;
      color: #141815;
      margin: 4px 0 2px;
      letter-spacing: 0.04em;
    }
    .brand-sub {
      font-size: 12px;
      color: #55524a;
    }
    .doc-box {
      text-align: right;
    }
    .doc-label {
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 1.5px;
      color: #8a6a1f;
      font-weight: 700;
    }
    .doc-ref {
      font-size: 18px;
      font-weight: 700;
      margin: 4px 0;
      color: #141815;
    }
    .doc-meta {
      font-size: 12px;
      color: #55524a;
      line-height: 1.5;
    }
    .info-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 18px;
      margin-bottom: 22px;
    }
    .info-card {
      border: 1px solid #e2d6bc;
      border-radius: 8px;
      padding: 12px 14px;
      background: #fdfbf7;
    }
    .info-card h3 {
      margin: 0 0 8px;
      font-size: 11px;
      letter-spacing: 1.2px;
      text-transform: uppercase;
      color: #8a6a1f;
    }
    .info-row {
      font-size: 13px;
      line-height: 1.55;
      margin-bottom: 3px;
    }
    .info-row strong { color: #141815; }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 8px;
      font-size: 13px;
    }
    th {
      background: #f5efe1;
      color: #5c4512;
      font-size: 11px;
      text-transform: uppercase;
      letter-spacing: 0.08em;
      padding: 10px 10px;
      text-align: left;
      border-top: 1px solid #c5a059;
      border-bottom: 1px solid #c5a059;
    }
    td {
      padding: 10px 10px;
      border-bottom: 1px solid #ece5d5;
      vertical-align: top;
    }
    .col-num { width: 38px; color: #6b6862; }
    .col-qty { width: 110px; text-align: right; font-weight: 700; font-size: 14px; }
    .col-check { width: 70px; text-align: center; font-size: 16px; color: #6b6862; }
    th.col-qty { text-align: right; }
    th.col-check { text-align: center; }
    .prod-name { font-weight: 600; color: #141815; }
    .prod-code { font-size: 11.5px; color: #8a6a1f; margin-top: 2px; }
    .prod-meta { font-size: 11.5px; color: #6b6862; margin-top: 2px; }
    .totals-bar {
      display: flex;
      justify-content: flex-end;
      gap: 28px;
      margin-top: 14px;
      padding: 10px 14px;
      background: #fbf9f4;
      border: 1px solid #e2d6bc;
      border-radius: 8px;
      font-size: 13px;
      font-weight: 700;
    }
    .notes-box {
      margin-top: 16px;
      padding: 10px 14px;
      border-left: 3px solid #c5a059;
      background: #fbf9f4;
      font-size: 12.5px;
      line-height: 1.5;
    }
    .sign-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 40px;
      margin-top: 44px;
      padding-top: 10px;
    }
    .sign-line {
      border-top: 1px solid #8a857a;
      padding-top: 6px;
      font-size: 11.5px;
      color: #55524a;
    }
    @media print {
      body { padding: 14px 18px; }
      @page { margin: 12mm; }
    }
  </style>
</head>
<body>
  <div class="slip-header">
    <div>
      <div class="brand-eyebrow">Institutional Medical Supply · Dispatch Slip</div>
      <div class="brand-title">SRIYAS HEALTHCARE PVT LTD</div>
      <div class="brand-sub">Chennai, Tamil Nadu · Empowering Healthcare with Care and Innovation</div>
    </div>
    <div class="doc-box">
      <div class="doc-label">Packing / Order Slip</div>
      <div class="doc-ref">${escapeHtml(order.order_reference)}</div>
      <div class="doc-meta">
        Date: ${escapeHtml(createdStr)}<br/>
        Status: <strong>${escapeHtml(order.status)}</strong>
      </div>
    </div>
  </div>

  <div class="info-grid">
    <div class="info-card">
      <h3>Institution &amp; Contact</h3>
      <div class="info-row"><strong>${escapeHtml(c.organization_name)}</strong></div>
      <div class="info-row">Attn: ${escapeHtml(c.full_name)}</div>
      <div class="info-row">Phone: ${escapeHtml(c.phone)}</div>
      <div class="info-row">Email: ${escapeHtml(c.email)}</div>
    </div>
    <div class="info-card">
      <h3>Delivery Destination</h3>
      <div class="info-row">${escapeHtml(c.address_city)}</div>
      ${c.notes ? `<div class="info-row" style="margin-top: 6px;"><strong>Customer Instructions:</strong> ${escapeHtml(c.notes)}</div>` : ''}
    </div>
  </div>

  <table>
    <thead>
      <tr>
        <th class="col-num">#</th>
        <th>Product Details (Brand / Category / SKU)</th>
        <th class="col-qty">Requested Qty</th>
        <th class="col-check">Packed</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <div class="totals-bar">
    <span>Distinct Products: ${order.total_items_count || items.length}</span>
    <span>Total Units Requested: ${order.total_units_count || 0}</span>
  </div>

  ${
    order.admin_notes
      ? `<div class="notes-box"><strong>Internal Dispatch / Admin Notes:</strong><br/>${escapeHtml(order.admin_notes)}</div>`
      : ''
  }

  <div class="sign-grid">
    <div class="sign-line">Prepared &amp; Verified By (Sriyas Healthcare Dispatch)</div>
    <div class="sign-line">Received By (Hospital / Institution Stamp &amp; Signature)</div>
  </div>
</body>
</html>`;

  const printWin = window.open('', '_blank', 'width=900,height=760');
  if (!printWin) return;
  printWin.document.open();
  printWin.document.write(slipHtml);
  printWin.document.close();
  printWin.focus();
  setTimeout(() => {
    try {
      printWin.print();
    } catch (_) {}
  }, 250);
}

export default function AdminOrdersManagement() {
  const [orders, setOrders] = useState([]);
  const [statusCounts, setStatusCounts] = useState({
    All: 0,
    'Order Received': 0,
    'Processing & Batch Allocation': 0,
    Dispatched: 0,
    Delivered: 0,
    Cancelled: 0
  });
  const [statusFilter, setStatusFilter] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState('');

  // Selected Order Processing Modal state
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [editStatus, setEditStatus] = useState('Order Received');
  const [editTrackingNotes, setEditTrackingNotes] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [savingOrder, setSavingOrder] = useState(false);
  const [copiedField, setCopiedField] = useState('');

  const detailDialogRef = useRef(null);

  const showToast = (msg) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3400);
  };

  const fetchOrders = useCallback(async () => {
    try {
      setLoading(true);
      setError('');
      const res = await orderService.getAdminOrders({
        status: statusFilter !== 'All' ? statusFilter : undefined,
        q: searchQuery.trim() || undefined
      });
      if (res?.success) {
        setOrders(res.orders || []);
        if (res.statusCounts) setStatusCounts(res.statusCounts);
      }
    } catch (err) {
      setError(err?.response?.data?.message || 'Unable to load order requests right now.');
    } finally {
      setLoading(false);
    }
  }, [statusFilter, searchQuery]);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchOrders();
    }, 180);
    return () => clearTimeout(timer);
  }, [fetchOrders]);

  // Sync native <dialog> for Order Processing Modal
  useEffect(() => {
    const dialog = detailDialogRef.current;
    if (!dialog) return;

    if (selectedOrder) {
      if (!dialog.open) {
        try {
          dialog.showModal();
        } catch (_) {}
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [selectedOrder]);

  useEffect(() => {
    const dialog = detailDialogRef.current;
    if (!dialog) return undefined;

    const onClose = () => {
      dialog.returnValue = '';
      setSelectedOrder(null);
    };
    dialog.addEventListener('close', onClose);

    let cleanupFallback = null;
    if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      const onDown = (e) => {
        pressedOutside = isOutside(e);
      };
      const onUp = (e) => {
        if (pressedOutside && isOutside(e) && dialog.open) dialog.close();
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      cleanupFallback = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', onClose);
      if (cleanupFallback) cleanupFallback();
    };
  }, []);

  const notifySidebarBadge = () => {
    window.dispatchEvent(new CustomEvent('sriyas:orders-updated'));
  };

  const openOrderModal = (order) => {
    setSelectedOrder(order);
    setEditStatus(order.status || 'Order Received');
    setEditTrackingNotes(order.tracking_notes || '');
    setEditNotes(order.admin_notes || '');
  };

  const closeOrderModal = () => {
    setSelectedOrder(null);
  };

  const handleSaveOrderChanges = async () => {
    if (!selectedOrder || savingOrder) return;
    try {
      setSavingOrder(true);
      const res = await orderService.updateAdminOrder(selectedOrder.id, {
        status: editStatus,
        tracking_notes: editTrackingNotes,
        admin_notes: editNotes
      });
      if (res?.success && res.order) {
        setSelectedOrder(res.order);
        await fetchOrders();
        notifySidebarBadge();
        showToast(`Order ${res.order.order_reference} updated (${res.order.status}).`);
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to update order.');
    } finally {
      setSavingOrder(false);
    }
  };

  const handleQuickStatusChange = async (order, nextStatus) => {
    try {
      const res = await orderService.updateAdminOrder(order.id, { status: nextStatus });
      if (res?.success) {
        await fetchOrders();
        notifySidebarBadge();
        showToast(`${order.order_reference} marked as ${nextStatus}.`);
      }
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to update status.');
    }
  };

  const handleDeleteOrder = async (order) => {
    if (!window.confirm(`Delete order request ${order.order_reference} from ${order.customer?.organization_name}?`)) {
      return;
    }
    try {
      await orderService.deleteAdminOrder(order.id);
      if (selectedOrder?.id === order.id) setSelectedOrder(null);
      await fetchOrders();
      notifySidebarBadge();
      showToast(`Deleted order ${order.order_reference}.`);
    } catch (err) {
      showToast(err?.response?.data?.message || 'Failed to delete order.');
    }
  };

  const handleCopy = async (label, value) => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(label);
      setTimeout(() => setCopiedField(''), 1800);
    } catch (_) {}
  };

  return (
    <div className="admin-page-content" style={{ padding: '4px 0 36px' }}>
      {/* Top Header */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '16px', marginBottom: '22px' }}>
        <div>
          <h2 style={{ fontFamily: 'var(--font-heading)', fontSize: '1.9rem', margin: '0 0 6px', color: '#141815' }}>
            Institutional Product Order Requests
          </h2>
          <p style={{ margin: 0, color: '#5e5a52', fontSize: '0.9rem' }}>
            Review incoming hospital &amp; institutional product lists (Product + Quantity only — zero pricing), update dispatch status, and print packing slips.
          </p>
        </div>

        <button
          type="button"
          className="admin-btn-secondary"
          onClick={fetchOrders}
          style={{ padding: '10px 16px', borderRadius: '10px', cursor: 'pointer' }}
        >
          ↻ Refresh Orders
        </button>
      </div>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          style={{
            marginBottom: '16px',
            padding: '12px 16px',
            borderRadius: '10px',
            background: '#e8f5ee',
            color: '#1b7a43',
            border: '1px solid #a3dcb9',
            fontWeight: 600,
            fontSize: '0.88rem'
          }}
        >
          ✓ {toast}
        </div>
      )}

      {/* KPI Strip */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: '14px', marginBottom: '22px' }}>
        <div className="admin-card" style={{ padding: '18px 20px', borderRadius: '14px', background: '#fff', border: '1px solid rgba(197,160,89,0.28)' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#8a6a1f' }}>
            Order Received
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: '#9a5b00', marginTop: '6px' }}>
            {statusCounts['Order Received'] || 0}
          </div>
          <div style={{ fontSize: '0.76rem', color: '#6b6862' }}>Awaiting initial review</div>
        </div>

        <div className="admin-card" style={{ padding: '18px 20px', borderRadius: '14px', background: '#fff', border: '1px solid rgba(197,160,89,0.28)' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#8a6a1f' }}>
            Processing &amp; Batch Allocation
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: '#6d28d9', marginTop: '6px' }}>
            {statusCounts['Processing & Batch Allocation'] || 0}
          </div>
          <div style={{ fontSize: '0.76rem', color: '#6b6862' }}>Active fulfillment queue</div>
        </div>

        <div className="admin-card" style={{ padding: '18px 20px', borderRadius: '14px', background: '#fff', border: '1px solid rgba(197,160,89,0.28)' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#8a6a1f' }}>
            Dispatched &amp; Delivered
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: '#1b7a43', marginTop: '6px' }}>
            {(statusCounts.Dispatched || 0) + (statusCounts.Delivered || 0)}
          </div>
          <div style={{ fontSize: '0.76rem', color: '#6b6862' }}>Shipped or delivered</div>
        </div>

        <div className="admin-card" style={{ padding: '18px 20px', borderRadius: '14px', background: '#fff', border: '1px solid rgba(197,160,89,0.28)' }}>
          <div style={{ fontSize: '0.72rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#8a6a1f' }}>
            Total Orders Logged
          </div>
          <div style={{ fontSize: '2rem', fontWeight: 700, color: '#141815', marginTop: '6px' }}>
            {statusCounts.All || 0}
          </div>
          <div style={{ fontSize: '0.76rem', color: '#6b6862' }}>All institutional requests</div>
        </div>
      </div>

      {/* Main Table Card */}
      <div className="admin-card" style={{ background: '#ffffff', borderRadius: '16px', border: '1px solid rgba(197,160,89,0.28)', padding: '20px' }}>
        {/* Status Filter Pills */}
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginBottom: '14px' }} role="group" aria-label="Filter orders by status">
          {['All', ...ORDER_STATUSES].map((st) => {
            const active = statusFilter === st;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setStatusFilter(st)}
                style={{
                  padding: '7px 13px',
                  borderRadius: '999px',
                  border: active ? '1px solid #a9822c' : '1px solid #e2d9c5',
                  background: active ? 'linear-gradient(135deg, #c5a059 0%, #9a7424 100%)' : '#fbf9f4',
                  color: active ? '#ffffff' : '#3a3730',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {st} ({statusCounts[st] || 0})
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div style={{ marginBottom: '18px' }}>
          <input
            type="search"
            id="admin-orders-search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by Order Reference (SHC-ORD-...), Contact Name, Hospital / Institution, City, or Product..."
            aria-label="Search orders"
            style={{
              width: '100%',
              padding: '11px 14px',
              borderRadius: '10px',
              border: '1px solid rgba(197,160,89,0.42)',
              fontSize: '0.9rem',
              background: '#ffffff'
            }}
          />
        </div>

        {error && (
          <div style={{ padding: '12px 14px', borderRadius: '10px', background: '#fdecea', color: '#b03a2e', marginBottom: '14px' }}>
            {error}
          </div>
        )}

        {loading ? (
          <div style={{ padding: '44px 16px', textAlign: 'center', color: '#6b6862' }}>
            Loading institutional order requests...
          </div>
        ) : orders.length === 0 ? (
          <div style={{ padding: '48px 16px', textAlign: 'center', color: '#6b6862' }}>
            <div style={{ fontSize: '2rem', marginBottom: '8px' }}>📋</div>
            <div style={{ fontWeight: 700, color: '#141815', marginBottom: '4px' }}>
              No Order Requests Found
            </div>
            <div style={{ fontSize: '0.86rem' }}>
              {statusFilter !== 'All' || searchQuery
                ? 'Try clearing your status filter or search query.'
                : 'Customer order lists submitted from the public catalogue will appear here immediately.'}
            </div>
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
              <thead>
                <tr style={{ borderBottom: '1.5px solid #e7decb', textAlign: 'left', color: '#6b6862', fontSize: '0.73rem', textTransform: 'uppercase', letterSpacing: '0.07em' }}>
                  <th style={{ padding: '10px 10px' }}>Order Ref &amp; Date</th>
                  <th style={{ padding: '10px 10px' }}>Hospital / Contact</th>
                  <th style={{ padding: '10px 10px' }}>Delivery City</th>
                  <th style={{ padding: '10px 10px' }}>Order Volume</th>
                  <th style={{ padding: '10px 10px' }}>Status</th>
                  <th style={{ padding: '10px 10px', textAlign: 'right' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((ord) => {
                  const stStyle = STATUS_STYLES[ord.status] || STATUS_STYLES['Order Received'];
                  return (
                    <tr
                      key={ord.id}
                      style={{ borderBottom: '1px solid #f0eadc', cursor: 'pointer' }}
                      onClick={() => openOrderModal(ord)}
                    >
                      <td style={{ padding: '14px 10px', verticalAlign: 'top' }}>
                        <div style={{ fontWeight: 700, color: '#8a6a1f', letterSpacing: '0.03em' }}>
                          {ord.order_reference}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#6b6862', marginTop: '3px' }}>
                          {formatDateTime(ord.created_at)}
                        </div>
                      </td>

                      <td style={{ padding: '14px 10px', verticalAlign: 'top' }}>
                        <div style={{ fontWeight: 700, color: '#141815' }}>
                          {ord.customer?.organization_name}
                        </div>
                        <div style={{ fontSize: '0.8rem', color: '#4f4b44', marginTop: '2px' }}>
                          {ord.customer?.full_name} · {ord.customer?.phone}
                        </div>
                      </td>

                      <td style={{ padding: '14px 10px', verticalAlign: 'top', color: '#4f4b44' }}>
                        {ord.customer?.address_city}
                      </td>

                      <td style={{ padding: '14px 10px', verticalAlign: 'top' }}>
                        <div style={{ fontWeight: 700, color: '#141815' }}>
                          {ord.total_items_count} {ord.total_items_count === 1 ? 'Product' : 'Products'}
                        </div>
                        <div style={{ fontSize: '0.76rem', color: '#6b6862' }}>
                          {ord.total_units_count} total {ord.total_units_count === 1 ? 'unit' : 'units'}
                        </div>
                      </td>

                      <td
                        style={{ padding: '14px 10px', verticalAlign: 'top' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          aria-label={`Change status for ${ord.order_reference}`}
                          value={ord.status}
                          onChange={(e) => handleQuickStatusChange(ord, e.target.value)}
                          style={{
                            padding: '5px 10px',
                            borderRadius: '999px',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            background: stStyle.bg,
                            color: stStyle.color,
                            border: `1px solid ${stStyle.border}`,
                            cursor: 'pointer'
                          }}
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {st}
                            </option>
                          ))}
                        </select>
                      </td>

                      <td
                        style={{ padding: '14px 10px', verticalAlign: 'top', textAlign: 'right', whiteSpace: 'nowrap' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => openOrderModal(ord)}
                            style={{
                              padding: '7px 12px',
                              borderRadius: '8px',
                              border: 'none',
                              background: 'linear-gradient(135deg, #c5a059 0%, #9a7424 100%)',
                              color: '#ffffff',
                              fontWeight: 600,
                              fontSize: '0.78rem',
                              cursor: 'pointer'
                            }}
                          >
                            Process
                          </button>
                          <button
                            type="button"
                            onClick={() => printPackingOrderSlip(ord)}
                            title="Print Packing / Order Slip"
                            style={{
                              padding: '7px 10px',
                              borderRadius: '8px',
                              border: '1px solid rgba(197,160,89,0.5)',
                              background: '#fbf9f4',
                              color: '#7c5c19',
                              fontWeight: 600,
                              fontSize: '0.78rem',
                              cursor: 'pointer'
                            }}
                          >
                            🖨 Slip
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteOrder(ord)}
                            title="Delete order"
                            style={{
                              padding: '7px 10px',
                              borderRadius: '8px',
                              border: '1px solid rgba(192,57,43,0.28)',
                              background: '#fff5f5',
                              color: '#c0392b',
                              fontWeight: 600,
                              fontSize: '0.78rem',
                              cursor: 'pointer'
                            }}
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

      {/* Native <dialog> Order Processing Detail Modal */}
      <dialog
        ref={detailDialogRef}
        id="admin-order-detail-modal"
        className="cart-drawer-dialog"
        closedby="any"
        aria-labelledby="admin-order-modal-title"
        style={{ width: 'min(760px, 96vw)', margin: 'auto', height: 'auto', maxHeight: '90dvh', borderRadius: '18px', border: '1px solid rgba(197,160,89,0.45)' }}
      >
        {selectedOrder && (
          <div className="cart-drawer-shell">
            <header className="cart-drawer-header">
              <div>
                <div className="cart-drawer-eyebrow">Order Processing · No Pricing</div>
                <h1 id="admin-order-modal-title" className="cart-drawer-title">
                  {selectedOrder.order_reference}
                </h1>
                <p className="cart-drawer-subtitle">
                  Submitted {formatDateTime(selectedOrder.created_at)} · {selectedOrder.total_items_count} {selectedOrder.total_items_count === 1 ? 'Product' : 'Products'} · {selectedOrder.total_units_count} Total {selectedOrder.total_units_count === 1 ? 'Unit' : 'Units'}
                </p>
              </div>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <button
                  type="button"
                  onClick={() => printPackingOrderSlip({ ...selectedOrder, status: editStatus, admin_notes: editNotes })}
                  style={{
                    padding: '9px 14px',
                    borderRadius: '10px',
                    border: '1px solid rgba(197,160,89,0.55)',
                    background: '#fbf7ee',
                    color: '#7c5c19',
                    fontWeight: 600,
                    fontSize: '0.82rem',
                    cursor: 'pointer'
                  }}
                >
                  🖨 Print Packing / Order Slip
                </button>
                <button
                  type="button"
                  className="cart-drawer-close-btn"
                  onClick={closeOrderModal}
                  aria-label="Close Order Details"
                >
                  ✕
                </button>
              </div>
            </header>

            <div className="cart-drawer-body">
              {/* Customer & Hospital Details */}
              <div style={{ background: '#ffffff', border: '1px solid rgba(197,160,89,0.32)', borderRadius: '14px', padding: '16px', marginBottom: '16px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '10px' }}>
                  <div style={{ fontSize: '0.74rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#8a6a1f' }}>
                    Customer &amp; Institution Details
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                    <a
                      href={`mailto:${selectedOrder.customer?.email}?subject=${encodeURIComponent(`Regarding Order Request ${selectedOrder.order_reference} — Sriyas Healthcare`)}`}
                      style={{ padding: '5px 10px', borderRadius: '8px', background: '#fbf7ee', border: '1px solid #dfd2b5', color: '#7c5c19', fontSize: '0.76rem', fontWeight: 600, textDecoration: 'none' }}
                    >
                      ✉ Email
                    </a>
                    <a
                      href={`tel:${selectedOrder.customer?.phone}`}
                      style={{ padding: '5px 10px', borderRadius: '8px', background: '#fbf7ee', border: '1px solid #dfd2b5', color: '#7c5c19', fontSize: '0.76rem', fontWeight: 600, textDecoration: 'none' }}
                    >
                      📞 Call
                    </a>
                    {buildWhatsAppHref(selectedOrder.customer?.phone, selectedOrder.order_reference, selectedOrder.customer?.full_name) && (
                      <a
                        href={buildWhatsAppHref(selectedOrder.customer?.phone, selectedOrder.order_reference, selectedOrder.customer?.full_name)}
                        target="_blank"
                        rel="noreferrer"
                        style={{ padding: '5px 10px', borderRadius: '8px', background: '#e8f5ee', border: '1px solid #a3dcb9', color: '#1b7a43', fontSize: '0.76rem', fontWeight: 600, textDecoration: 'none' }}
                      >
                        💬 WhatsApp
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => handleCopy('ref', selectedOrder.order_reference)}
                      style={{ padding: '5px 10px', borderRadius: '8px', background: '#fff', border: '1px solid #dfd2b5', color: '#4f4b44', fontSize: '0.76rem', fontWeight: 600, cursor: 'pointer' }}
                    >
                      {copiedField === 'ref' ? 'Copied ✓' : 'Copy Ref'}
                    </button>
                  </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px', fontSize: '0.86rem' }}>
                  <div>
                    <span style={{ color: '#6b6862', fontSize: '0.75rem', display: 'block' }}>Hospital / Institution</span>
                    <strong>{selectedOrder.customer?.organization_name}</strong>
                  </div>
                  <div>
                    <span style={{ color: '#6b6862', fontSize: '0.75rem', display: 'block' }}>Contact Person</span>
                    <strong>{selectedOrder.customer?.full_name}</strong>
                  </div>
                  <div>
                    <span style={{ color: '#6b6862', fontSize: '0.75rem', display: 'block' }}>Email Address</span>
                    <span>{selectedOrder.customer?.email}</span>
                  </div>
                  <div>
                    <span style={{ color: '#6b6862', fontSize: '0.75rem', display: 'block' }}>Phone / WhatsApp</span>
                    <span>{selectedOrder.customer?.phone}</span>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <span style={{ color: '#6b6862', fontSize: '0.75rem', display: 'block' }}>Delivery City &amp; Address</span>
                    <span>{selectedOrder.customer?.address_city}</span>
                  </div>
                  {selectedOrder.customer?.notes && (
                    <div style={{ gridColumn: '1 / -1', background: '#fbf9f4', padding: '10px 12px', borderRadius: '8px', borderLeft: '3px solid #c5a059' }}>
                      <span style={{ color: '#8a6a1f', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', display: 'block', marginBottom: '3px' }}>
                        Customer Special Instructions
                      </span>
                      <div style={{ whiteSpace: 'pre-wrap' }}>{selectedOrder.customer.notes}</div>
                    </div>
                  )}
                </div>
              </div>

              {/* Itemized Products & Quantities Table (Strictly NO Pricing) */}
              <div style={{ background: '#ffffff', border: '1px solid rgba(197,160,89,0.32)', borderRadius: '14px', overflow: 'hidden', marginBottom: '16px' }}>
                <div style={{ padding: '10px 16px', background: '#f8f3e7', borderBottom: '1px solid rgba(197,160,89,0.25)', display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem', fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase', color: '#8a6a1f' }}>
                  <span>Ordered Products</span>
                  <span>
                    {selectedOrder.total_items_count} {selectedOrder.total_items_count === 1 ? 'Product' : 'Products'} · {selectedOrder.total_units_count} {selectedOrder.total_units_count === 1 ? 'Unit' : 'Units'}
                  </span>
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.85rem' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid #ede5d3', textAlign: 'left', color: '#6b6862', fontSize: '0.72rem', textTransform: 'uppercase' }}>
                      <th style={{ padding: '10px 14px', width: '58px' }}>Image</th>
                      <th style={{ padding: '10px 10px' }}>Product &amp; Brand / Category</th>
                      <th style={{ padding: '10px 14px', textAlign: 'right', width: '120px' }}>Requested Qty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(selectedOrder.items || []).map((item, idx) => {
                      const imgSrc = item.image_url ? resolveAssetUrl(item.image_url) : '';
                      const meta = [item.brand_name, item.category_name, item.subcategory_name].filter(Boolean).join(' · ');
                      return (
                        <tr key={`${item.product_id}-${idx}`} style={{ borderBottom: '1px solid #f4efe3' }}>
                          <td style={{ padding: '10px 14px' }}>
                            <div style={{ width: '44px', height: '44px', borderRadius: '8px', background: '#fbf9f4', border: '1px solid #ede5d3', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: '2px' }}>
                              {imgSrc ? (
                                <img src={imgSrc} alt={item.product_name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                              ) : (
                                <span>📦</span>
                              )}
                            </div>
                          </td>
                          <td style={{ padding: '10px 10px' }}>
                            <div style={{ fontWeight: 600, color: '#141815' }}>{item.product_name}</div>
                            {item.product_code && (
                              <div style={{ fontSize: '0.74rem', color: '#8a6a1f' }}>SKU / Ref: {item.product_code}</div>
                            )}
                            {meta && <div style={{ fontSize: '0.75rem', color: '#6b6862' }}>{meta}</div>}
                          </td>
                          <td style={{ padding: '10px 14px', textAlign: 'right' }}>
                            <span style={{ display: 'inline-block', padding: '4px 12px', borderRadius: '999px', background: '#fbf7ee', border: '1px solid rgba(197,160,89,0.45)', fontWeight: 700, color: '#7c5c19' }}>
                              Qty: {item.quantity}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Status Workflow & Internal Admin Notes */}
              <div style={{ background: '#ffffff', border: '1px solid rgba(197,160,89,0.32)', borderRadius: '14px', padding: '16px' }}>
                <div style={{ fontSize: '0.74rem', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#8a6a1f', marginBottom: '12px' }}>
                  Processing Status &amp; Internal Dispatch Notes
                </div>

                <div style={{ display: 'grid', gap: '12px' }}>
                  <div>
                    <label htmlFor="admin-order-status-select" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '5px' }}>
                      Order Status
                    </label>
                    <select
                      id="admin-order-status-select"
                      className="cart-select"
                      value={editStatus}
                      onChange={(e) => setEditStatus(e.target.value)}
                    >
                      {ORDER_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="admin-order-tracking-notes-input" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '5px' }}>
                      Buyer Tracking / Dispatch Note <span style={{ color: '#0f766e', fontWeight: 500 }}>(Visible on Customer /my-orders Tracker)</span>
                    </label>
                    <textarea
                      id="admin-order-tracking-notes-input"
                      rows={2}
                      className="cart-textarea"
                      placeholder="e.g., Dispatched via BlueDart AWB #12345678 · Estimated delivery: Tomorrow 2 PM · Batch #LOT2026A"
                      value={editTrackingNotes}
                      onChange={(e) => setEditTrackingNotes(e.target.value)}
                    />
                  </div>

                  <div>
                    <label htmlFor="admin-order-notes-input" style={{ display: 'block', fontSize: '0.8rem', fontWeight: 600, marginBottom: '5px' }}>
                      Internal Admin Notes (Private to Sriyas Staff)
                    </label>
                    <textarea
                      id="admin-order-notes-input"
                      rows={3}
                      className="cart-textarea"
                      placeholder="e.g., Dispatched via BlueDart AWB #12345678, batch #LOT2026A confirmed with hospital procurement..."
                      value={editNotes}
                      onChange={(e) => setEditNotes(e.target.value)}
                    />
                  </div>
                </div>
              </div>
            </div>

            <footer className="cart-drawer-footer" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
              <button
                type="button"
                className="cart-btn-secondary"
                onClick={closeOrderModal}
              >
                Close
              </button>
              <button
                type="button"
                id="admin-order-save-btn"
                className="cart-btn-primary"
                disabled={savingOrder}
                onClick={handleSaveOrderChanges}
              >
                {savingOrder ? 'Saving...' : 'Save Order Update'}
              </button>
            </footer>
          </div>
        )}
      </dialog>
    </div>
  );
}
