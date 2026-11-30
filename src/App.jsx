import React, { useState, useEffect } from 'react';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CompetitionProvider } from './context/CompetitionContext';
import DashboardLayout from './components/DashboardLayout';
import ErrorBoundary from './components/ErrorBoundary';
import StageGateway from './components/StageGateway';

import Landing from './pages/Landing';
import Login from './pages/Login';
import Competitions from './pages/Competitions';
import PublicRegistration from './pages/PublicRegistration';
import Participants from './pages/Participants';
import Results from './pages/Results';
import Committees from './pages/Committees';
import DownloadCertificate from './pages/DownloadCertificate';
import VerifyCertificate from './pages/VerifyCertificate';
import CertificateDesigner from './pages/CertificateDesigner';
import Admin from './pages/Admin';
import NetworkCompetition from './pages/NetworkCompetition';
import UserManagement from './pages/UserManagement';
import Register from './pages/Register';
import DistrictManagement from './pages/DistrictManagement';
import MyScoringTasks from './pages/MyScoringTasks';
import ChangeRequests from './pages/ChangeRequests';
import ScheduleAndDocs from './pages/ScheduleAndDocs';
import SchoolPhotosHub from './pages/SchoolPhotosHub';
import ReportsHub from './pages/ReportsHub';
import SchoolDashboard from './pages/SchoolDashboard';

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
        return <Register setCurrentPath={setCurrentPath} />;
      case '/participants':
        return <Participants setCurrentPath={setCurrentPath} />;
      case '/results':
        return <Results setCurrentPath={setCurrentPath} />;
      case '/committees':
        return <Committees setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/network':
        return <NetworkCompetition setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/my-tasks':
        return <MyScoringTasks setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/petitions':
        return <ChangeRequests setCurrentPath={setCurrentPath} currentPath={currentPath} />;
      case '/schedule':
        return <ScheduleAndDocs setCurrentPath={setCurrentPath} currentPath={currentPath} />;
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
        return <DownloadCertificate setCurrentPath={setCurrentPath} />;
      case '/verify':
        return <VerifyCertificate setCurrentPath={setCurrentPath} />;
      case '/admin/users':
        return <UserManagement setCurrentPath={setCurrentPath} />;
      case '/admin/designer':
        return <CertificateDesigner setCurrentPath={setCurrentPath} />;
      case '/admin':
        return <Admin setCurrentPath={setCurrentPath} />;
      case '/login':
        return <Login setCurrentPath={setCurrentPath} currentPath={currentPath} />;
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
        {renderPage()}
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
