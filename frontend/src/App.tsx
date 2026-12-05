import { Routes, Route, Navigate, Outlet, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { MainLayout } from './components/Layout';
import { useAuth } from './context/AuthContext';
import { lazy, Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollToTop } from './components/ScrollToTop';
import { getSafeReturnPath } from './utils/authRedirect';

// Public pages
import { HomePage } from './pages/public/HomePage';
import { ServicesPage } from './pages/public/ServicesPage';
import { ServicePackageDetailPage } from './pages/public/ServicePackageDetailPage';
import { AboutPage } from './pages/public/AboutPage';
import { TermsPage } from './pages/public/TermsPage';
import { PrivacyPage } from './pages/public/PrivacyPage';
import { PublicOrdersPage } from './pages/public/PublicOrdersPage';
import { TechnicianPublicProfilePage } from './pages/public/TechnicianPublicProfilePage';
import { LoginPage } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';
import { ForgotPasswordPage } from './pages/public/ForgotPasswordPage';
import { AccountRecoveryPage } from './pages/public/AccountRecoveryPage';
import { BookingInvitationPage as CustomerBookingInvitationPage } from './pages/customer/BookingInvitationPage';

// Authenticated pages
import { OrdersPage } from './pages/customer/OrdersPage';
import { OrderDetailPage } from './pages/customer/OrderDetailPage';
import { BookingPage } from './pages/customer/BookingPage';
import { ProfilePage } from './pages/customer/ProfilePage';
import { ChatPage } from './pages/customer/ChatPage';

// Technician pages
import { TechnicianDashboard } from './pages/technician/TechnicianDashboard';
import { TechnicianSchedule } from './pages/technician/TechnicianSchedule';
import { TechnicianOrders } from './pages/technician/TechnicianOrders';
import { TechnicianOrderDetail } from './pages/technician/TechnicianOrderDetail';
import { TechnicianPostsPage } from './pages/technician/TechnicianPostsPage';
import { BookingInvitationPage as TechnicianBookingInvitationPage } from './pages/technician/BookingInvitationPage';

// Manager pages
import { ManagerDashboard } from './pages/manager/ManagerDashboard';
import { ManagerOrders } from './pages/manager/ManagerOrders';
import { ManagerTechnicians } from './pages/manager/ManagerTechnicians';
import { ManagerPackages } from './pages/manager/ManagerPackages';
import { ManagerSettlements } from './pages/manager/ManagerSettlements';
import { ManagerReviews } from './pages/manager/ManagerReviews';
import { ManagerSettings } from './pages/manager/ManagerSettings';
import { ManagerAuditLogs } from './pages/manager/ManagerAuditLogs';

// Admin pages
import { AdminDashboard } from './pages/admin/AdminDashboard';
import { AdminUsers } from './pages/admin/AdminUsers';
import { AdminStats } from './pages/admin/AdminStats';
import { AdminSettings } from './pages/admin/AdminSettings';
import { AdminQR } from './pages/admin/AdminQR';

import { MyVouchersPage } from './pages/customer/MyVouchersPage';
import { AdminVouchers } from './pages/admin/AdminVouchers';
import { AdminRecoveryRequests } from './pages/admin/AdminRecoveryRequests';

// Error pages
import { NotFoundPage } from './pages/NotFoundPage';

const MinqrPlaygroundPage = lazy(() =>
  import('./pages/public/MinqrPlaygroundPage').then(({ MinqrPlaygroundPage: page }) => ({
    default: page,
  }))
);

function ProtectedRoute({ allowedRoles = [], children }: { allowedRoles?: string[]; children?: React.ReactNode }) {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      />
    );
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user?.role || '')) {
    switch (user?.role) {
      case 'ADMIN': return <Navigate to="/admin" replace />;
      case 'MANAGER': return <Navigate to="/manager" replace />;
      case 'TECHNICIAN': return <Navigate to="/technician" replace />;
      default: return <Navigate to="/orders" replace />;
    }
  }

  return <>{children || <Outlet />}</>;
}

function PublicOnly({ children }: { children?: React.ReactNode }) {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (isAuthenticated) {
    const queryParams = new URLSearchParams(location.search);
    const queryRedirect = queryParams.get('redirect');
    const stateRedirect = (location.state as { from?: unknown } | null)?.from;
    const returnPath = getSafeReturnPath(queryRedirect, queryParams) || getSafeReturnPath(stateRedirect);
    if (returnPath) return <Navigate to={returnPath} replace />;

    switch (user?.role) {
      case 'ADMIN': return <Navigate to="/admin" replace />;
      case 'MANAGER': return <Navigate to="/manager" replace />;
      case 'TECHNICIAN': return <Navigate to="/technician" replace />;
      default: return <Navigate to="/orders" replace />;
    }
  }

  return <>{children || <Outlet />}</>;
}

