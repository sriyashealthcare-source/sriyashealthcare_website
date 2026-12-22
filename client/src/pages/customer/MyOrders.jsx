import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { orderService } from '../../services/orderService';
import GoogleSignInButton from '../../components/auth/GoogleSignInButton';
import SeoHead from '../../components/common/SeoHead';
import { resolveAssetUrl } from '../../utils/session';
import '../../styles/myOrders.css';

const TRACKER_STEPS = [
  {
    key: 'Order Received',
    stepNumber: 1,
    title: 'Order Received',
    caption: 'Request logged with Sriyas Healthcare'
  },
  {
    key: 'Processing & Batch Allocation',
    stepNumber: 2,
    title: 'Processing & Batch Allocation',
    caption: 'Stock & lot verification underway'
  },
  {
    key: 'Dispatched',
    stepNumber: 3,
    title: 'Dispatched',
    caption: 'Handed over to medical logistics'
  },
  {
    key: 'Delivered',
    stepNumber: 4,
    title: 'Delivered',
    caption: 'Received by hospital / buyer'
  }
];

function getStepIndex(status) {
  const s = String(status || '').trim();
  if (s === 'Delivered' || s === 'Completed') return 3;
  if (s === 'Dispatched') return 2;
  if (s === 'Processing & Batch Allocation' || s === 'Under Review' || s === 'Confirmed / Processing') return 1;
  if (s === 'Cancelled') return -1;
  return 0; // Order Received / New Order
}

