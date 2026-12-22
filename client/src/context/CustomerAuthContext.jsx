import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  customerAuthService,
  getCustomerToken,
  clearCustomerToken
} from '../services/customerAuthService';

const CustomerAuthContext = createContext(null);

export function CustomerAuthProvider({ children }) {
  const [customer, setCustomer] = useState(null);
  const [loadingCustomer, setLoadingCustomer] = useState(true);
  const [googleClientId, setGoogleClientId] = useState(
    () => String(import.meta.env.VITE_GOOGLE_CLIENT_ID || '').trim()
  );

  // Resolve Google Client ID from backend config if not set in Vite build env
  useEffect(() => {
    if (googleClientId) return;
    let active = true;
    customerAuthService
      .getGoogleConfig()
      .then((res) => {
        if (active && res?.clientId) {
          setGoogleClientId(String(res.clientId).trim());
        }
      })
      .catch(() => {
        // Ignore config lookup failure
      });
    return () => {
      active = false;
    };
  }, [googleClientId]);

  const refreshCustomer = useCallback(async () => {
    const hasLocalToken = Boolean(getCustomerToken());
    if (!hasLocalToken) {
      // Also check httpOnly cookie silently once
      try {
        const res = await customerAuthService.getCurrentCustomer();
        if (res?.success && res.customer) {
          setCustomer(res.customer);
        } else {
          setCustomer(null);
        }
      } catch (_) {
        setCustomer(null);
      } finally {
        setLoadingCustomer(false);
      }
      return;
    }

    try {
      const res = await customerAuthService.getCurrentCustomer();
      if (res?.success && res.customer) {
        setCustomer(res.customer);
      } else {
        clearCustomerToken();
        setCustomer(null);
      }
    } catch (_) {
      clearCustomerToken();
      setCustomer(null);
    } finally {
      setLoadingCustomer(false);
    }
  }, []);

  useEffect(() => {
    refreshCustomer();
  }, [refreshCustomer]);

  const signInWithGoogleCredential = useCallback(async (credential) => {
    const res = await customerAuthService.signInWithGoogle(credential);
    if (res?.success && res.customer) {
      setCustomer(res.customer);
      return res.customer;
    }
    throw new Error(res?.message || 'Google Sign-In failed.');
  }, []);

  const signOutCustomer = useCallback(async () => {
    await customerAuthService.logout();
    setCustomer(null);
    try {
      if (window.google?.accounts?.id) {
        window.google.accounts.id.disableAutoSelect();
      }
    } catch (_) {}
  }, []);

  return (
    <CustomerAuthContext.Provider
      value={{
        customer,
        isCustomerAuthenticated: Boolean(customer),
        loadingCustomer,
        googleClientId,
        signInWithGoogleCredential,
        signOutCustomer,
        refreshCustomer
      }}
    >
      {children}
    </CustomerAuthContext.Provider>
  );
}

export function useCustomerAuth() {
  const ctx = useContext(CustomerAuthContext);
  if (!ctx) {
    throw new Error('useCustomerAuth must be used within a CustomerAuthProvider');
  }
  return ctx;
}
