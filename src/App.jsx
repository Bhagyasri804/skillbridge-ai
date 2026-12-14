import React, { useState, useEffect, useCallback } from 'react';
import SkillCategories from "./SkillCategories";
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import Toast from './components/Toast';
import HomePage from './views/HomePage';
import DashboardPage from './views/DashboardPage';
import AssessmentPage from './views/AssessmentPage';
import CareersPage from './views/CareersPage';
import RoadmapPage from './views/RoadmapPage';
import LoginPage from './views/LoginPage';
import RegisterPage from './views/RegisterPage';
import AdminDashboardPage from './views/dashboards/AdminDashboardPage';
import MentorDashboardPage from './views/dashboards/MentorDashboardPage';
import RecruiterDashboardPage from './views/dashboards/RecruiterDashboardPage';
import PlacementDashboardPage from './views/dashboards/PlacementDashboardPage';
import { AuthProvider, useAuth } from './context/AuthContext';
import { storageService } from './services/storageService';
import { studentService } from './services/roleServices';
import authService from './services/authService';
import { calculateJobReadinessScore } from './services/recommendationEngine';
import {
  ROLES,
  ROLE_PAGE_GUARDS,
  PAGE_TO_PATH,
  PATH_TO_PAGE,
  getDashboardPageForRole
} from './utils/roles';
import { Sparkles } from 'lucide-react';

function getInitialPageFromUrl() {
  if (typeof window === 'undefined') return 'home';
  const pathname = window.location.pathname.replace(/\/+$/, '') || '/';
  return PATH_TO_PAGE[pathname] || 'home';
}

