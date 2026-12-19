import React, { useState, useEffect, Suspense } from 'react';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CompetitionProvider } from './context/CompetitionContext';
import DashboardLayout from './components/DashboardLayout';
import ErrorBoundary from './components/ErrorBoundary';
import StageGateway from './components/StageGateway';
import { lazyWithRetry } from './utils/lazyWithRetry';

// Route-level code-splitting with stale-chunk auto-recovery
const Landing = lazyWithRetry(() => import('./pages/Landing'));
const Login = lazyWithRetry(() => import('./pages/Login'));
const Competitions = lazyWithRetry(() => import('./pages/Competitions'));
const PublicRegistration = lazyWithRetry(() => import('./pages/PublicRegistration'));
const Participants = lazyWithRetry(() => import('./pages/Participants'));
const Results = lazyWithRetry(() => import('./pages/Results'));
const Committees = lazyWithRetry(() => import('./pages/Committees'));
const DownloadCertificate = lazyWithRetry(() => import('./pages/DownloadCertificate'));
const VerifyCertificate = lazyWithRetry(() => import('./pages/VerifyCertificate'));
const CertificateDesigner = lazyWithRetry(() => import('./pages/CertificateDesigner'));
const Admin = lazyWithRetry(() => import('./pages/Admin'));
const NetworkCompetition = lazyWithRetry(() => import('./pages/NetworkCompetition'));
const NetworkHub = lazyWithRetry(() => import('./pages/NetworkHub'));
const UserManagement = lazyWithRetry(() => import('./pages/UserManagement'));
const Register = lazyWithRetry(() => import('./pages/Register'));
const DistrictManagement = lazyWithRetry(() => import('./pages/DistrictManagement'));
const MyScoringTasks = lazyWithRetry(() => import('./pages/MyScoringTasks'));
const ChangeRequests = lazyWithRetry(() => import('./pages/ChangeRequests'));
const ScheduleAndDocs = lazyWithRetry(() => import('./pages/ScheduleAndDocs'));
const SchoolPhotosHub = lazyWithRetry(() => import('./pages/SchoolPhotosHub'));
const ReportsHub = lazyWithRetry(() => import('./pages/ReportsHub'));
const SchoolDashboard = lazyWithRetry(() => import('./pages/SchoolDashboard'));
const MatchDayDocs = lazyWithRetry(() => import('./pages/MatchDayDocs'));
const RegistrationSummary = lazyWithRetry(() => import('./pages/RegistrationSummary'));
const About = lazyWithRetry(() => import('./pages/About'));

const PageLoader = () => (
  <div className="flex flex-col items-center justify-center py-24 gap-3 text-slate-500">
    <div className="w-9 h-9 rounded-full border-3 border-blue-600 border-t-transparent animate-spin" />
    <p className="text-xs sm:text-sm font-bold font-prompt">กำลังโหลดหน้า...</p>
  </div>
);

const AppContent = () => {
  const [currentPath, setCurrentPath] = useState(() => {
    return window.location.pathname + window.location.search;
  });
  const [hasEnteredPortal, setHasEnteredPortal] = useState(false);

  const { user } = useAuth();

  const handleEnterStage = () => {
    setHasEnteredPortal(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleShowStageGateway = () => {
    setHasEnteredPortal(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Sync state to URL
  useEffect(() => {
    const relativeUrl = window.location.pathname + window.location.search;
    if (relativeUrl !== currentPath) {
      window.history.pushState(null, '', currentPath);
    }
  }, [currentPath]);

  // Sync back/forward browser buttons
  useEffect(() => {
    const handlePopState = () => {
      setCurrentPath(window.location.pathname + window.location.search);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  const renderPage = () => {
    const pathName = currentPath.split('?')[0];

    if (pathName.startsWith('/cert/')) {
      return <VerifyCertificate setCurrentPath={setCurrentPath} />;
    }

    switch (pathName) {
      case '/':
        return hasEnteredPortal ? (
          <Landing
            setCurrentPath={setCurrentPath}
            onShowStageGateway={handleShowStageGateway}
          />
        ) : (
          <StageGateway
            setCurrentPath={setCurrentPath}
            onEnterStage={handleEnterStage}
          />
        );
      case '/categories':
        return <Competitions setCurrentPath={setCurrentPath} defaultViewMode="grouped" />;
      case '/competitions':
        return <Competitions setCurrentPath={setCurrentPath} defaultViewMode="grid" />;
      case '/register':
        return <PublicRegistration setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/register-admin':
        return <Register setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/participants':
        return <Participants setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/registration-summary':
        return <RegistrationSummary setCurrentPath={setCurrentPath} />;
      case '/results':
        return <Results setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/committees':
        return <Committees setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/network':
        return <NetworkCompetition setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/network-hub':
        return <NetworkHub setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/my-tasks':
        return <MyScoringTasks setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/petitions':
        return <ChangeRequests setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/schedule':
        return <ScheduleAndDocs setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/matchday-docs':
        return <MatchDayDocs setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/school-photos':
        return <SchoolPhotosHub setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/school-dashboard':
        return <SchoolDashboard setCurrentPath={setCurrentPath} />;
      case '/reports':
        return <ReportsHub setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/district':
        return <DistrictManagement setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/schools':
        return <DistrictManagement setCurrentPath={setCurrentPath} currentPath="/district?tab=schools" />;
      case '/networks':
        return <DistrictManagement setCurrentPath={setCurrentPath} currentPath="/district?tab=networks" />;
      case '/download':
        return <DownloadCertificate setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/verify':
        return <VerifyCertificate setCurrentPath={setCurrentPath} />;
      case '/admin/users':
        return <UserManagement setCurrentPath={setCurrentPath} />;
      case '/admin/designer':
        return <CertificateDesigner setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/admin':
        return <Admin setCurrentPath={setCurrentPath} />;
      case '/login':
        return <Login setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/about':
        return <About setCurrentPath={setCurrentPath} />;
      default:
        return hasEnteredPortal ? (
          <Landing
            setCurrentPath={setCurrentPath}
            onShowStageGateway={handleShowStageGateway}
          />
        ) : (
          <StageGateway
            setCurrentPath={setCurrentPath}
            onEnterStage={handleEnterStage}
          />
        );
    }
  };

  return (
    <DashboardLayout currentPath={currentPath} setCurrentPath={setCurrentPath}>
      <ErrorBoundary
        resetKey={currentPath}
        onGoHome={() => {
          setHasEnteredPortal(false);
          setCurrentPath('/');
        }}
      >
        <Suspense fallback={<PageLoader />}>{renderPage()}</Suspense>
      </ErrorBoundary>
    </DashboardLayout>
  );
};

const App = () => {
  return (
    <ToastProvider>
      <AuthProvider>
        <CompetitionProvider>
          <AppContent />
        </CompetitionProvider>
      </AuthProvider>
    </ToastProvider>
  );
};

export default App;