function AppRoutes() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        {/* Public routes */}
        <Route path="/" element={<MainLayout />}>
        <Route index element={<HomePage />} />
        <Route path="services" element={<ServicesPage />} />
        <Route path="services/:packageId" element={<ServicePackageDetailPage />} />
        <Route path="about" element={<AboutPage />} />
        <Route path="terms" element={<TermsPage />} />
        <Route path="privacy" element={<PrivacyPage />} />
        <Route
          path="minqr"
          element={
            <Suspense fallback={<div className="flex min-h-screen items-center justify-center" role="status">
              <div className="h-8 w-8 animate-spin rounded-full border-4 border-primary border-t-transparent" />
            </div>}>
              <MinqrPlaygroundPage />
            </Suspense>
          }
        />
        <Route path="public-orders" element={<PublicOrdersPage />} />
        <Route path="ktv/:alias" element={<TechnicianPublicProfilePage />} />
        <Route path="login" element={<PublicOnly><LoginPage /></PublicOnly>} />
        <Route path="register" element={<PublicOnly><RegisterPage /></PublicOnly>} />
        <Route path="forgot-password" element={<PublicOnly><ForgotPasswordPage /></PublicOnly>} />
        <Route path="account-recovery" element={<AccountRecoveryPage />} />
        <Route path="booking/invite" element={<CustomerBookingInvitationPage />} />

        {/* Customer authenticated routes */}
        <Route element={<ProtectedRoute allowedRoles={['GUEST']} />}>
          <Route path="booking" element={<BookingPage />} />
          <Route path="orders" element={<OrdersPage />} />
          <Route path="orders/:id" element={<OrderDetailPage />} />
          <Route path="my-vouchers" element={<MyVouchersPage />} />
        </Route>

        {/* Shared authenticated routes (Chat, Profile) */}
        <Route element={<ProtectedRoute allowedRoles={['GUEST', 'TECHNICIAN', 'MANAGER', 'ADMIN']} />}>
          <Route path="orders/:id/chat" element={<ChatPage />} />
          <Route path="technician/orders/:id/chat" element={<ChatPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        {/* Technician routes */}
        <Route element={<ProtectedRoute allowedRoles={['TECHNICIAN', 'MANAGER', 'ADMIN']} />}>
          <Route path="technician" element={<TechnicianDashboard />} />
          <Route path="technician/schedule" element={<TechnicianSchedule />} />
          <Route path="technician/orders" element={<TechnicianOrders />} />
          <Route path="technician/orders/:id" element={<TechnicianOrderDetail />} />
          <Route path="technician/posts" element={<TechnicianPostsPage />} />
          <Route element={<ProtectedRoute allowedRoles={['TECHNICIAN']} />}>
            <Route path="technician/invite" element={<TechnicianBookingInvitationPage />} />
          </Route>
        </Route>

        {/* Manager routes */}
        <Route element={<ProtectedRoute allowedRoles={['MANAGER', 'ADMIN']} />}>
          <Route path="manager" element={<ManagerDashboard />} />
          <Route path="manager/orders" element={<ManagerOrders />} />
          <Route path="manager/technicians" element={<ManagerTechnicians />} />
          <Route path="manager/packages" element={<ManagerPackages />} />
          <Route path="manager/settlements" element={<ManagerSettlements />} />
          <Route path="manager/reviews" element={<ManagerReviews />} />
          <Route path="manager/settings" element={<ManagerSettings />} />
          <Route path="manager/audit-logs" element={<ManagerAuditLogs />} />
        </Route>

        {/* Admin routes */}
        <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
          <Route path="admin" element={<AdminDashboard />} />
          <Route path="admin/users" element={<AdminUsers />} />
          <Route path="admin/recovery-requests" element={<AdminRecoveryRequests />} />
          <Route path="admin/stats" element={<AdminStats />} />
          <Route path="admin/settings" element={<AdminSettings />} />
          <Route path="admin/vouchers" element={<AdminVouchers />} />
          <Route path="admin/qr" element={<AdminQR />} />
          <Route path="admin/audit-logs" element={<ManagerAuditLogs />} />
        </Route>

        {/* 404 */}
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
    </>
  );
}

function App() {
  const { t } = useTranslation();

  useEffect(() => {
    if (!document.title) {
      document.title = t('home.heroTitle') || 'IT Supporter Service';
    }
  }, [t]);

  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}

export default App;