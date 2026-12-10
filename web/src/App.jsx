import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DataProvider } from './context/DataContext';
import { canAccessNavKey } from './config/rolePermissions';
import Layout from './components/Layout';
import LoginPage from './pages/LoginPage';
import DashboardPage from './pages/DashboardPage';
import HomeMapPage from './pages/HomeMapPage';
import ProjectsPage from './pages/ProjectsPage';
import ProjectDetailPage from './pages/ProjectDetailPage';
import ReportsPage from './pages/ReportsPage';
import PropertyManagementPage from './pages/PropertyManagementPage';
import MasterManagementPage from './pages/MasterManagementPage';
import BudgetHeadPage from './pages/BudgetHeadPage';

function ProtectedRoute({ navKey, children }) {
  const { isAuthenticated, userRole } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (navKey && !canAccessNavKey(userRole, navKey)) {
    return <Navigate to="/" replace />;
  }
  return <Layout>{children}</Layout>;
}

function PublicOnlyLogin() {
  const { isAuthenticated } = useAuth();
  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }
  return <LoginPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <DataProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<PublicOnlyLogin />} />

            <Route
              path="/"
              element={
                <ProtectedRoute navKey="dashboard">
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/home"
              element={
                <ProtectedRoute navKey="home">
                  <HomeMapPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/projects"
              element={
                <ProtectedRoute navKey="projects">
                  <ProjectsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/projects/:id"
              element={
                <ProtectedRoute navKey="projects">
                  <ProjectDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/reports"
              element={
                <ProtectedRoute navKey="reports">
                  <ReportsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/property-management"
              element={
                <ProtectedRoute navKey="property">
                  <PropertyManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/master"
              element={
                <ProtectedRoute navKey="master">
                  <MasterManagementPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/budget-heads"
              element={
                <ProtectedRoute navKey="budget">
                  <BudgetHeadPage />
                </ProtectedRoute>
              }
            />

            {/* Any unknown or forbidden URL redirects cleanly to / */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </DataProvider>
    </AuthProvider>
  );
}
