import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { MotionConfig } from 'framer-motion';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { SoundProvider } from './contexts/SoundContext';
import { ThemeProvider } from './contexts/ThemeContext';
import { ToastProvider } from './contexts/ToastContext';
import { AppShell } from './components/AppShell';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoadingBlock } from './components/ui';

const LandingPage = lazy(() => import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })));
const AuthPage = lazy(() => import('./pages/AuthPage').then((m) => ({ default: m.AuthPage })));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage').then((m) => ({ default: m.OnboardingPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const SyllabusPage = lazy(() => import('./pages/SyllabusPage').then((m) => ({ default: m.SyllabusPage })));
const ExamPrepPage = lazy(() => import('./pages/ExamPrepPage').then((m) => ({ default: m.ExamPrepPage })));
const PyqPage = lazy(() => import('./pages/PyqPage').then((m) => ({ default: m.PyqPage })));
const PlannerPage = lazy(() => import('./pages/PlannerPage').then((m) => ({ default: m.PlannerPage })));
const ExamRescuePage = lazy(() => import('./pages/ExamRescuePage').then((m) => ({ default: m.ExamRescuePage })));
const AttendancePage = lazy(() => import('./pages/AttendancePage').then((m) => ({ default: m.AttendancePage })));
const AssignmentsPage = lazy(() => import('./pages/AssignmentsPage').then((m) => ({ default: m.AssignmentsPage })));
const TutorPage = lazy(() => import('./pages/TutorPage').then((m) => ({ default: m.TutorPage })));
const FocusPage = lazy(() => import('./pages/FocusPage').then((m) => ({ default: m.FocusPage })));
const WellbeingPage = lazy(() => import('./pages/WellbeingPage').then((m) => ({ default: m.WellbeingPage })));
const AgentCenterPage = lazy(() => import('./pages/AgentCenterPage').then((m) => ({ default: m.AgentCenterPage })));
const ResearchPage = lazy(() => import('./pages/ResearchPage').then((m) => ({ default: m.ResearchPage })));
const KnowledgeGraphPage = lazy(() => import('./pages/KnowledgeGraphPage').then((m) => ({ default: m.KnowledgeGraphPage })));
const CognitiveMemoryPage = lazy(() => import('./pages/CognitiveMemoryPage').then((m) => ({ default: m.CognitiveMemoryPage })));
const DigitalTwinPage = lazy(() => import('./pages/DigitalTwinPage').then((m) => ({ default: m.DigitalTwinPage })));
const MlLabPage = lazy(() => import('./pages/MlLabPage').then((m) => ({ default: m.MlLabPage })));
const InsightsNetworkPage = lazy(() => import('./pages/InsightsNetworkPage').then((m) => ({ default: m.InsightsNetworkPage })));
const NotificationsPage = lazy(() => import('./pages/NotificationsPage').then((m) => ({ default: m.NotificationsPage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

const ProtectedShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-[var(--edv-bg)] flex items-center justify-center"><LoadingBlock /></div>;
  if (!profile) return <Navigate to="/auth" replace />;
  return <AppShell>{children}</AppShell>;
};

const ProtectedRaw: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { profile, loading } = useAuth();
  if (loading) return <div className="min-h-screen bg-[var(--edv-bg)] flex items-center justify-center"><LoadingBlock /></div>;
  if (!profile) return <Navigate to="/auth" replace />;
  return <>{children}</>;
};

export const AppRoutes: React.FC = () => (
  <Suspense fallback={<div className="min-h-screen bg-[var(--edv-bg)] flex items-center justify-center"><LoadingBlock /></div>}>
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/auth" element={<AuthPage />} />
      <Route path="/onboarding" element={<ProtectedRaw><OnboardingPage /></ProtectedRaw>} />
      <Route path="/dashboard" element={<ProtectedShell><DashboardPage /></ProtectedShell>} />
      <Route path="/profile" element={<ProtectedShell><ProfilePage /></ProtectedShell>} />
      <Route path="/syllabus" element={<ProtectedShell><SyllabusPage /></ProtectedShell>} />
      <Route path="/exam-prep" element={<ProtectedShell><ExamPrepPage /></ProtectedShell>} />
      <Route path="/pyq" element={<ProtectedShell><PyqPage /></ProtectedShell>} />
      <Route path="/planner" element={<ProtectedShell><PlannerPage /></ProtectedShell>} />
      <Route path="/exam-rescue" element={<ProtectedShell><ExamRescuePage /></ProtectedShell>} />
      <Route path="/attendance" element={<ProtectedShell><AttendancePage /></ProtectedShell>} />
      <Route path="/assignments" element={<ProtectedShell><AssignmentsPage /></ProtectedShell>} />
      <Route path="/tutor" element={<ProtectedShell><TutorPage /></ProtectedShell>} />
      <Route path="/focus" element={<ProtectedShell><FocusPage /></ProtectedShell>} />
      <Route path="/wellbeing" element={<ProtectedShell><WellbeingPage /></ProtectedShell>} />
      <Route path="/agents" element={<ProtectedShell><AgentCenterPage /></ProtectedShell>} />
      <Route path="/research" element={<ProtectedShell><ResearchPage /></ProtectedShell>} />
      <Route path="/knowledge-graph" element={<ProtectedShell><KnowledgeGraphPage /></ProtectedShell>} />
      <Route path="/cognitive-memory" element={<ProtectedShell><CognitiveMemoryPage /></ProtectedShell>} />
      <Route path="/digital-twin" element={<ProtectedShell><DigitalTwinPage /></ProtectedShell>} />
      <Route path="/ml-lab" element={<ProtectedShell><MlLabPage /></ProtectedShell>} />
      <Route path="/insights-network" element={<ProtectedShell><InsightsNetworkPage /></ProtectedShell>} />
      <Route path="/notifications" element={<ProtectedShell><NotificationsPage /></ProtectedShell>} />
      <Route path="/settings" element={<ProtectedShell><SettingsPage /></ProtectedShell>} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  </Suspense>
);

export function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <SoundProvider>
            <ToastProvider>
              <AuthProvider>
                <BrowserRouter>
                  <AppRoutes />
                </BrowserRouter>
              </AuthProvider>
            </ToastProvider>
          </SoundProvider>
        </ThemeProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}

export default App;
