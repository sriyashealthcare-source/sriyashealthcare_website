import api from './api';

export const careerService = {
  // Public Endpoints
  async getPublicJobs() {
    const { data } = await api.get('/careers/jobs');
    return data;
  },

  async getPublicJobById(id) {
    const { data } = await api.get(`/careers/jobs/${id}`);
    return data;
  },

  async submitCareerInquiry(formData) {
    const isFormData = typeof FormData !== 'undefined' && formData instanceof FormData;
    const { data } = await api.post('/careers/applications', formData, {
      headers: isFormData ? { 'Content-Type': 'multipart/form-data' } : undefined
    });
    return data;
  },

  async updateCareerApplication(id, formData, editToken) {
    const isFormData = typeof FormData !== 'undefined' && formData instanceof FormData;
    const headers = {};
    if (isFormData) headers['Content-Type'] = 'multipart/form-data';
    if (editToken) headers['x-edit-token'] = editToken;
    const { data } = await api.put(`/careers/applications/${id}`, formData, { headers });
    return data;
  },

  // Admin Endpoints
  async getAdminJobs() {
    const { data } = await api.get('/admin/careers/jobs');
    return data;
  },

  async createAdminJob(payload) {
    const { data } = await api.post('/admin/careers/jobs', payload);
    return data;
  },

  async updateAdminJob(id, payload) {
    const { data } = await api.put(`/admin/careers/jobs/${id}`, payload);
    return data;
  },

  async toggleAdminJobStatus(id, is_active) {
    const { data } = await api.patch(`/admin/careers/jobs/${id}/toggle`, { is_active });
    return data;
  },

  async deleteAdminJob(id) {
    const { data } = await api.delete(`/admin/careers/jobs/${id}`);
    return data;
  },

  async getAdminInquiries(params = {}) {
    const { data } = await api.get('/admin/careers/inquiries', { params });
    return data;
  },

  async updateInquiryStatus(id, status) {
    const { data } = await api.patch(`/admin/careers/inquiries/${id}/status`, { status });
    return data;
  },

  async notifyAdminForInquiry(id) {
    const { data } = await api.post(`/admin/careers/inquiries/${id}/notify`);
    return data;
  },

  async revealInquiryAadhaar(id) {
    const { data } = await api.get(`/admin/careers/inquiries/${id}/reveal-aadhaar`);
    return data;
  },

  async deleteAdminInquiry(id) {
    const { data } = await api.delete(`/admin/careers/inquiries/${id}`);
    return data;
  }
};
