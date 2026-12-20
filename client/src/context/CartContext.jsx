import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import { resolveAssetUrl } from '../utils/session';

const CART_STORAGE_KEY = 'sriyas_order_cart_v1';

const CartContext = createContext(null);

export function normalizeProductToCartItem(product, quantity = 1) {
  if (!product) return null;
  const productId = String(product._id || product.id || product.slug || product.legacyId || '').trim();
  const productName = String(product.name || product.product_name || '').trim();
  if (!productId || !productName) return null;

  const primaryImgObj =
    (Array.isArray(product.images) &&
      (product.images.find((img) => img && img.isPrimary) || product.images[0])) ||
    null;
  const rawImgUrl =
    (primaryImgObj && primaryImgObj.url) ||
    product.imageUrl ||
    product.image_url ||
    '';
  const imageUrl = rawImgUrl ? resolveAssetUrl(rawImgUrl) : '';

  const productCode = String(
    product.product_code ||
      product.sku ||
      product.productCode ||
      (Array.isArray(product.productCodes) && product.productCodes[0]?.code) ||
      (Array.isArray(product.skuMatrix?.codes) && product.skuMatrix.codes[0]?.code) ||
      product.legacyId ||
      ''
  ).trim();

  const brandName = String(
    product.brand_name ||
      product.brand?.name ||
      (typeof product.brand === 'string' ? product.brand : '') ||
      ''
  ).trim();

  const categoryName = String(
    product.category_name ||
      product.category?.name ||
      product.cardCategory ||
      ''
  ).trim();

  const subcategoryName = String(
    product.subcategory_name ||
      product.subcategory?.name ||
      ''
  ).trim();

  const safeQty = Math.min(99999, Math.max(1, parseInt(quantity, 10) || 1));

  // Strictly NO price, currency, subtotal, tax, or shipping fields
  return {
    product_id: productId,
    product_name: productName,
    product_code: productCode,
    brand_name: brandName,
    category_name: categoryName,
    subcategory_name: subcategoryName,
    image_url: imageUrl,
    quantity: safeQty
  };
}

function readPersistedCart() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => normalizeProductToCartItem(item, item?.quantity))
      .filter(Boolean);
  } catch (_) {
    return [];
  }
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(() => readPersistedCart());
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [drawerStep, setDrawerStep] = useState('cart'); // 'cart' | 'submit' | 'confirmed'
  const [lastSubmittedOrder, setLastSubmittedOrder] = useState(null);
  const [pulseCount, setPulseCount] = useState(0);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
      }
    } catch (_) {
      // Ignore storage quota / private mode issues
    }
  }, [items]);

  const openDrawer = useCallback((initialStep = 'cart') => {
    setDrawerStep(initialStep);
    setIsDrawerOpen(true);
  }, []);

  const closeDrawer = useCallback(() => {
    setIsDrawerOpen(false);
  }, []);

  const toggleDrawer = useCallback(() => {
    setIsDrawerOpen((prev) => {
      if (!prev) setDrawerStep('cart');
      return !prev;
    });
  }, []);

  const addItem = useCallback((product, quantity = 1) => {
    const normalized = normalizeProductToCartItem(product, quantity);
    if (!normalized) return;

    setItems((prev) => {
      const idx = prev.findIndex((i) => i.product_id === normalized.product_id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: Math.min(99999, next[idx].quantity + normalized.quantity)
        };
        return next;
      }
      return [...prev, normalized];
    });
    setPulseCount((c) => c + 1);
  }, []);

  const updateQuantity = useCallback((productId, nextQty) => {
    const idStr = String(productId || '').trim();
    const parsed = parseInt(nextQty, 10);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setItems((prev) => prev.filter((i) => i.product_id !== idStr));
      return;
    }
    const clamped = Math.min(99999, Math.max(1, parsed));
    setItems((prev) =>
      prev.map((i) => (i.product_id === idStr ? { ...i, quantity: clamped } : i))
    );
  }, []);

  const incrementItem = useCallback((productId) => {
    const idStr = String(productId || '').trim();
    setItems((prev) =>
      prev.map((i) =>
        i.product_id === idStr
          ? { ...i, quantity: Math.min(99999, i.quantity + 1) }
          : i
      )
    );
  }, []);

  const decrementItem = useCallback((productId) => {
    const idStr = String(productId || '').trim();
    setItems((prev) => {
      const target = prev.find((i) => i.product_id === idStr);
      if (!target) return prev;
      if (target.quantity <= 1) {
        return prev.filter((i) => i.product_id !== idStr);
      }
      return prev.map((i) =>
        i.product_id === idStr ? { ...i, quantity: i.quantity - 1 } : i
      );
    });
  }, []);

  const removeItem = useCallback((productId) => {
    const idStr = String(productId || '').trim();
    setItems((prev) => prev.filter((i) => i.product_id !== idStr));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const getItemQuantity = useCallback(
    (product) => {
      const idStr =
        typeof product === 'string'
          ? product
          : String(product?._id || product?.id || product?.slug || product?.legacyId || '').trim();
      if (!idStr) return 0;
      const found = items.find((i) => i.product_id === idStr);
      return found ? found.quantity : 0;
    },
    [items]
  );

  const totalItemsCount = items.length;
  const totalUnitsCount = useMemo(
    () => items.reduce((sum, item) => sum + (Number(item.quantity) || 0), 0),
    [items]
  );

  const value = useMemo(
    () => ({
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
      toggleDrawer,
      addItem,
      updateQuantity,
      incrementItem,
      decrementItem,
      removeItem,
      clearCart,
      getItemQuantity
    }),
    [
      items,
      totalItemsCount,
      totalUnitsCount,
      isDrawerOpen,
      drawerStep,
      lastSubmittedOrder,
      pulseCount,
      openDrawer,
      closeDrawer,
      toggleDrawer,
      addItem,
      updateQuantity,
      incrementItem,
      decrementItem,
      removeItem,
      clearCart,
      getItemQuantity
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