function AppContent() {
  const { user, setUser, loading, isAuthenticated, logout } = useAuth();

  const [activePage, setActivePage] = useState(getInitialPageFromUrl);
  const [userSkills, setUserSkills] = useState(() => storageService.getUserSkills());
  const [targetCareerId, setTargetCareerId] = useState(() => storageService.getTargetCareer());
  const [roadmapProgress, setRoadmapProgress] = useState(() => storageService.getRoadmapProgress());
  const [userProfile, setUserProfile] = useState(() => storageService.getUserProfile());
  const [institutions, setInstitutions] = useState([]);
  const [mentorFeedback, setMentorFeedback] = useState([]);

  // Toast feedback state
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = 'success') => {
    setToast({ message, type });
  }, []);

  // Sync browser back/forward buttons
  useEffect(() => {
    const onPopState = () => {
      setActivePage(getInitialPageFromUrl());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Hydrate Student data & institutions from SQLite when authenticated as STUDENT
  useEffect(() => {
    let isMounted = true;

    async function hydrateStudentData() {
      if (!isAuthenticated || !user) {
        setMentorFeedback([]);
        return;
      }

      if (user.role === ROLES.STUDENT) {
        try {
          const [dashData, instList] = await Promise.all([
            studentService.getDashboardData(),
            authService.getInstitutions()
          ]);
          if (!isMounted) return;

          if (dashData?.profile) {
            setUserProfile({
              ...dashData.profile,
              name: user.name,
              email: user.email
            });
            if (dashData.profile.targetCareerId) {
              setTargetCareerId(dashData.profile.targetCareerId);
            }
          }
          if (Array.isArray(dashData?.skills)) {
            setUserSkills(dashData.skills);
          }
          if (Array.isArray(dashData?.roadmapProgress)) {
            setRoadmapProgress(dashData.roadmapProgress);
          }
          if (Array.isArray(dashData?.mentorFeedback)) {
            setMentorFeedback(dashData.mentorFeedback);
          }
          setInstitutions(instList || []);
        } catch (err) {
          console.error('Failed to hydrate student data from backend:', err);
        }
      } else {
        setUserProfile(prev => ({
          ...prev,
          name: user.name,
          email: user.email
        }));
      }
    }

    hydrateStudentData();
    return () => { isMounted = false; };
  }, [isAuthenticated, user]);

  // Auto-dismiss toast
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => {
      setToast(null);
    }, 3800);
    return () => clearTimeout(timer);
  }, [toast]);

  // Skill updates (persisted to SQLite for authenticated STUDENT)
  const handleSaveSkills = async (updatedSkills) => {
    setUserSkills(updatedSkills);
    if (isAuthenticated && user?.role === ROLES.STUDENT) {
      try {
        const res = await studentService.saveSkills(updatedSkills);
        if (Array.isArray(res?.skills)) setUserSkills(res.skills);
      } catch (err) {
        showToast(err.message || 'Failed to sync skills to database.', 'error');
      }
    } else {
      storageService.saveUserSkills(updatedSkills);
    }
  };

  // Target career update
  const handleSetTargetCareer = async (careerId) => {
    setTargetCareerId(careerId);
    if (isAuthenticated && user?.role === ROLES.STUDENT) {
      try {
        await studentService.setTargetCareer(careerId);
      } catch (err) {
        showToast(err.message || 'Failed to save target career.', 'error');
      }
    } else {
      storageService.saveTargetCareer(careerId);
    }
  };

  // Roadmap progress toggle
  const handleToggleRoadmapItem = async (itemId) => {
    if (isAuthenticated && user?.role === ROLES.STUDENT) {
      try {
        const res = await studentService.toggleRoadmapItem(itemId, targetCareerId);
        if (Array.isArray(res?.roadmapProgress)) {
          setRoadmapProgress(res.roadmapProgress);
        }
      } catch (err) {
        showToast(err.message || 'Failed to save roadmap milestone.', 'error');
      }
    } else {
      const updated = storageService.toggleRoadmapItem(itemId);
      setRoadmapProgress(updated);
    }
  };

  // Profile update
  const handleUpdateProfile = async (profile) => {
    setUserProfile(profile);
    if (isAuthenticated && user?.role === ROLES.STUDENT) {
      try {
        const res = await studentService.updateProfile({
          name: profile.name,
          college: profile.college,
          graduationYear: profile.graduationYear,
          institutionId: profile.institutionId,
          departmentId: profile.departmentId,
          shareWithRecruiters: profile.shareWithRecruiters
        });
        if (res?.profile) {
          setUserProfile(res.profile);
          setUser(prev => (prev ? { ...prev, name: res.profile.name } : prev));
        }
      } catch (err) {
        showToast(err.message || 'Failed to update profile.', 'error');
      }
    } else {
      storageService.saveUserProfile(profile);
    }
  };

  // Reset data
  const handleResetData = async () => {
    if (isAuthenticated && user?.role === ROLES.STUDENT) {
      try {
        const res = await studentService.resetProgress();
        setUserSkills(res.skills || []);
        setTargetCareerId(res.profile?.targetCareerId || 'frontend-developer');
        setRoadmapProgress(res.roadmapProgress || []);
        showToast('Student skills and roadmap progress reset.', 'info');
      } catch (err) {
        showToast(err.message || 'Failed to reset student data.', 'error');
      }
    } else {
      storageService.resetAllData();
      setUserSkills(storageService.getUserSkills());
      setTargetCareerId(storageService.getTargetCareer());
      setRoadmapProgress(storageService.getRoadmapProgress());
      setUserProfile(storageService.getUserProfile());
      showToast('Platform preferences reset to factory defaults', 'info');
    }
  };

  // Navigation with strict authentication and role-based route protection
  const handleNavigate = (pageId, overrideUser = null) => {
    const activeUser = overrideUser || user;
    const authed = Boolean(activeUser);
    let nextPage = pageId;

    const allowedRoles = ROLE_PAGE_GUARDS[pageId];
    if (allowedRoles) {
      if (!authed) {
        showToast('Please sign in or create an account to access this area.', 'info');
        nextPage = 'login';
      } else if (!allowedRoles.includes(activeUser.role)) {
        showToast(`Access restricted. Redirecting to your ${activeUser.role} workspace.`, 'error');
        nextPage = getDashboardPageForRole(activeUser.role);
      }
    } else if (authed && (pageId === 'login' || pageId === 'register')) {
      nextPage = getDashboardPageForRole(activeUser.role);
    }

    setActivePage(nextPage);
    const nextPath = PAGE_TO_PATH[nextPage] || '/';
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Logout handler
  const handleLogout = async () => {
    try {
      await logout();
      setUserSkills(storageService.getUserSkills());
      setTargetCareerId(storageService.getTargetCareer());
      setRoadmapProgress(storageService.getRoadmapProgress());
      setUserProfile(storageService.getUserProfile());
      setMentorFeedback([]);
      showToast('Logged out successfully.', 'info');
      setActivePage('login');
      window.history.pushState({}, '', PAGE_TO_PATH.login);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      showToast('Failed to log out completely.', 'error');
    }
  };

  const readinessScore = calculateJobReadinessScore(userSkills, roadmapProgress.length);

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#080B14] text-slate-100">
        <div className="flex flex-col items-center gap-4 animate-pulse">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-tr from-purple-600 to-indigo-600 flex items-center justify-center shadow-xl shadow-purple-900/50 border border-purple-400/30">
            <Sparkles className="w-7 h-7 text-white" />
          </div>
          <p className="text-sm font-semibold tracking-wider text-purple-300">
            Initializing SkillBridge AI...
          </p>
        </div>
      </div>
    );
  }

  // Render-level protection against unauthorized route access
  let effectivePage = activePage;
  const currentGuard = ROLE_PAGE_GUARDS[activePage];
  if (currentGuard) {
    if (!isAuthenticated) {
      effectivePage = 'login';
    } else if (!currentGuard.includes(user?.role)) {
      effectivePage = getDashboardPageForRole(user?.role);
    }
  } else if (isAuthenticated && (activePage === 'login' || activePage === 'register')) {
    effectivePage = getDashboardPageForRole(user?.role);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#080B14] text-slate-100 font-sans selection:bg-purple-600/30 selection:text-purple-200">
      {/* Navigation Bar */}
      <Navbar
        activePage={effectivePage}
        setActivePage={handleNavigate}
        readinessScore={readinessScore}
        onLogout={handleLogout}
      />

      {/* Main Content View Switcher */}
      <main className="flex-1">
        {effectivePage === 'home' && (
          <>
            <HomePage
              onNavigate={handleNavigate}
              userSkillsCount={userSkills.length}
            />
            <SkillCategories />
          </>
        )}

        {effectivePage === 'login' && (
          <LoginPage
            onNavigate={handleNavigate}
            showToast={showToast}
          />
        )}

        {effectivePage === 'register' && (
          <RegisterPage
            onNavigate={handleNavigate}
            showToast={showToast}
          />
        )}

        {/* STUDENT DASHBOARD (preserved intact) */}
        {effectivePage === 'dashboard' && isAuthenticated && user?.role === ROLES.STUDENT && (
          <DashboardPage
            userSkills={userSkills}
            targetCareerId={targetCareerId}
            setTargetCareerId={handleSetTargetCareer}
            roadmapProgress={roadmapProgress}
            userProfile={userProfile}
            onUpdateProfile={handleUpdateProfile}
            onNavigate={handleNavigate}
            onResetData={handleResetData}
            showToast={showToast}
            institutions={institutions}
            mentorFeedback={mentorFeedback}
          />
        )}

        {/* ADMIN DASHBOARD */}
        {effectivePage === 'admin-dashboard' && isAuthenticated && user?.role === ROLES.ADMIN && (
          <AdminDashboardPage showToast={showToast} />
        )}

        {/* MENTOR DASHBOARD */}
        {effectivePage === 'mentor-dashboard' && isAuthenticated && user?.role === ROLES.MENTOR && (
          <MentorDashboardPage showToast={showToast} />
        )}

        {/* RECRUITER DASHBOARD */}
        {effectivePage === 'recruiter-dashboard' && isAuthenticated && user?.role === ROLES.RECRUITER && (
          <RecruiterDashboardPage showToast={showToast} />
        )}

        {/* PLACEMENT OFFICER DASHBOARD */}
        {effectivePage === 'placement-dashboard' && isAuthenticated && user?.role === ROLES.PLACEMENT_OFFICER && (
          <PlacementDashboardPage showToast={showToast} />
        )}

        {effectivePage === 'assessment' && isAuthenticated && user?.role === ROLES.STUDENT && (
          <AssessmentPage
            userSkills={userSkills}
            onSaveSkills={handleSaveSkills}
            onNavigate={handleNavigate}
            showToast={showToast}
          />
        )}

        {effectivePage === 'careers' && (
          <CareersPage
            userSkills={userSkills}
            targetCareerId={targetCareerId}
            setTargetCareerId={handleSetTargetCareer}
            onNavigate={handleNavigate}
            showToast={showToast}
          />
        )}

        {effectivePage === 'roadmap' && (
          <RoadmapPage
            targetCareerId={targetCareerId}
            setTargetCareerId={handleSetTargetCareer}
            roadmapProgress={roadmapProgress}
            onToggleRoadmapItem={handleToggleRoadmapItem}
            onNavigate={handleNavigate}
            showToast={showToast}
          />
        )}
      </main>

      {/* Persistent Footer */}
      <Footer onNavigate={handleNavigate} />

      {/* Toast Alert */}
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}
