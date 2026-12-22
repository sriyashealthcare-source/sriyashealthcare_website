import api from './api';

const CUSTOMER_TOKEN_KEY = 'sriyas_customer_token';

export function getCustomerToken() {
  try {
    return localStorage.getItem(CUSTOMER_TOKEN_KEY) || '';
  } catch (_) {
    return '';
  }
}

export function setCustomerToken(token) {
  try {
    if (token) {
      localStorage.setItem(CUSTOMER_TOKEN_KEY, token);
    } else {
      localStorage.removeItem(CUSTOMER_TOKEN_KEY);
    }
  } catch (_) {
    // Ignore storage quota / privacy mode errors
  }
}

export function clearCustomerToken() {
  setCustomerToken('');
}

export function getCustomerAuthHeaders() {
  const token = getCustomerToken();
  return token ? { 'x-customer-token': token } : {};
}

export const customerAuthService = {
  async getGoogleConfig() {
    const { data } = await api.get('/auth/google/config');
    return data;
  },

  async signInWithGoogle(credential) {
    const { data } = await api.post('/auth/google', { credential });
    if (data?.token) {
      setCustomerToken(data.token);
    }
    return data;
  },

  async getCurrentCustomer() {
    const { data } = await api.get('/auth/customer/me', {
      headers: getCustomerAuthHeaders()
    });
    return data;
  },

  async logout() {
    try {
      await api.post('/auth/customer/logout', {}, { headers: getCustomerAuthHeaders() });
    } catch (_) {
      // Clear local session regardless of network response
    }
    clearCustomerToken();
  },

  async getMyOrders() {
    const { data } = await api.get('/orders/my-orders', {
      headers: getCustomerAuthHeaders()
    });
    return data;
  }
};
