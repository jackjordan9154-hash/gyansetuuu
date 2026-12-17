import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import {
  BookOpen,
  ChevronDown,
  Menu,
  Search,
  Sparkles,
  X,
  LogOut,
  LayoutDashboard,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { db, signInWithGoogle, SUPER_ADMIN_EMAIL } from '../lib/firebase.ts';
import { GoogleSignInButton } from './GoogleSignInButton.tsx';
import type { UserProfile, UserRole } from '../types/index.ts';

interface NavbarProps {
  onOpenSearch: () => void;
}

const PRIMARY_LINKS = [
  { label: 'Home', to: '/' },
  { label: 'Classes 1–12', to: '/classes' },
  { label: 'Study Materials', to: '/notes' },
  { label: 'GyanSetu AI', to: '/ai' },
  { label: 'Quiz & Practice', to: '/quiz' },
  { label: 'Gmail', to: '/mail' },
];

const MORE_LINKS = [
  { label: 'GyanSetu Mail (Gmail)', to: '/mail', desc: 'Read school circulars, reply & manage labels via Gmail' },
  { label: 'Explore Schools', to: '/schools', desc: 'Discover verified CBSE, ICSE, ISC & NCERT schools' },
  { label: 'School Network', to: '/network', desc: 'Inter-school partnerships & knowledge sharing' },
  { label: 'Language Hub', to: '/language', desc: 'Learn across 13 Indian languages with audio support' },
  { label: 'Activities & Labs', to: '/activities', desc: 'Exhibitions, competitions & interactive STEM labs' },
  { label: 'Official Resources', to: '/official-resources', desc: 'Direct links to NCERT, CBSE, CISCE & DIKSHA' },
  { label: 'About Us', to: '/about', desc: 'Mission, governance, privacy & accessibility' },
];

function getDashboardRoute(role?: UserRole, isSuperAdmin?: boolean): string {
  if (isSuperAdmin || role === 'super_admin') return '/admin/dashboard';
  if (role === 'teacher') return '/teacher/dashboard';
  if (role === 'school_admin') return '/school/dashboard';
  if (role === 'parent') return '/parent/dashboard';
  return '/student/dashboard';
}

export const Navbar: React.FC<NavbarProps> = ({ onOpenSearch }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [loginMenuOpen, setLoginMenuOpen] = useState(false);
  const [googleSigningIn, setGoogleSigningIn] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();
  const { firebaseUser, profile, isSuperAdmin, signOut } = useAuth();

  const dashboardRoute = profile
    ? getDashboardRoute(profile.role, isSuperAdmin)
    : isSuperAdmin
      ? '/admin/dashboard'
      : '/register';

  const isActive = (path: string) =>
    path === '/' ? location.pathname === '/' : location.pathname.startsWith(path);

  const handleQuickGoogleSignIn = async () => {
    setGoogleSigningIn(true);
    setLoginMenuOpen(false);
    setMobileOpen(false);
    try {
      const cred = await signInWithGoogle();
      const user = cred.user;
      const snap = await getDoc(doc(db, 'users', user.uid)).catch(() => null);
      if (snap && snap.exists()) {
        const loaded = snap.data() as UserProfile;
        navigate(
          getDashboardRoute(
            loaded.role,
            user.email === SUPER_ADMIN_EMAIL && user.emailVerified,
          ),
        );
      } else if (user.email === SUPER_ADMIN_EMAIL && user.emailVerified) {
        navigate('/admin/dashboard');
      } else {
        navigate('/register');
      }
    } catch {
      // User closed popup or blocked popups; fall back gracefully without breaking UI
    } finally {
      setGoogleSigningIn(false);
    }
  };

  const displayName =
    profile?.fullName ||
    firebaseUser?.displayName ||
    firebaseUser?.email?.split('@')[0] ||
    'Account';

  return (
    <header className="sticky top-0 z-40 bg-[#142B4A] text-white border-b border-white/10">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        {/* Brand Zone */}
        <Link
          to="/"
          className="flex items-center gap-2.5 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#60A5FA] rounded-lg"
        >
          <span className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center text-white font-bold">
            <BookOpen className="w-4 h-4" />
          </span>
          <span className="font-bold text-lg tracking-tight" style={{ fontFamily: 'Poppins, sans-serif' }}>
            GYANSETU
          </span>
        </Link>

        {/* Desktop Nav Zone */}
        <nav className="hidden lg:flex items-center gap-4 text-sm font-medium text-slate-200" aria-label="Main navigation">
          {PRIMARY_LINKS.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                isActive(item.to)
                  ? 'text-white border-[#60A5FA]'
                  : 'border-transparent hover:text-white hover:border-white/30'
              }`}
            >
              {item.label}
            </Link>
          ))}

          {/* More dropdown hosting remaining navigation destinations */}
          <div className="relative">
            <button
              type="button"
              onClick={() => {
                setMoreOpen((v) => !v);
                setLoginMenuOpen(false);
              }}
              className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 py-1 text-slate-200 hover:text-white transition-colors"
              aria-expanded={moreOpen}
            >
              More
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            {moreOpen && (
              <>
                <div className="fixed inset-0 z-10" onClick={() => setMoreOpen(false)} />
                <div className="absolute left-0 mt-2 w-72 bg-white text-[#172033] rounded-2xl border border-[#E2E8F0] shadow-xl p-2 z-20">
                  {MORE_LINKS.map((item) => (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMoreOpen(false)}
                      className="block px-3 py-2.5 rounded-xl hover:bg-[#F5F8FC] transition-colors"
                    >
                      <div className="text-sm font-semibold text-[#142B4A]">{item.label}</div>
                      <div className="text-xs text-[#64748B] mt-0.5">{item.desc}</div>
                    </Link>
                  ))}
                </div>
              </>
            )}
          </div>
        </nav>

        {/* Actions Zone */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onOpenSearch}
            className="inline-flex items-center gap-2 px-2.5 py-2 rounded-lg text-sm text-slate-200 hover:text-white hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
            aria-label="Search GyanSetu"
          >
            <Search className="w-4 h-4" />
            <span className="hidden xl:inline">Search</span>
          </button>

          {firebaseUser ? (
            <div className="hidden sm:flex items-center gap-2">
              <Link
                to={dashboardRoute}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                {firebaseUser.photoURL ? (
                  <img
                    src={firebaseUser.photoURL}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    className="w-5 h-5 rounded-full object-cover border border-white/30"
                  />
                ) : (
                  <LayoutDashboard className="w-4 h-4" />
                )}
                <span className="max-w-[120px] truncate">
                  {profile ? 'Dashboard' : 'Complete Setup'}
                </span>
              </Link>
              <button
                type="button"
                onClick={async () => {
                  await signOut();
                  navigate('/');
                }}
                className="p-2 rounded-lg text-slate-200 hover:text-white hover:bg-white/10 transition-colors"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2">
              <div className="relative">
                <button
                  type="button"
                  onClick={() => {
                    setLoginMenuOpen((v) => !v);
                    setMoreOpen(false);
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg text-sm font-medium text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
                >
                  Login
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {loginMenuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setLoginMenuOpen(false)} />
                    <div className="absolute right-0 mt-2 w-60 bg-white text-[#172033] rounded-2xl border border-[#E2E8F0] shadow-xl p-2 z-20 space-y-1">
                      <div className="pb-1.5 mb-1 border-b border-[#E2E8F0]">
                        <GoogleSignInButton
                          onClick={handleQuickGoogleSignIn}
                          disabled={googleSigningIn}
                          size="sm"
                          fullWidth
                          label={googleSigningIn ? 'Signing in...' : 'Sign in with Google'}
                        />
                      </div>
                      {[
                        { label: 'Student Login', to: '/login/student' },
                        { label: 'Teacher Login', to: '/login/teacher' },
                        { label: 'School Admin Login', to: '/login/school' },
                        { label: 'Parent Portal Login', to: '/login/parent' },
                        { label: 'Super Admin Login', to: '/login/admin' },
                      ].map((entry) => (
                        <Link
                          key={entry.to}
                          to={entry.to}
                          onClick={() => setLoginMenuOpen(false)}
                          className="block px-3 py-2 rounded-xl text-sm font-medium text-[#142B4A] hover:bg-[#F5F8FC] transition-colors"
                        >
                          {entry.label}
                        </Link>
                      ))}
                    </div>
                  </>
                )}
              </div>

              <GoogleSignInButton
                onClick={handleQuickGoogleSignIn}
                disabled={googleSigningIn}
                size="sm"
                label={googleSigningIn ? 'Signing in...' : 'Sign in with Google'}
              />
            </div>
          )}

          {/* Mobile Hamburger */}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="lg:hidden p-2 rounded-lg text-white hover:bg-white/10 transition-colors"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="lg:hidden bg-[#142B4A] border-t border-white/10 px-4 py-4 space-y-2 max-h-[80vh] overflow-y-auto">
          {[...PRIMARY_LINKS, ...MORE_LINKS].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={`block px-3 py-2.5 rounded-xl text-sm font-medium ${
                isActive(item.to) ? 'bg-[#2563EB] text-white' : 'text-slate-200 hover:bg-white/10'
              }`}
            >
              {item.label}
            </Link>
          ))}
          <div className="pt-3 mt-3 border-t border-white/10 grid grid-cols-2 gap-2">
            {firebaseUser ? (
              <>
                <Link
                  to={dashboardRoute}
                  onClick={() => setMobileOpen(false)}
                  className="col-span-2 text-center py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold"
                >
                  {profile ? `Open Dashboard (${displayName})` : 'Complete Profile Setup'}
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    await signOut();
                    setMobileOpen(false);
                    navigate('/');
                  }}
                  className="col-span-2 py-2.5 rounded-xl border border-white/20 text-white text-sm font-medium"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <div className="col-span-2 pb-1">
                  <GoogleSignInButton
                    onClick={handleQuickGoogleSignIn}
                    disabled={googleSigningIn}
                    fullWidth
                    label={googleSigningIn ? 'Signing in...' : 'Sign in with Google'}
                  />
                </div>
                <Link
                  to="/login/student"
                  onClick={() => setMobileOpen(false)}
                  className="text-center py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold"
                >
                  Student Login
                </Link>
                <Link
                  to="/login/teacher"
                  onClick={() => setMobileOpen(false)}
                  className="text-center py-2.5 rounded-xl bg-white/10 text-white text-sm font-medium"
                >
                  Teacher Login
                </Link>
                <Link
                  to="/login/school"
                  onClick={() => setMobileOpen(false)}
                  className="text-center py-2.5 rounded-xl bg-white/10 text-white text-sm font-medium"
                >
                  School Admin
                </Link>
                <Link
                  to="/register"
                  onClick={() => setMobileOpen(false)}
                  className="text-center py-2.5 rounded-xl bg-[#0F9D9A] text-white text-sm font-semibold"
                >
                  Register
                </Link>
              </>
            )}
          </div>
          <div className="pt-2 flex items-center justify-center gap-2 text-xs text-slate-300">
            <Sparkles className="w-3.5 h-3.5 text-[#60A5FA]" />
            <span>One Nation. Many Schools. One Learning Network.</span>
          </div>
        </div>
      )}
    </header>
  );
};
