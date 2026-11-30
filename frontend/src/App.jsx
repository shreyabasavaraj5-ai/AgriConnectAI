import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';

// Context providers
import { AuthProvider } from './context/AuthContext';
import { LanguageProvider } from './context/LanguageContext';
import { ToastProvider } from './context/ToastContext';

// Components
import ProtectedRoute from './components/ProtectedRoute';

// Pages
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import FarmerDashboard from './pages/FarmerDashboard';
import BuyerDashboard from './pages/BuyerDashboard';
import AdminDashboard from './pages/AdminDashboard';
import MarketplacePage from './pages/MarketplacePage';
import ProductDetailPage from './pages/ProductDetailPage';
import MarketIntelligencePage from './pages/MarketIntelligencePage';
import AIAssistantPage from './pages/AIAssistantPage';
import EquipmentMarketplacePage from './pages/EquipmentMarketplacePage';

function App() {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <AuthProvider>
          <ToastProvider>

            <Routes>

              {/* Public Pages */}
              <Route path="/" element={<LandingPage />} />

              <Route path="/login" element={<LoginPage />} />

              <Route path="/register" element={<RegisterPage />} />

              <Route path="/marketplace" element={<MarketplacePage />} />

              <Route
                path="/products/:id"
                element={<ProductDetailPage />}
              />

              <Route
                path="/market-intelligence"
                element={<MarketIntelligencePage />}
              />

              <Route
                path="/assistant"
                element={<AIAssistantPage />}
              />

              <Route
                path="/equipment"
                element={<EquipmentMarketplacePage />}
              />

              {/* Farmer Dashboard */}
              <Route
                path="/farmer"
                element={
                  <ProtectedRoute roles={['farmer']}>
                    <FarmerDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Buyer Dashboard */}
              <Route
                path="/buyer"
                element={
                  <ProtectedRoute roles={['buyer']}>
                    <BuyerDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Admin Dashboard */}
              <Route
                path="/admin"
                element={
                  <ProtectedRoute roles={['admin']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Unknown Routes */}
              <Route
                path="*"
                element={<Navigate to="/" replace />}
              />

            </Routes>

          </ToastProvider>
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
}

export default App;