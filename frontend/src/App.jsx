import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

import { LanguageProvider } from './context/LanguageContext';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';

import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import MarketplacePage from './pages/MarketplacePage';
import ProductDetailPage from './pages/ProductDetailPage';
import FarmerDashboard from './pages/FarmerDashboard';
import BuyerDashboard from './pages/BuyerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import AIAssistantPage from './pages/AIAssistantPage';
import EquipmentMarketplacePage from './pages/EquipmentMarketplacePage';
import MarketIntelligencePage from './pages/MarketIntelligencePage';

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/marketplace" element={<MarketplacePage />} />
      <Route path="/marketplace/:id" element={<ProductDetailPage />} />
      <Route path="/product/:id" element={<ProductDetailPage />} />

      <Route
        path="/farmer/*"
        element={
          <ProtectedRoute roles={['farmer']}>
            <FarmerDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/farmer-dashboard/*"
        element={
          <ProtectedRoute roles={['farmer']}>
            <FarmerDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/buyer/*"
        element={
          <ProtectedRoute roles={['buyer']}>
            <BuyerDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/buyer-dashboard/*"
        element={
          <ProtectedRoute roles={['buyer']}>
            <BuyerDashboard />
          </ProtectedRoute>
        }
      />

      <Route
        path="/admin/*"
        element={
          <ProtectedRoute roles={['admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin-dashboard/*"
        element={
          <ProtectedRoute roles={['admin']}>
            <AdminDashboard />
          </ProtectedRoute>
        }
      />

      <Route path="/assistant" element={<AIAssistantPage />} />
      <Route path="/ai-assistant" element={<AIAssistantPage />} />
      <Route path="/equipment" element={<EquipmentMarketplacePage />} />
      <Route path="/market-intelligence" element={<MarketIntelligencePage />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export default function App() {
  return (
    <LanguageProvider>
      <AuthProvider>
        <ToastProvider>
          <AppRoutes />
        </ToastProvider>
      </AuthProvider>
    </LanguageProvider>
  );
}
