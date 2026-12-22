import React, { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useCart } from '../../context/CartContext';
import { useCustomerAuth } from '../../context/CustomerAuthContext';
import { orderService } from '../../services/orderService';
import GoogleSignInButton from '../auth/GoogleSignInButton';
import '../../styles/cart.css';
import '../../styles/myOrders.css';

const COUNTRY_CODES = [
  { code: '+91', label: '🇮🇳 +91 (India)' },
  { code: '+971', label: '🇦🇪 +971 (UAE)' },
  { code: '+966', label: '🇸🇦 +966 (Saudi Arabia)' },
  { code: '+65', label: '🇸🇬 +65 (Singapore)' },
  { code: '+60', label: '🇲🇾 +60 (Malaysia)' },
  { code: '+44', label: '🇬🇧 +44 (UK)' },
  { code: '+1', label: '🇺🇸 +1 (US / Canada)' },
  { code: '+49', label: '🇩🇪 +49 (Germany)' },
  { code: '+33', label: '🇫🇷 +33 (France)' },
  { code: '+61', label: '🇦🇺 +61 (Australia)' },
  { code: '+94', label: '🇱🇰 +94 (Sri Lanka)' },
  { code: '+977', label: '🇳🇵 +977 (Nepal)' },
  { code: '+880', label: '🇧🇩 +880 (Bangladesh)' },
  { code: 'other', label: 'Other Country Code' }
];

const INITIAL_FORM = {
  full_name: '',
  organization_name: '',
  email: '',
  country_code: '+91',
  custom_country_code: '',
  phone_number: '',
  address_city: '',
  notes: ''
};

