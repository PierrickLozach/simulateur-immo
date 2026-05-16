import { lazy, Suspense, useEffect } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Helmet } from 'react-helmet-async';
import { useAuth } from './contexts/AuthContext';

// Pages
import LandingPage from './pages/LandingPage';

// Components
import CookieConsent from './components/gdpr/CookieConsent';
import SupportWidget from './components/common/SupportWidget';
import { OfflineBanner } from './components/offline/OfflineBanner';
import RouteAuditTracker from './components/audit/RouteAuditTracker';
import { setupClientMonitoring } from './utils/monitoring';

// Lazy loading keeps the initial JavaScript bundle smaller.
// Each page is downloaded only when the corresponding route is visited.
const LoginPage = lazy(() => import('./pages/LoginPage'));
const RegisterPage = lazy(() => import('./pages/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
const BlogListPage = lazy(() => import('./pages/BlogListPage'));
const BlogPostPage = lazy(() => import('./pages/BlogPostPage'));
const PricingPage = lazy(() => import('./pages/PricingPage'));
const FeedbackPage = lazy(() => import('./pages/FeedbackPage'));
const GdprPage = lazy(() => import('./pages/GdprPage'));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'));
const OfflinePage = lazy(() => import('./pages/OfflinePage'));
const AdminDashboardPage = lazy(() => import('./pages/AdminDashboardPage'));
const AdminStatusPage = lazy(() => import('./pages/AdminStatusPage'));
const AdminUsersPage = lazy(() => import('./pages/AdminUsersPage'));
const AdminFeaturesPage = lazy(() => import('./pages/AdminFeaturesPage'));
const AdminBlogPage = lazy(() => import('./pages/AdminBlogPage'));
const AdminPlatformSettingsPage = lazy(() => import('./pages/AdminPlatformSettingsPage'));
const AdminMrrPage = lazy(() => import('./pages/AdminMrrPage'));
const AdminMonitoringPage = lazy(() => import('./pages/AdminMonitoringPage'));
const AdminAuditPage = lazy(() => import('./pages/AdminAuditPage'));
const AdminFeedbackPage = lazy(() => import('./pages/AdminFeedbackPage'));
const AdminPaymentsSetupPage = lazy(() => import('./pages/AdminPaymentsSetupPage'));
const AdminSupportChatPage = lazy(() => import('./pages/AdminSupportChatPage'));
const AdminCognitoSetupPage = lazy(() => import('./pages/AdminCognitoSetupPage'));
const AdminLandingPageEditorPage = lazy(() => import('./pages/AdminLandingPageEditorPage'));
const PrivacyPolicyPage = lazy(() => import('./pages/PrivacyPolicyPage'));
const TermsOfUsePage = lazy(() => import('./pages/TermsOfUsePage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const PaymentSuccessPage = lazy(() => import('./pages/PaymentSuccessPage'));
const AboutPage = lazy(() => import('./pages/AboutPage'));
const ContactPage = lazy(() => import('./pages/ContactPage'));
const AccessibilityPage = lazy(() => import('./pages/AccessibilityPage'));
const NewFeaturePage = lazy(() => import('./pages/NewFeaturePage'));
const WebsiteCompliancePage = lazy(() => import('./pages/WebsiteCompliancePage'));
const ApiDocsPage = lazy(() => import('./pages/ApiDocsPage'));
const SimulateurPage = lazy(() => import('./pages/SimulateurPage'));
const VisitProjectsPage = lazy(() => import('./pages/VisitProjectsPage'));
const VisitProjectDetailPage = lazy(() => import('./pages/VisitProjectDetailPage'));
const VisitFormPage = lazy(() => import('./pages/VisitFormPage'));

function AuthLoadingScreen() {
  return (
    <div style={{
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      minHeight: '60vh',
    }}
    >
      Loading...
    </div>
  );
}

function ProtectedRoute({ children, allowOfflineSnapshot = false }) {
  // A protected page is accessible when:
  // 1) a live authenticated session exists, or
  // 2) we explicitly allow read-only offline snapshot mode.
  const { isAuthenticated, isOfflineSnapshot, loading } = useAuth();
  if (loading) return <AuthLoadingScreen />;
  if (isAuthenticated) return children;
  if (allowOfflineSnapshot && isOfflineSnapshot) return children;
  return <Navigate to="/login" replace />;
}

function AdminRoute({ children }) {
  // Admin routes are intentionally stricter: offline snapshot mode is not enough
  // because admin actions require fresh authorization from the backend.
  const { isAuthenticated, isAdmin, loading } = useAuth();
  if (loading) return <AuthLoadingScreen />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (!isAdmin) return <Navigate to="/dashboard" replace />;
  return children;
}

function PublicOnlyRoute({ children }) {
  // Prevent logged-in users from going back to login/register screens.
  const { isAuthenticated, loading } = useAuth();
  if (loading) return children;
  return isAuthenticated ? <Navigate to="/dashboard" replace /> : children;
}

export default function App() {
  const { t, i18n } = useTranslation();

  useEffect(() => {
    // Monitoring is consent-aware. Re-initialize when cookie preferences change
    // so trackers are attached/removed according to the latest user choice.
    if (typeof window === 'undefined') return () => {};
    let cleanup = setupClientMonitoring();
    const handleConsentUpdate = () => {
      cleanup();
      cleanup = setupClientMonitoring();
    };

    window.addEventListener('cookie-consent-updated', handleConsentUpdate);
    return () => {
      window.removeEventListener('cookie-consent-updated', handleConsentUpdate);
      cleanup();
    };
  }, []);

  return (
    <>
      <Helmet>
        <html lang={i18n.language || 'en'} dir={i18n.dir(i18n.language || 'en')} />
        <title>{t('common.appName')}</title>
      </Helmet>

      {/* Skip to content link for accessibility */}
      <a href="#main-content" className="skip-to-content" tabIndex={0}>
        {t('accessibility.skipToContent')}
      </a>

      <Suspense fallback={<AuthLoadingScreen />}>
        <Routes>
          {/* Public routes: available without authentication */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/blog" element={<BlogListPage />} />
          <Route path="/blog/:slug" element={<BlogPostPage />} />
          <Route path="/pricing" element={<PricingPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms-of-use" element={<TermsOfUsePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/docs" element={<ApiDocsPage />} />
          <Route path="/accessibility" element={<AccessibilityPage />} />
          <Route path="/website-compliance" element={<WebsiteCompliancePage />} />
          <Route path="/offline" element={<OfflinePage />} />
          <Route path="/simulateur" element={<SimulateurPage />} />
          <Route path="/visites/projets" element={<ProtectedRoute><VisitProjectsPage /></ProtectedRoute>} />
          <Route path="/visites/projets/:projectId" element={<ProtectedRoute><VisitProjectDetailPage /></ProtectedRoute>} />
          <Route path="/visites/nouvelle" element={<ProtectedRoute><VisitFormPage /></ProtectedRoute>} />
          <Route path="/visites/:visitId" element={<ProtectedRoute><VisitFormPage /></ProtectedRoute>} />
          <Route path="/visites/:visitId/edit" element={<ProtectedRoute><VisitFormPage /></ProtectedRoute>} />

          {/* Auth routes: only for visitors who are not already logged in */}
          <Route path="/login" element={<PublicOnlyRoute><LoginPage /></PublicOnlyRoute>} />
          <Route path="/register" element={<PublicOnlyRoute><RegisterPage /></PublicOnlyRoute>} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />

          {/* Protected routes: require user session (or offline snapshot where allowed) */}
          <Route path="/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />
          <Route path="/dashboard" element={<ProtectedRoute allowOfflineSnapshot><DashboardPage /></ProtectedRoute>} />
          <Route path="/profile" element={<ProtectedRoute allowOfflineSnapshot><ProfilePage /></ProtectedRoute>} />
          <Route path="/feedback" element={<ProtectedRoute><FeedbackPage /></ProtectedRoute>} />
          <Route path="/privacy" element={<ProtectedRoute><GdprPage /></ProtectedRoute>} />
          <Route path="/payment/success" element={<ProtectedRoute><PaymentSuccessPage /></ProtectedRoute>} />
          <Route path="/new-feature" element={<ProtectedRoute><NewFeaturePage /></ProtectedRoute>} />

          {/* Admin routes: require authenticated admin role */}
          <Route path="/admin" element={<AdminRoute><AdminDashboardPage /></AdminRoute>} />
          <Route path="/admin/status" element={<AdminRoute><AdminStatusPage /></AdminRoute>} />
          <Route path="/admin/settings" element={<AdminRoute><Navigate to="/admin/settings/platform" replace /></AdminRoute>} />
          <Route path="/admin/users" element={<AdminRoute><AdminUsersPage /></AdminRoute>} />
          <Route path="/admin/features" element={<AdminRoute><AdminFeaturesPage /></AdminRoute>} />
          <Route path="/admin/blog" element={<AdminRoute><AdminBlogPage /></AdminRoute>} />
          <Route path="/admin/settings/platform" element={<AdminRoute><AdminPlatformSettingsPage /></AdminRoute>} />
          <Route path="/admin/settings/landing" element={<AdminRoute><AdminLandingPageEditorPage /></AdminRoute>} />
          <Route path="/admin/config" element={<AdminRoute><Navigate to="/admin/settings/platform" replace /></AdminRoute>} />
          <Route path="/admin/revenue" element={<AdminRoute><AdminMrrPage /></AdminRoute>} />
          <Route path="/admin/monitoring" element={<AdminRoute><AdminMonitoringPage /></AdminRoute>} />
          <Route path="/admin/audit" element={<AdminRoute><AdminAuditPage /></AdminRoute>} />
          <Route path="/admin/feedback" element={<AdminRoute><AdminFeedbackPage /></AdminRoute>} />
          <Route path="/admin/integrations/payments" element={<AdminRoute><AdminPaymentsSetupPage /></AdminRoute>} />
          <Route path="/admin/integrations/support" element={<AdminRoute><AdminSupportChatPage /></AdminRoute>} />
          <Route path="/admin/integrations/zendesk" element={<AdminRoute><Navigate to="/admin/integrations/support" replace /></AdminRoute>} />
          <Route path="/admin/integrations/chatwoot" element={<AdminRoute><Navigate to="/admin/integrations/support" replace /></AdminRoute>} />
          <Route path="/admin/integrations/cognito" element={<AdminRoute><AdminCognitoSetupPage /></AdminRoute>} />
          <Route path="/admin/setup/environment" element={<AdminRoute><Navigate to="/admin/settings/platform" replace /></AdminRoute>} />
          <Route path="/admin/environment" element={<AdminRoute><Navigate to="/admin/settings/platform" replace /></AdminRoute>} />

          {/* 404 */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>

      {/* App-level helpers rendered on every page */}
      <OfflineBanner />
      <RouteAuditTracker />
      <CookieConsent />
      <SupportWidget />
    </>
  );
}
