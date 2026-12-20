import React, { useState, useEffect, useRef } from 'react';
import { useCart } from '../../context/CartContext';

/**
 * Reusable Add-to-Cart / Order List control (strictly Product + Quantity ONLY, zero pricing).
 * - variant="card": Compact gold button on Product Cards & Search Cards, switching to inline - [qty] + stepper once added.
 * - variant="detail": Inline quantity stepper + primary "Add to Cart" button on Product Details page.
 */
export default function AddToCartButton({ product, variant = 'card' }) {
  const { addItem, incrementItem, decrementItem, getItemQuantity, openDrawer } = useCart();
  const [detailQty, setDetailQty] = useState(1);
  const [justAdded, setJustAdded] = useState(false);
  const timerRef = useRef(null);

  const productId = String(product?._id || product?.id || product?.slug || product?.legacyId || '').trim();
  const inCartQty = getItemQuantity(productId);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (!product || !productId) return null;

  const triggerAddedFlash = () => {
    setJustAdded(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => setJustAdded(false), 1400);
  };

  if (variant === 'detail') {
    const handleDetailAdd = (e) => {
      e.preventDefault();
      e.stopPropagation();
      addItem(product, detailQty);
      triggerAddedFlash();
    };

    return (
      <div className="cart-detail-control" aria-label={`Add ${product.name} to order list`}>
        <div className="cart-detail-stepper" role="group" aria-label="Select quantity">
          <button
            type="button"
            className="cart-stepper-btn"
            onClick={() => setDetailQty((q) => Math.max(1, q - 1))}
            aria-label="Decrease quantity"
          >
            −
          </button>
          <input
            type="text"
            inputMode="numeric"
            pattern="[0-9]*"
            className="cart-stepper-input"
            aria-label="Requested quantity"
            value={detailQty}
            onChange={(e) => {
              const digits = e.target.value.replace(/[^0-9]/g, '');
              setDetailQty(digits ? Math.min(99999, Math.max(1, parseInt(digits, 10))) : 1);
            }}
          />
          <button
            type="button"
            className="cart-stepper-btn"
            onClick={() => setDetailQty((q) => Math.min(99999, q + 1))}
            aria-label="Increase quantity"
          >
            +
          </button>
        </div>

        <button
          type="button"
          className={`cart-detail-add-btn ${justAdded ? 'is-added' : ''}`}
          onClick={handleDetailAdd}
          id="detail-add-to-cart-btn"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            {justAdded ? (
              <path d="M20 6L9 17l-5-5" />
            ) : (
              <>
                <circle cx="9" cy="21" r="1" />
                <circle cx="20" cy="21" r="1" />
                <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
              </>
            )}
          </svg>
          <span>{justAdded ? 'Added to Cart ✓' : 'Add to Cart'}</span>
        </button>

        {inCartQty > 0 && (
          <button
            type="button"
            className="cart-detail-view-link"
            onClick={() => openDrawer('cart')}
          >
            In Order List ({inCartQty}) · View
          </button>
        )}
      </div>
    );
  }

  // Compact card variant
  const handleCardAdd = (e) => {
    e.preventDefault();
    e.stopPropagation();
    addItem(product, 1);
    triggerAddedFlash();
  };

  const handleCardInc = (e) => {
    e.preventDefault();
    e.stopPropagation();
    incrementItem(productId);
  };

  const handleCardDec = (e) => {
    e.preventDefault();
    e.stopPropagation();
    decrementItem(productId);
  };

  if (inCartQty > 0 && !justAdded) {
    return (
      <div
        className="cart-card-stepper"
        role="group"
        aria-label={`Quantity for ${product.name}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="cart-card-step-btn"
          onClick={handleCardDec}
          aria-label={`Decrease quantity of ${product.name}`}
          title="Decrease quantity"
        >
          −
        </button>
        <span className="cart-card-step-qty" aria-live="polite" title={`${inCartQty} in Order List`}>
          {inCartQty}
        </span>
        <button
          type="button"
          className="cart-card-step-btn"
          onClick={handleCardInc}
          aria-label={`Increase quantity of ${product.name}`}
          title="Increase quantity"
        >
          +
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      className={`cart-card-add-btn ${justAdded ? 'is-added' : ''}`}
      onClick={handleCardAdd}
      aria-label={`Add ${product.name} to Order List`}
    >
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {justAdded ? (
          <path d="M20 6L9 17l-5-5" />
        ) : (
          <>
            <circle cx="9" cy="21" r="1" />
            <circle cx="20" cy="21" r="1" />
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
          </>
        )}
      </svg>
      <span>{justAdded ? 'Added ✓' : 'Add to Cart'}</span>
    </button>
  );
}