export default function CartDrawer() {
  const location = useLocation();
  const navigate = useNavigate();
  const { customer, isCustomerAuthenticated, signOutCustomer } = useCustomerAuth();
  const {
    items,
    totalItemsCount,
    totalUnitsCount,
    isDrawerOpen,
    drawerStep,
    setDrawerStep,
    lastSubmittedOrder,
    setLastSubmittedOrder,
    pulseCount,
    openDrawer,
    closeDrawer,
    incrementItem,
    decrementItem,
    updateQuantity,
    removeItem,
    clearCart
  } = useCart();

  const dialogRef = useRef(null);
  const fullNameRef = useRef(null);
  const orgRef = useRef(null);
  const emailRef = useRef(null);
  const phoneRef = useRef(null);
  const addressRef = useRef(null);

  const [form, setForm] = useState(INITIAL_FORM);
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [copiedRef, setCopiedRef] = useState(false);
  const [badgeBumping, setBadgeBumping] = useState(false);

  // Subtle badge bump animation when items are added
  useEffect(() => {
    if (pulseCount === 0) return undefined;
    setBadgeBumping(true);
    const t = setTimeout(() => setBadgeBumping(false), 380);
    return () => clearTimeout(t);
  }, [pulseCount]);

  // Auto-fill verified buyer Name & Email whenever signed in with Google
  useEffect(() => {
    if (!customer) return;
    setForm((prev) => ({
      ...prev,
      full_name: prev.full_name.trim() ? prev.full_name : (customer.name || ''),
      email: customer.email || prev.email
    }));
    setFieldErrors((prev) => ({
      ...prev,
      email: '',
      ...(customer.name ? { full_name: '' } : {})
    }));
  }, [customer]);

  // Sync React isDrawerOpen state with native <dialog>.showModal() / .close()
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isDrawerOpen) {
      if (!dialog.open) {
        try {
          dialog.showModal();
        } catch (_) {
          // Already open
        }
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isDrawerOpen]);

  // Listen for native dialog close (Esc, back gesture, closedby="any", or button)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;

    const handleClose = () => {
      dialog.returnValue = '';
      closeDrawer();
    };
    dialog.addEventListener('close', handleClose);

    // Progressive enhancement light-dismiss fallback when closedby="any" is unsupported (e.g. Safari)
    let cleanupFallback = null;
    if (typeof HTMLDialogElement !== 'undefined' && !('closedBy' in HTMLDialogElement.prototype)) {
      const isOutside = (e) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      const onPointerDown = (e) => {
        pressedOutside = isOutside(e);
      };
      const onPointerUp = (e) => {
        if (pressedOutside && isOutside(e) && dialog.open) {
          dialog.close();
        }
        pressedOutside = false;
      };
      dialog.addEventListener('pointerdown', onPointerDown);
      dialog.addEventListener('pointerup', onPointerUp);
      cleanupFallback = () => {
        dialog.removeEventListener('pointerdown', onPointerDown);
        dialog.removeEventListener('pointerup', onPointerUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      if (cleanupFallback) cleanupFallback();
    };
  }, [closeDrawer]);

  // Strictly show floating Order List button & drawer ONLY on Products and Contact routes
  const pathname = location.pathname || '/';
  const isOrderCartVisibleRoute =
    pathname === '/products' ||
    pathname.startsWith('/products/') ||
    pathname === '/product' ||
    pathname.startsWith('/product/') ||
    pathname === '/contact' ||
    pathname === '/contact/';

  if (!isOrderCartVisibleRoute) {
    return null;
  }

  const validateField = (name, value) => {
    const val = String(value || '').trim();
    switch (name) {
      case 'full_name':
        return val.length >= 2 ? '' : 'Please enter the contact person full name.';
      case 'organization_name':
        return val.length >= 2 ? '' : 'Please enter your hospital, clinic, institution, or company name.';
      case 'email':
        return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val) ? '' : 'Please enter a valid email address.';
      case 'phone_number':
        return val.replace(/[^0-9]/g, '').length >= 6 ? '' : 'Please enter a valid phone or WhatsApp number.';
      case 'address_city':
        return val.length >= 3 ? '' : 'Please enter your delivery city, state, or address.';
      default:
        return '';
    }
  };

  const handleInputChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (fieldErrors[field]) {
      setFieldErrors((prev) => ({ ...prev, [field]: '' }));
    }
    if (submitError) setSubmitError('');
  };

  const handleFieldBlur = (field, value) => {
    const err = validateField(field, value);
    if (err) {
      setFieldErrors((prev) => ({ ...prev, [field]: err }));
    }
  };

  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const nextErrors = {
      full_name: validateField('full_name', form.full_name),
      organization_name: validateField('organization_name', form.organization_name),
      email: validateField('email', form.email),
      phone_number: validateField('phone_number', form.phone_number),
      address_city: validateField('address_city', form.address_city)
    };

    const firstInvalidKey = Object.keys(nextErrors).find((k) => Boolean(nextErrors[k]));
    if (firstInvalidKey) {
      setFieldErrors(nextErrors);
      const refMap = {
        full_name: fullNameRef,
        organization_name: orgRef,
        email: emailRef,
        phone_number: phoneRef,
        address_city: addressRef
      };
      refMap[firstInvalidKey]?.current?.focus();
      return;
    }

    if (items.length === 0) {
      setSubmitError('Your order list is empty. Please add at least one product.');
      return;
    }

    const dialCode =
      form.country_code === 'other'
        ? (form.custom_country_code.trim().startsWith('+')
            ? form.custom_country_code.trim()
            : `+${form.custom_country_code.trim().replace(/^\+/, '')}`)
        : form.country_code;

    const fullPhone = `${dialCode ? `${dialCode} ` : ''}${form.phone_number.trim()}`.trim();

    try {
      setSubmitting(true);
      setSubmitError('');
      const response = await orderService.submitOrder({
        customer: {
          full_name: form.full_name.trim(),
          organization_name: form.organization_name.trim(),
          email: form.email.trim(),
          phone: fullPhone,
          address_city: form.address_city.trim(),
          notes: form.notes.trim()
        },
        items: items.map((it) => ({
          product_id: it.product_id,
          product_name: it.product_name,
          product_code: it.product_code,
          brand_name: it.brand_name,
          category_name: it.category_name,
          subcategory_name: it.subcategory_name,
          image_url: it.image_url,
          quantity: it.quantity
        }))
      });

      if (!response?.success || !response?.order) {
        throw new Error(response?.message || 'Unable to submit order request right now.');
      }

      setLastSubmittedOrder(response.order);
      clearCart();
      setForm({
        ...INITIAL_FORM,
        full_name: customer?.name || '',
        email: customer?.email || ''
      });
      setFieldErrors({});
      setDrawerStep('confirmed');
    } catch (err) {
      setSubmitError(
        err?.response?.data?.message ||
          err?.message ||
          'We could not submit your order request at this moment. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleBrowseProducts = () => {
    closeDrawer();
    navigate('/products');
  };

  const handleOpenMyOrders = () => {
    closeDrawer();
    navigate('/my-orders');
  };

  const handleCopyOrderRef = async () => {
    if (!lastSubmittedOrder?.order_reference) return;
    try {
      await navigator.clipboard.writeText(lastSubmittedOrder.order_reference);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 2000);
    } catch (_) {
      // Ignore clipboard permission errors
    }
  };

  const drawerHeading =
    drawerStep === 'submit'
      ? 'Submit Order Request'
      : drawerStep === 'confirmed'
      ? 'Order Request Confirmed'
      : 'Order List';

  return (
    <>
      {/* Floating My Orders & Order List Triggers (Strictly on /products/* and /contact ONLY) */}
      <div className="floating-cart-anchor">
        <Link
          to="/my-orders"
          id="floating-my-orders-btn"
          className="floating-my-orders-pill"
          aria-label="Track My Orders"
          title="My Orders & Status Tracker"
        >
          <span aria-hidden="true">📋</span>
          <span>My Orders</span>
        </Link>

        <button
          type="button"
          id="floating-order-cart-btn"
          className={`floating-cart-pill ${isDrawerOpen ? 'is-active' : ''} ${totalUnitsCount > 0 ? 'has-items' : ''}`}
          onClick={() => openDrawer('cart')}
          aria-label={`Open Order List (${totalItemsCount} products, ${totalUnitsCount} total units)`}
          title="Order List / Cart"
        >
          <span className="floating-cart-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="9" cy="21" r="1" />
              <circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
          </span>
          <span className="floating-cart-label">Order List</span>
          <span
            className={`floating-cart-badge ${badgeBumping ? 'is-bumping' : ''}`}
            aria-live="polite"
            id="floating-cart-count-badge"
          >
            {totalUnitsCount}
          </span>
        </button>
      </div>

      {/* Native <dialog> Slide-Over Cart & Order Submission Drawer */}
      <dialog
        ref={dialogRef}
        id="sriyas-cart-drawer"
        className="cart-drawer-dialog"
        closedby="any"
        aria-labelledby="cart-drawer-title"
      >
        <div className="cart-drawer-shell">
          {/* Drawer Header */}
          <header className="cart-drawer-header">
            <div className="cart-drawer-header-text">
              <div className="cart-drawer-eyebrow">Sriyas Healthcare · Institutional Supply</div>
              <h1 id="cart-drawer-title" className="cart-drawer-title">
                {drawerHeading}
              </h1>
              {drawerStep === 'cart' && (
                <p className="cart-drawer-subtitle">
                  {totalItemsCount === 0
                    ? 'Add surgical & clinical products to request institutional supply.'
                    : `${totalItemsCount} ${totalItemsCount === 1 ? 'Product' : 'Products'} · ${totalUnitsCount} Total ${totalUnitsCount === 1 ? 'Unit' : 'Units'}`}
                </p>
              )}
              {drawerStep === 'submit' && (
                <p className="cart-drawer-subtitle">
                  Share your hospital or institutional contact details to dispatch this order request.
                </p>
              )}
            </div>

            <button
              type="button"
              className="cart-drawer-close-btn"
              onClick={closeDrawer}
              aria-label="Close Order List Drawer"
              title="Close"
              id="cart-drawer-close-btn"
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </header>

          {/* STEP 1: CART ITEMS REVIEW */}
          {drawerStep === 'cart' && (
            <>
              <div className="cart-drawer-body">
                {/* Buyer Google Sign-In / Signed-In Bar */}
                <div className="cart-buyer-auth-bar">
                  {isCustomerAuthenticated && customer ? (
                    <div className="cart-buyer-signed-in">
                      <div className="cart-buyer-signed-in-info">
                        {customer.picture ? (
                          <img
                            src={customer.picture}
                            alt={customer.name}
                            className="cart-buyer-avatar"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span className="cart-buyer-avatar-fallback" aria-hidden="true">
                            {(customer.name || customer.email || 'B')[0].toUpperCase()}
                          </span>
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div className="cart-buyer-name">{customer.name}</div>
                          <div className="cart-buyer-email">{customer.email}</div>
                        </div>
                      </div>
                      <div className="cart-buyer-signed-in-actions">
                        <button
                          type="button"
                          id="cart-view-my-orders-btn"
                          className="cart-buyer-orders-btn"
                          onClick={handleOpenMyOrders}
                        >
                          View My Orders →
                        </button>
                        <button
                          type="button"
                          className="cart-buyer-signout-link"
                          onClick={signOutCustomer}
                        >
                          Sign out
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="cart-buyer-signin-prompt">
                      <div className="cart-buyer-signin-text">
                        <strong>Track your orders live</strong>
                        <span>Sign in with Google to auto-fill details &amp; track orders, or continue as guest.</span>
                      </div>
                      <GoogleSignInButton compact label="Sign in with Google" />
                    </div>
                  )}
                </div>

                {items.length === 0 ? (
                  <div className="cart-empty-state">
                    <div className="cart-empty-icon" aria-hidden="true">
                      <svg width="42" height="42" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="9" cy="21" r="1" />
                        <circle cx="20" cy="21" r="1" />
                        <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
                      </svg>
                    </div>
                    <h2 className="cart-empty-title">Your Order List is Empty</h2>
                    <p className="cart-empty-desc">
                      Browse our global medical device partners and add products with your required quantities to submit an institutional order request.
                    </p>
                    <button
                      type="button"
                      className="cart-btn-primary"
                      onClick={handleBrowseProducts}
                    >
                      Browse Products →
                    </button>
                  </div>
                ) : (
                  <ul className="cart-items-list" aria-label="Selected products">
                    {items.map((item) => {
                      const metaLine = [item.brand_name, item.category_name, item.subcategory_name]
                        .filter(Boolean)
                        .join(' · ');

                      return (
                        <li key={item.product_id} className="cart-item-row">
                          <div className="cart-item-thumb">
                            {item.image_url ? (
                              <img src={item.image_url} alt={item.product_name} loading="lazy" />
                            ) : (
                              <span className="cart-item-thumb-fallback" aria-hidden="true">📦</span>
                            )}
                          </div>

                          <div className="cart-item-info">
                            {metaLine && <div className="cart-item-meta">{metaLine}</div>}
                            <div className="cart-item-name">{item.product_name}</div>
                            {item.product_code && (
                              <div className="cart-item-code">Ref: {item.product_code}</div>
                            )}

                            <div className="cart-item-controls">
                              <div className="cart-qty-stepper" role="group" aria-label={`Quantity for ${item.product_name}`}>
                                <button
                                  type="button"
                                  className="cart-qty-btn"
                                  onClick={() => decrementItem(item.product_id)}
                                  aria-label={`Decrease quantity for ${item.product_name}`}
                                >
                                  −
                                </button>
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  pattern="[0-9]*"
                                  className="cart-qty-input"
                                  aria-label={`Quantity of ${item.product_name}`}
                                  value={item.quantity}
                                  onChange={(e) => {
                                    const digits = e.target.value.replace(/[^0-9]/g, '');
                                    if (digits) updateQuantity(item.product_id, parseInt(digits, 10));
                                  }}
                                />
                                <button
                                  type="button"
                                  className="cart-qty-btn"
                                  onClick={() => incrementItem(item.product_id)}
                                  aria-label={`Increase quantity for ${item.product_name}`}
                                >
                                  +
                                </button>
                              </div>

                              <button
                                type="button"
                                className="cart-remove-btn"
                                onClick={() => removeItem(item.product_id)}
                                aria-label={`Remove ${item.product_name} from order list`}
                                title="Remove item"
                              >
                                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                                  <polyline points="3 6 5 6 21 6" />
                                  <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
                                  <path d="M10 11v6M14 11v6" />
                                  <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
                                </svg>
                              </button>
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {items.length > 0 && (
                <footer className="cart-drawer-footer">
                  <div className="cart-summary-bar">
                    <div>
                      <div className="cart-summary-primary">
                        {totalItemsCount} {totalItemsCount === 1 ? 'Product' : 'Products'} · {totalUnitsCount} Total {totalUnitsCount === 1 ? 'Unit' : 'Units'}
                      </div>
                      <div className="cart-summary-note">
                        Institutional order request — no online payment required.
                      </div>
                    </div>
                    <button
                      type="button"
                      className="cart-clear-link"
                      onClick={clearCart}
                    >
                      Clear List
                    </button>
                  </div>

                  <button
                    type="button"
                    id="cart-proceed-submit-btn"
                    className="cart-btn-primary cart-btn-full"
                    onClick={() => {
                      setSubmitError('');
                      setDrawerStep('submit');
                    }}
                  >
                    Proceed to Submit Order →
                  </button>
                </footer>
              )}
            </>
          )}

          {/* STEP 2: CUSTOMER DETAILS & ORDER SUBMISSION FORM */}
          {drawerStep === 'submit' && (
            <form
              method="POST"
              action="/api/orders"
              aria-labelledby="cart-drawer-title"
              onSubmit={handleSubmitOrder}
              noValidate
              className="cart-submit-form-shell"
            >
              <div className="cart-drawer-body">
                <button
                  type="button"
                  className="cart-back-step-btn"
                  onClick={() => setDrawerStep('cart')}
                >
                  ← Edit Order List ({totalItemsCount} {totalItemsCount === 1 ? 'product' : 'products'})
                </button>

                {submitError && (
                  <div className="cart-alert cart-alert--error" role="alert" aria-live="assertive">
                    {submitError}
                  </div>
                )}

                {!isCustomerAuthenticated && (
                  <div className="cart-buyer-auth-bar" style={{ marginBottom: '16px' }}>
                    <div className="cart-buyer-signin-prompt">
                      <div className="cart-buyer-signin-text">
                        <strong>Sign in with Google (Optional)</strong>
                        <span>Auto-fill your verified email to track this order live on My Orders.</span>
                      </div>
                      <GoogleSignInButton compact label="Sign in with Google" />
                    </div>
                  </div>
                )}

                <div className="cart-form-fields">
                  <div className="cart-field">
                    <label htmlFor="order-full-name">
                      Full Name / Contact Person <span className="cart-req-star" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={fullNameRef}
                      id="order-full-name"
                      name="full_name"
                      type="text"
                      className="cart-input"
                      autoComplete="name"
                      enterKeyHint="next"
                      placeholder="e.g., Dr. Karthik Subramanian"
                      value={form.full_name}
                      onChange={(e) => handleInputChange('full_name', e.target.value)}
                      onBlur={(e) => handleFieldBlur('full_name', e.target.value)}
                      required
                      aria-invalid={fieldErrors.full_name ? 'true' : 'false'}
                      aria-describedby={fieldErrors.full_name ? 'err-order-name' : undefined}
                    />
                    {fieldErrors.full_name && (
                      <span id="err-order-name" className="cart-field-error">{fieldErrors.full_name}</span>
                    )}
                  </div>

                  <div className="cart-field">
                    <label htmlFor="order-organization">
                      Hospital / Clinic / Institution / Company Name <span className="cart-req-star" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={orgRef}
                      id="order-organization"
                      name="organization_name"
                      type="text"
                      className="cart-input"
                      autoComplete="organization"
                      enterKeyHint="next"
                      placeholder="e.g., Apollo Specialty Hospital, Chennai"
                      value={form.organization_name}
                      onChange={(e) => handleInputChange('organization_name', e.target.value)}
                      onBlur={(e) => handleFieldBlur('organization_name', e.target.value)}
                      required
                      aria-invalid={fieldErrors.organization_name ? 'true' : 'false'}
                      aria-describedby={fieldErrors.organization_name ? 'err-order-org' : undefined}
                    />
                    {fieldErrors.organization_name && (
                      <span id="err-order-org" className="cart-field-error">{fieldErrors.organization_name}</span>
                    )}
                  </div>

                  <div className="cart-field">
                    <label htmlFor="order-email">
                      Email Address <span className="cart-req-star" aria-hidden="true">*</span>
                      {isCustomerAuthenticated && (
                        <span className="cart-verified-email-badge">✓ Verified via Google</span>
                      )}
                    </label>
                    <input
                      ref={emailRef}
                      id="order-email"
                      name="email"
                      type="email"
                      className={`cart-input ${isCustomerAuthenticated ? 'is-readonly-verified' : ''}`}
                      autoComplete="email"
                      autoCorrect="off"
                      autoCapitalize="none"
                      spellCheck={false}
                      enterKeyHint="next"
                      placeholder="procurement@hospital.org"
                      value={isCustomerAuthenticated && customer?.email ? customer.email : form.email}
                      readOnly={Boolean(isCustomerAuthenticated && customer?.email)}
                      onChange={(e) => {
                        if (isCustomerAuthenticated) return;
                        handleInputChange('email', e.target.value);
                      }}
                      onBlur={(e) => handleFieldBlur('email', e.target.value)}
                      required
                      aria-invalid={fieldErrors.email ? 'true' : 'false'}
                      aria-describedby={fieldErrors.email ? 'err-order-email' : undefined}
                    />
                    {fieldErrors.email && (
                      <span id="err-order-email" className="cart-field-error">{fieldErrors.email}</span>
                    )}
                  </div>

                  <div className="cart-field">
                    <label htmlFor="order-phone">
                      Phone / WhatsApp Number <span className="cart-req-star" aria-hidden="true">*</span>
                    </label>
                    <div className="cart-phone-row">
                      <select
                        id="order-country-code"
                        name="country_code"
                        aria-label="Country dialing code"
                        className="cart-select"
                        value={form.country_code}
                        onChange={(e) => handleInputChange('country_code', e.target.value)}
                      >
                        {COUNTRY_CODES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <input
                        ref={phoneRef}
                        id="order-phone"
                        name="phone"
                        type="tel"
                        inputMode="tel"
                        className="cart-input"
                        autoComplete="tel-national"
                        enterKeyHint="next"
                        placeholder="98401 23456"
                        value={form.phone_number}
                        onChange={(e) => handleInputChange('phone_number', e.target.value)}
                        onBlur={(e) => handleFieldBlur('phone_number', e.target.value)}
                        required
                        aria-invalid={fieldErrors.phone_number ? 'true' : 'false'}
                        aria-describedby={fieldErrors.phone_number ? 'err-order-phone' : undefined}
                      />
                    </div>
                    {form.country_code === 'other' && (
                      <input
                        type="text"
                        className="cart-input"
                        style={{ marginTop: '6px' }}
                        aria-label="Custom country code"
                        placeholder="Enter country code (e.g., +31)"
                        value={form.custom_country_code}
                        onChange={(e) => handleInputChange('custom_country_code', e.target.value)}
                      />
                    )}
                    {fieldErrors.phone_number && (
                      <span id="err-order-phone" className="cart-field-error">{fieldErrors.phone_number}</span>
                    )}
                  </div>

                  <div className="cart-field">
                    <label htmlFor="order-address">
                      Delivery City &amp; State / Address <span className="cart-req-star" aria-hidden="true">*</span>
                    </label>
                    <input
                      ref={addressRef}
                      id="order-address"
                      name="address_city"
                      type="text"
                      className="cart-input"
                      autoComplete="street-address"
                      enterKeyHint="next"
                      placeholder="e.g., Greams Road, Chennai, Tamil Nadu"
                      value={form.address_city}
                      onChange={(e) => handleInputChange('address_city', e.target.value)}
                      onBlur={(e) => handleFieldBlur('address_city', e.target.value)}
                      required
                      aria-invalid={fieldErrors.address_city ? 'true' : 'false'}
                      aria-describedby={fieldErrors.address_city ? 'err-order-address' : undefined}
                    />
                    {fieldErrors.address_city && (
                      <span id="err-order-address" className="cart-field-error">{fieldErrors.address_city}</span>
                    )}
                  </div>

                  <div className="cart-field">
                    <label htmlFor="order-notes">
                      Additional Notes / Special Instructions <span className="cart-optional-tag">(Optional)</span>
                    </label>
                    <textarea
                      id="order-notes"
                      name="notes"
                      rows={3}
                      className="cart-textarea"
                      placeholder="Preferred delivery timeline, OT batch requirements, or specific SKU sizes..."
                      value={form.notes}
                      onChange={(e) => handleInputChange('notes', e.target.value)}
                    />
                  </div>
                </div>

                {/* Read-Only Product + Quantity Review Box (Strictly NO Pricing) */}
                <div className="cart-review-box" aria-label="Order items review">
                  <div className="cart-review-header">
                    <span>Order Summary</span>
                    <span>{totalItemsCount} {totalItemsCount === 1 ? 'Product' : 'Products'} · {totalUnitsCount} {totalUnitsCount === 1 ? 'Unit' : 'Units'}</span>
                  </div>
                  <ul className="cart-review-list">
                    {items.map((item) => (
                      <li key={item.product_id} className="cart-review-item">
                        <div className="cart-review-item-main">
                          <span className="cart-review-item-name">{item.product_name}</span>
                          {(item.brand_name || item.category_name) && (
                            <span className="cart-review-item-sub">
                              {[item.brand_name, item.category_name].filter(Boolean).join(' · ')}
                              {item.product_code ? ` · Ref: ${item.product_code}` : ''}
                            </span>
                          )}
                        </div>
                        <span className="cart-review-item-qty">Qty: {item.quantity}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <footer className="cart-drawer-footer">
                <button
                  type="submit"
                  id="cart-submit-order-btn"
                  className="cart-btn-primary cart-btn-full"
                  disabled={submitting}
                >
                  {submitting ? 'Submitting Order Request...' : 'Submit Order Request'}
                </button>
              </footer>
            </form>
          )}

          {/* STEP 3: ORDER CONFIRMATION SCREEN */}
          {drawerStep === 'confirmed' && lastSubmittedOrder && (
            <>
              <div className="cart-drawer-body">
                <div className="cart-confirm-card" role="status" aria-live="polite">
                  <div className="cart-confirm-check" aria-hidden="true">✓</div>
                  <h2 className="cart-confirm-title">Order Request Received</h2>
                  <p className="cart-confirm-desc">
                    Thank you, <strong>{lastSubmittedOrder.customer?.full_name}</strong>. Our institutional distribution team at Sriyas Healthcare has received your order request for{' '}
                    <strong>{lastSubmittedOrder.customer?.organization_name}</strong>.
                  </p>

                  <div className="cart-confirm-ref-box">
                    <span className="cart-confirm-ref-label">Order Reference ID</span>
                    <div className="cart-confirm-ref-row">
                      <strong id="confirmed-order-reference" className="cart-confirm-ref-value">
                        {lastSubmittedOrder.order_reference}
                      </strong>
                      <button
                        type="button"
                        className="cart-copy-ref-btn"
                        onClick={handleCopyOrderRef}
                      >
                        {copiedRef ? 'Copied ✓' : 'Copy'}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="cart-review-box" style={{ marginTop: '16px' }}>
                  <div className="cart-review-header">
                    <span>Ordered Products</span>
                    <span>
                      {lastSubmittedOrder.total_items_count} {lastSubmittedOrder.total_items_count === 1 ? 'Product' : 'Products'} · {lastSubmittedOrder.total_units_count} {lastSubmittedOrder.total_units_count === 1 ? 'Unit' : 'Units'}
                    </span>
                  </div>
                  <ul className="cart-review-list">
                    {(lastSubmittedOrder.items || []).map((item, idx) => (
                      <li key={`${item.product_id}-${idx}`} className="cart-review-item">
                        <div className="cart-review-item-main">
                          <span className="cart-review-item-name">{item.product_name}</span>
                          {(item.brand_name || item.category_name) && (
                            <span className="cart-review-item-sub">
                              {[item.brand_name, item.category_name].filter(Boolean).join(' · ')}
                              {item.product_code ? ` · Ref: ${item.product_code}` : ''}
                            </span>
                          )}
                        </div>
                        <span className="cart-review-item-qty">Qty: {item.quantity}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <footer className="cart-drawer-footer cart-confirm-footer-actions">
                <button
                  type="button"
                  className="cart-btn-secondary"
                  onClick={handleOpenMyOrders}
                >
                  📋 Track in My Orders
                </button>
                <button
                  type="button"
                  className="cart-btn-primary"
                  onClick={handleBrowseProducts}
                >
                  Continue Browsing Products
                </button>
              </footer>
            </>
          )}
        </div>
      </dialog>
    </>
  );
}
