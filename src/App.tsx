/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './contexts/AuthContext.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Footer } from './components/Footer.tsx';
import { GlobalSearchModal } from './components/GlobalSearchModal.tsx';

import { HomePage } from './pages/HomePage.tsx';
import { ClassesCurriculumPage } from './pages/ClassesCurriculumPage.tsx';
import { NotesLibraryPage } from './pages/NotesLibraryPage.tsx';
import { AiTutorPage } from './pages/AiTutorPage.tsx';
import { QuizPracticePage } from './pages/QuizPracticePage.tsx';
import { LanguageHubPage } from './pages/LanguageHubPage.tsx';
import { SchoolsNetworkPage } from './pages/SchoolsNetworkPage.tsx';
import { ActivitiesLabsPage } from './pages/ActivitiesLabsPage.tsx';
import { OfficialResourcesPage } from './pages/OfficialResourcesPage.tsx';
import { AboutGovernancePage } from './pages/AboutGovernancePage.tsx';
import { GmailHubPage } from './pages/GmailHubPage.tsx';

import { RoleLoginPage } from './pages/RoleLoginPage.tsx';
import { RegisterPage } from './pages/RegisterPage.tsx';
import { StudentDashboardPage } from './pages/StudentDashboardPage.tsx';
import { TeacherDashboardPage } from './pages/TeacherDashboardPage.tsx';
import { SchoolAdminDashboardPage } from './pages/SchoolAdminDashboardPage.tsx';
import { SuperAdminDashboardPage } from './pages/SuperAdminDashboardPage.tsx';
import { ParentDashboardPage } from './pages/ParentDashboardPage.tsx';

const ScrollToTop: React.FC = () => {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname, hash]);
  return null;
};

const AppShell: React.FC = () => {
  const [searchOpen, setSearchOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F8FC] text-[#0F172A]">
      <ScrollToTop />
      <Navbar onOpenSearch={() => setSearchOpen(true)} />
      <GlobalSearchModal open={searchOpen} onClose={() => setSearchOpen(false)} />
      <div className="flex-1">
        <ErrorBoundary>
          <Routes>
            {/* Public Educational Portal */}
            <Route path="/" element={<HomePage />} />
            <Route path="/classes" element={<ClassesCurriculumPage />} />
            <Route path="/notes" element={<NotesLibraryPage />} />
            <Route path="/ai" element={<AiTutorPage />} />
            <Route path="/quiz" element={<QuizPracticePage />} />
            <Route path="/language" element={<LanguageHubPage />} />
            <Route path="/schools" element={<SchoolsNetworkPage />} />
            <Route path="/network" element={<SchoolsNetworkPage />} />
            <Route path="/activities" element={<ActivitiesLabsPage />} />
            <Route path="/official-resources" element={<OfficialResourcesPage />} />
            <Route path="/about" element={<AboutGovernancePage />} />
            <Route path="/mail" element={<GmailHubPage />} />

            {/* Unified Registration & Role Login Entry Points */}
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<Navigate to="/login/student" replace />} />
            <Route path="/login/student" element={<RoleLoginPage portalRole="student" />} />
            <Route path="/login/teacher" element={<RoleLoginPage portalRole="teacher" />} />
            <Route path="/login/school" element={<RoleLoginPage portalRole="school_admin" />} />
            <Route path="/login/parent" element={<RoleLoginPage portalRole="parent" />} />
            <Route path="/login/admin" element={<RoleLoginPage portalRole="super_admin" />} />

            {/* Role-Based Protected Dashboards */}
            <Route path="/student/dashboard" element={<StudentDashboardPage />} />
            <Route path="/teacher/dashboard" element={<TeacherDashboardPage />} />
            <Route path="/school/dashboard" element={<SchoolAdminDashboardPage />} />
            <Route path="/parent/dashboard" element={<ParentDashboardPage />} />
            <Route path="/admin/dashboard" element={<SuperAdminDashboardPage />} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </ErrorBoundary>
      </div>
      <Footer />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <AppShell />
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
