import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Link } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ContactProvider } from './context/ContactContext';

import CustomerLayout from './layouts/CustomerLayout';
import AdminLayout from './layouts/AdminLayout';

// Customer Pages
import Home from './pages/customer/Home';
import Partners from './pages/customer/Partners';
import PartnerProducts from './pages/customer/PartnerProducts';
import PartnerCategoryOrProductDispatcher from './pages/customer/PartnerCategoryOrProductDispatcher';
import ProductDetails from './pages/customer/ProductDetails';
import Careers from './pages/customer/Careers';
import Contact from './pages/customer/Contact';
import MyOrders from './pages/customer/MyOrders';

// Admin Pages
import AdminLogin from './pages/admin/AdminLogin';
import AdminDashboard from './pages/admin/AdminDashboard';
import Visitors from './pages/admin/Visitors';
import VisitorJourneys from './pages/admin/VisitorJourneys';
import ProductAnalytics from './pages/admin/ProductAnalytics';
import CustomerEnquiries from './pages/admin/CustomerEnquiries';
import TrafficSources from './pages/admin/TrafficSources';
import DeviceAnalytics from './pages/admin/DeviceAnalytics';
import Reports from './pages/admin/Reports';
import ProductManagement from './pages/admin/ProductManagement';
import AddProduct from './pages/admin/AddProduct';
import EditProduct from './pages/admin/EditProduct';
import BrandCategoryManagement from './pages/admin/BrandCategoryManagement';
import AdminSettings from './pages/admin/AdminSettings';
import HomepageEditor from './pages/admin/HomepageEditor';
import AdminContactManagement from './pages/admin/AdminContactManagement';
import AdminCareersManagement from './pages/admin/AdminCareersManagement';
import AdminOrdersManagement from './pages/admin/AdminOrdersManagement';

function NotFoundPage() {
  return (
    <div className="state-container" style={{ minHeight: '75vh' }}>
      <div className="eyebrow">404 Error</div>
      <h1 className="state-title" style={{ fontSize: '2.2rem' }}>
        Page Not Found
      </h1>
      <p className="state-desc">
        The page you requested does not exist or may have been moved.
      </p>
      <Link to="/" className="hero-cta">
        Return to Homepage
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <ContactProvider>
        <BrowserRouter>
          <Routes>
          {/* Public Customer Interface */}
          <Route element={<CustomerLayout />}>
            <Route path="/" element={<Home />} />
            <Route path="/about" element={<Home />} />
            <Route path="/products" element={<Partners />} />
            <Route path="/products/:partnerSlug" element={<PartnerProducts />} />
            <Route path="/products/:partnerSlug/:categoryOrProductSlug" element={<PartnerCategoryOrProductDispatcher />} />
            <Route path="/products/:partnerSlug/:categorySlug/:subcategorySlug" element={<PartnerProducts />} />
            <Route path="/products/:partnerSlug/:categorySlug/:subcategorySlug/:productSlug" element={<ProductDetails />} />
            <Route path="/product/:slug" element={<ProductDetails />} />
            <Route path="/careers" element={<Careers />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/my-orders" element={<MyOrders />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>

          {/* Separate Protected Administrator Interface */}
          <Route path="/admin/login" element={<AdminLogin />} />
          <Route path="/admin" element={<AdminLayout />}>
            <Route index element={<Navigate to="/admin/dashboard" replace />} />
            <Route path="dashboard" element={<AdminDashboard />} />
            <Route path="visitors" element={<Visitors />} />
            <Route path="journeys" element={<VisitorJourneys />} />
            <Route path="analytics" element={<ProductAnalytics />} />
            <Route path="enquiries" element={<CustomerEnquiries />} />
            <Route path="orders" element={<AdminOrdersManagement />} />
            <Route path="careers" element={<AdminCareersManagement />} />
            <Route path="traffic-sources" element={<TrafficSources />} />
            <Route path="devices" element={<DeviceAnalytics />} />
            <Route path="reports" element={<Reports />} />
            <Route path="products" element={<ProductManagement />} />
            <Route path="products/add" element={<AddProduct />} />
            <Route path="products/edit/:id" element={<EditProduct />} />
            <Route path="brands-categories" element={<BrandCategoryManagement />} />
            <Route path="homepage-editor" element={<HomepageEditor />} />
            <Route path="contact-information" element={<AdminContactManagement />} />
            <Route path="settings" element={<AdminSettings />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ContactProvider>
  </AuthProvider>
  );
}
