import api from './api';

export const orderService = {
  // Public institutional order submission (no pricing)
  async submitOrder(payload) {
    const res = await api.post('/orders', payload);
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
