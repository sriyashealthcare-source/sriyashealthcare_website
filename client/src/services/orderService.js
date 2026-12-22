import api from './api';
import { getCustomerAuthHeaders } from './customerAuthService';

export const orderService = {
  // Public / signed-in buyer institutional order submission (no pricing)
  async submitOrder(payload) {
    const res = await api.post('/orders', payload, {
      headers: getCustomerAuthHeaders()
    });
    return res.data;
  },

  // Signed-in buyer order history & live tracker
  async getMyOrders() {
    const res = await api.get('/orders/my-orders', {
      headers: getCustomerAuthHeaders()
    });
    return res.data;
  },

  // Admin: summary count for sidebar badge
  async getAdminOrdersSummary() {
    const res = await api.get('/admin/orders/summary');
    return res.data;
  },

  // Admin: filterable & searchable order list
  async getAdminOrders(params = {}) {
    const res = await api.get('/admin/orders', { params });
    return res.data;
  },

  // Admin: single order detail
  async getAdminOrderById(id) {
    const res = await api.get(`/admin/orders/${encodeURIComponent(id)}`);
    return res.data;
  },

  // Admin: update status and/or internal admin notes
  async updateAdminOrder(id, payload) {
    const res = await api.patch(`/admin/orders/${encodeURIComponent(id)}`, payload);
    return res.data;
  },

  // Admin: delete order record
  async deleteAdminOrder(id) {
    const res = await api.delete(`/admin/orders/${encodeURIComponent(id)}`);
    return res.data;
  }
};