function formatOrderDate(iso) {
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

export default function MyOrders() {
  const {
    customer,
    isCustomerAuthenticated,
    loadingCustomer,
    signOutCustomer
  } = useCustomerAuth();

  const [orders, setOrders] = useState([]);
  const [loadingOrders, setLoadingOrders] = useState(false);
  const [ordersError, setOrdersError] = useState('');

  useEffect(() => {
    document.title = 'My Orders & Live Status Tracker | Sriyas Healthcare Pvt Ltd';
  }, []);

  const fetchMyOrders = useCallback(async () => {
    if (!isCustomerAuthenticated) {
      setOrders([]);
      return;
    }
    try {
      setLoadingOrders(true);
      setOrdersError('');
      const res = await orderService.getMyOrders();
      if (res?.success) {
        setOrders(Array.isArray(res.orders) ? res.orders : []);
      } else {
        setOrdersError(res?.message || 'Unable to load your orders right now.');
      }
    } catch (err) {
      setOrdersError(
        err?.response?.data?.message ||
          'Unable to load your order history right now. Please refresh.'
      );
    } finally {
      setLoadingOrders(false);
    }
  }, [isCustomerAuthenticated]);

  useEffect(() => {
    if (isCustomerAuthenticated) {
      fetchMyOrders();
    }
  }, [isCustomerAuthenticated, fetchMyOrders]);

  const initials = (customer?.name || customer?.email || 'B')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  return (
    <>
      <SeoHead
        title="My Orders & Live Status Tracker | Sriyas Healthcare Pvt Ltd"
        description="Track your institutional surgical and medical supply orders placed with Sriyas Healthcare Private Limited."
        canonicalPath="/my-orders"
        ogType="website"
      />

      <section className="my-orders-page" aria-label="Buyer Order History and Live Status Tracker">
        <div className="my-orders-container">
          <nav className="partner-breadcrumbs" aria-label="Breadcrumbs" style={{ marginBottom: '20px' }}>
            <Link to="/" className="breadcrumb-link">Home</Link>
            <span className="breadcrumb-sep">/</span>
            <Link to="/products" className="breadcrumb-link">Products Directory</Link>
            <span className="breadcrumb-sep">/</span>
            <span className="breadcrumb-current">My Orders</span>
          </nav>

          {/* Header */}
          <header className="my-orders-header">
            <div className="my-orders-eyebrow">INSTITUTIONAL BUYER PORTAL</div>
            <h1 className="my-orders-title">My Orders &amp; Live Status Tracker</h1>
            <p className="my-orders-subtitle">
              Track hospital and institutional surgical product requests linked to your verified Google email address.
            </p>
            <div className="gold-accent-line" />
          </header>

          {/* Loading session */}
          {loadingCustomer ? (
            <div className="my-orders-state-card">
              <div className="spinner" />
              <p>Checking your buyer session...</p>
            </div>
          ) : !isCustomerAuthenticated ? (
            /* Sign-In Prompt Card */
            <div className="my-orders-signin-card" id="my-orders-signin-card">
              <div className="my-orders-signin-badge">Google OAuth 2.0 Verified Access</div>
              <h2>Sign in to Track Your Orders</h2>
              <p>
                Sign in with the Gmail or Google Workspace account you used when placing your
                institutional order request to view real-time status updates, batch allocation progress,
                and dispatch notes.
              </p>

              <div className="my-orders-signin-cta-wrap">
                <GoogleSignInButton label="Sign in with Google" />
              </div>

              <div className="my-orders-signin-footnote">
                Placed an order as a guest earlier? Sign in with the exact same email address and your
                past orders will appear automatically.
              </div>

              <div style={{ marginTop: '20px' }}>
                <Link to="/products" className="my-orders-browse-link">
                  ← Browse Surgical &amp; Medical Products
                </Link>
              </div>
            </div>
          ) : (
            /* Signed-in Buyer Dashboard */
            <div className="my-orders-authenticated-wrap">
              {/* Buyer Profile Banner */}
              <div className="my-orders-profile-bar" id="buyer-profile-bar">
                <div className="my-orders-profile-left">
                  {customer.picture ? (
                    <img
                      src={customer.picture}
                      alt={customer.name || 'Buyer profile'}
                      className="my-orders-avatar"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <div className="my-orders-avatar-fallback" aria-hidden="true">
                      {initials}
                    </div>
                  )}
                  <div>
                    <div className="my-orders-profile-name-row">
                      <strong>{customer.name}</strong>
                      <span className="my-orders-verified-pill">✓ Google Verified</span>
                    </div>
                    <div className="my-orders-profile-email">{customer.email}</div>
                  </div>
                </div>

                <div className="my-orders-profile-actions">
                  <button
                    type="button"
                    className="my-orders-btn-outline"
                    onClick={fetchMyOrders}
                    disabled={loadingOrders}
                  >
                    {loadingOrders ? 'Refreshing...' : '↻ Refresh Status'}
                  </button>
                  <Link to="/products" className="my-orders-btn-gold">
                    + New Order
                  </Link>
                  <button
                    type="button"
                    id="buyer-signout-btn"
                    className="my-orders-btn-signout"
                    onClick={signOutCustomer}
                  >
                    Sign Out
                  </button>
                </div>
              </div>

              {ordersError && (
                <div className="my-orders-alert-error" role="alert">
                  {ordersError}
                </div>
              )}

              {loadingOrders && orders.length === 0 ? (
                <div className="my-orders-state-card">
                  <div className="spinner" />
                  <p>Loading your institutional orders...</p>
                </div>
              ) : orders.length === 0 ? (
                <div className="my-orders-state-card" id="my-orders-empty-state">
                  <div className="my-orders-empty-icon" aria-hidden="true">📦</div>
                  <h2>No Orders Linked to {customer.email} Yet</h2>
                  <p>
                    Orders submitted while signed in—or previous guest orders placed using{' '}
                    <strong>{customer.email}</strong>—will appear here with live 4-step fulfillment tracking.
                  </p>
                  <Link to="/products" className="my-orders-btn-gold" style={{ marginTop: '10px' }}>
                    Explore Partner Products →
                  </Link>
                </div>
              ) : (
                <div className="my-orders-list" role="list" aria-label="Your submitted orders">
                  {orders.map((order) => {
                    const stepIdx = getStepIndex(order.status);
                    const isCancelled = stepIdx === -1;
                    const progressPercent = isCancelled
                      ? 0
                      : Math.round((stepIdx / (TRACKER_STEPS.length - 1)) * 100);

                    return (
                      <article
                        key={order.id || order.order_reference}
                        className="my-order-card"
                        role="listitem"
                      >
                        {/* Order Top Summary Header */}
                        <div className="my-order-card-head">
                          <div>
                            <div className="my-order-ref-row">
                              <span className="my-order-ref-badge">{order.order_reference}</span>
                              <span
                                className={`my-order-status-pill ${
                                  isCancelled
                                    ? 'is-cancelled'
                                    : stepIdx === 3
                                    ? 'is-delivered'
                                    : stepIdx === 2
                                    ? 'is-dispatched'
                                    : 'is-active'
                                }`}
                              >
                                {order.status}
                              </span>
                            </div>
                            <h2 className="my-order-org">
                              {order.customer?.organization_name || 'Institutional Order'}
                            </h2>
                            <div className="my-order-meta">
                              <span>Placed on {formatOrderDate(order.created_at)}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {order.total_items_count}{' '}
                                {order.total_items_count === 1 ? 'Product' : 'Products'} ({order.total_units_count}{' '}
                                {order.total_units_count === 1 ? 'Unit' : 'Units'})
                              </span>
                              {order.customer?.address_city && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>📍 {order.customer.address_city}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </div>

                        {/* Visual 4-Step Order Progress Tracker */}
                        {isCancelled ? (
                          <div className="my-order-cancelled-banner" role="status">
                            <strong>Order Cancelled:</strong> Please contact our Chennai distribution desk if you need assistance or wish to place a revised request.
                          </div>
                        ) : (
                          <div className="my-order-tracker" aria-label={`Order progress: ${order.status}`}>
                            <div className="my-order-tracker-track" aria-hidden="true">
                              <div
                                className="my-order-tracker-fill"
                                style={{ width: `${progressPercent}%` }}
                              />
                            </div>
                            <ol className="my-order-tracker-steps">
                              {TRACKER_STEPS.map((step, idx) => {
                                const isDone = idx < stepIdx || (idx === stepIdx && stepIdx === 3);
                                const isCurrent = idx === stepIdx && stepIdx < 3;
                                return (
                                  <li
                                    key={step.key}
                                    className={`my-order-step ${isDone ? 'is-done' : ''} ${isCurrent ? 'is-current' : ''}`}
                                    aria-current={idx === stepIdx ? 'step' : undefined}
                                  >
                                    <span className="my-order-step-dot" aria-hidden="true">
                                      {isDone ? '✓' : step.stepNumber}
                                    </span>
                                    <span className="my-order-step-title">{step.title}</span>
                                    <span className="my-order-step-caption">{step.caption}</span>
                                  </li>
                                );
                              })}
                            </ol>
                          </div>
                        )}

                        {/* Dispatch / Courier Tracking Notes from Admin */}
                        {order.tracking_notes && (
                          <div className="my-order-tracking-note">
                            <div className="my-order-tracking-note-label">
                              🚚 Dispatch &amp; Tracking Update
                            </div>
                            <div className="my-order-tracking-note-body">{order.tracking_notes}</div>
                          </div>
                        )}

                        {/* Itemized Surgical Products & Quantities (Strictly ZERO Pricing) */}
                        <div className="my-order-items-box">
                          <div className="my-order-items-head">
                            <span>Itemized Surgical Products</span>
                            <span>Requested Quantity</span>
                          </div>
                          <ul className="my-order-items-list">
                            {(order.items || []).map((item, idx) => {
                              const thumb = item.image_url ? resolveAssetUrl(item.image_url) : '';
                              const meta = [item.brand_name, item.category_name, item.subcategory_name]
                                .filter(Boolean)
                                .join(' · ');
                              return (
                                <li key={`${item.product_id}-${idx}`} className="my-order-item-row">
                                  <div className="my-order-item-left">
                                    <div className="my-order-item-thumb">
                                      {thumb ? (
                                        <img src={thumb} alt={item.product_name} loading="lazy" />
                                      ) : (
                                        <span aria-hidden="true">📦</span>
                                      )}
                                    </div>
                                    <div>
                                      <div className="my-order-item-name">{item.product_name}</div>
                                      {item.product_code && (
                                        <div className="my-order-item-code">Ref: {item.product_code}</div>
                                      )}
                                      {meta && <div className="my-order-item-meta">{meta}</div>}
                                    </div>
                                  </div>
                                  <span className="my-order-item-qty">Qty: {item.quantity}</span>
                                </li>
                              );
                            })}
                          </ul>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </section>
    </>
  );
}
