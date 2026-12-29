import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { PublicAuthRoute } from './components/auth/PublicAuthRoute';
import { AuthProvider } from './contexts/AuthContext';
import { LandingPage } from './pages/LandingPage';
import { NotFoundPage } from './pages/NotFoundPage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { AdminApprovalsPage } from './pages/dashboards/admin/AdminApprovalsPage';
import { AdminAuditPage } from './pages/dashboards/admin/AdminAuditPage';
import { AdminOverviewPage } from './pages/dashboards/admin/AdminOverviewPage';
import { AdminPortalLayout } from './pages/dashboards/admin/AdminPortalLayout';
import { AdminSettingsPage } from './pages/dashboards/admin/AdminSettingsPage';
import { AdminShopsPage } from './pages/dashboards/admin/AdminShopsPage';
import { AdminUsersPage } from './pages/dashboards/admin/AdminUsersPage';
import { CustomerActivityPage } from './pages/dashboards/customer/CustomerActivityPage';
import { CustomerCardsPage } from './pages/dashboards/customer/CustomerCardsPage';
import { CustomerDiscoverPage } from './pages/dashboards/customer/CustomerDiscoverPage';
import { CustomerOverviewPage } from './pages/dashboards/customer/CustomerOverviewPage';
import { CustomerPortalLayout } from './pages/dashboards/customer/CustomerPortalLayout';
import { CustomerRewardsPage } from './pages/dashboards/customer/CustomerRewardsPage';
import { CustomerSettingsPage } from './pages/dashboards/customer/CustomerSettingsPage';
import { MerchantCustomersPage } from './pages/dashboards/merchant/MerchantCustomersPage';
import { MerchantOverviewPage } from './pages/dashboards/merchant/MerchantOverviewPage';
import { MerchantPortalLayout } from './pages/dashboards/merchant/MerchantPortalLayout';
import { MerchantProgrammesPage } from './pages/dashboards/merchant/MerchantProgrammesPage';
import { MerchantRedemptionsPage } from './pages/dashboards/merchant/MerchantRedemptionsPage';
import { MerchantSettingsPage } from './pages/dashboards/merchant/MerchantSettingsPage';
import { MerchantTerminalPage } from './pages/dashboards/merchant/MerchantTerminalPage';

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route
            path="/login"
            element={
              <PublicAuthRoute>
                <LoginPage />
              </PublicAuthRoute>
            }
          />
          <Route
            path="/register"
            element={
              <PublicAuthRoute>
                <RegisterPage />
              </PublicAuthRoute>
            }
          />

          {/* Customer Portal */}
          <Route
            path="/customer"
            element={
              <ProtectedRoute allowedRoles={['customer']}>
                <CustomerPortalLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<CustomerOverviewPage />} />
            <Route path="discover" element={<CustomerDiscoverPage />} />
            <Route path="cards" element={<CustomerCardsPage />} />
            <Route path="rewards" element={<CustomerRewardsPage />} />
            <Route path="activity" element={<CustomerActivityPage />} />
            <Route path="settings" element={<CustomerSettingsPage />} />
          </Route>

          {/* Merchant Portal */}
          <Route
            path="/merchant"
            element={
              <ProtectedRoute allowedRoles={['merchant']}>
                <MerchantPortalLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<MerchantOverviewPage />} />
            <Route path="terminal" element={<MerchantTerminalPage />} />
            <Route path="programmes" element={<MerchantProgrammesPage />} />
            <Route path="customers" element={<MerchantCustomersPage />} />
            <Route path="redemptions" element={<MerchantRedemptionsPage />} />
            <Route path="settings" element={<MerchantSettingsPage />} />
          </Route>

          {/* Admin Portal */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute allowedRoles={['admin']}>
                <AdminPortalLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<AdminOverviewPage />} />
            <Route path="shops" element={<AdminShopsPage />} />
            <Route path="users" element={<AdminUsersPage />} />
            <Route path="approvals" element={<AdminApprovalsPage />} />
            <Route path="audit" element={<AdminAuditPage />} />
            <Route path="settings" element={<AdminSettingsPage />} />
          </Route>

          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
