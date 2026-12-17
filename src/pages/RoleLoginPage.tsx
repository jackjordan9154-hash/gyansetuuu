import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  GraduationCap,
  BookOpen,
  Building2,
  ShieldCheck,
  Users,
  Eye,
  EyeOff,
  ArrowRight,
  AlertCircle,
  CheckCircle2,
  Lock,
  Mail,
} from 'lucide-react';
import { doc, getDoc } from 'firebase/firestore';
import { useAuth } from '../contexts/AuthContext.tsx';
import {
  db,
  signInWithGoogle,
  signInWithEmail,
  resetUserPassword,
  SUPER_ADMIN_EMAIL,
} from '../lib/firebase.ts';
import { GoogleSignInButton } from '../components/GoogleSignInButton.tsx';
import type { UserProfile, UserRole } from '../types/index.ts';

interface RoleLoginPageProps {
  portalRole: UserRole;
}

const PORTAL_META: Record<
  UserRole,
  {
    title: string;
    subtitle: string;
    shortLabel: string;
    dashboardPath: string;
    path: string;
    image: string;
    guidance: string[];
    icon: React.FC<{ className?: string }>;
  }
> = {
  student: {
    title: 'Student Login',
    subtitle: 'Access your Classes 1–12 lessons, GyanSetu Notes, AI Tutor, Quizzes, Planner, and Progress Insights.',
    shortLabel: 'Student',
    dashboardPath: '/student/dashboard',
    path: '/login/student',
    image: '/src/assets/images/hero_indian_students_1797341996510.jpg',
    guidance: [
      'Explore NCERT, CBSE, ICSE, and ISC chapters with interactive practice and audio support.',
      'Download verified cross-school PUBLIC notes and access your school’s private materials.',
      'Track study plans, exam countdowns, and personal topic mastery privately.',
    ],
    icon: GraduationCap,
  },
  teacher: {
    title: 'Teacher Login',
    subtitle: 'Manage class assignments, grade submissions, publish verified notes, and prepare lessons with AI.',
    shortLabel: 'Teacher',
    dashboardPath: '/teacher/dashboard',
    path: '/login/teacher',
    image: '/src/assets/images/feature_teacher_classroom_1797342044936.jpg',
    guidance: [
      'Share original study materials either publicly across India or privately with your school.',
      'Create chapter quizzes, class assignments, and review student submissions in one workspace.',
      'Teacher accounts require school or platform verification before institutional badges appear.',
    ],
    icon: BookOpen,
  },
  school_admin: {
    title: 'School Login',
    subtitle: 'Coordinate your school profile, approve internal notes, post announcements, and connect with partner schools.',
    shortLabel: 'School',
    dashboardPath: '/school/dashboard',
    path: '/login/school',
    image: '/src/assets/images/feature_school_network_1797342039836.jpg',
    guidance: [
      'Strictly isolated school management: only your institution’s private resources and notices are accessible.',
      'Approve student and teacher uploads before they enter the national PUBLIC knowledge library.',
      'Send and accept moderated inter-school collaboration requests across India.',
    ],
    icon: Building2,
  },
  parent: {
    title: 'Parent & Guardian Login',
    subtitle: 'Follow verified child learning milestones, exam schedules, and school announcements safely.',
    shortLabel: 'Parent',
    dashboardPath: '/parent/dashboard',
    path: '/login/parent',
    image: '/src/assets/images/feature_language_library_1797342049611.jpg',
    guidance: [
      'Authorized parent-student links require verification before academic progress is displayed.',
      'View upcoming exam calendars and school notices in your preferred Indian language.',
      'Encouraging progress tracking without public student rankings or comparison.',
    ],
    icon: Users,
  },
  super_admin: {
    title: 'Super Admin Portal',
    subtitle: 'Restricted GyanSetu platform governance, school verification, moderation queue, and audit trail.',
    shortLabel: 'Admin',
    dashboardPath: '/admin/dashboard',
    path: '/login/admin',
    image: '/src/assets/images/feature_school_network_1797342039836.jpg',
    guidance: [
      'Restricted to authorized GyanSetu platform governance accounts with verified email credentials.',
      'Public Super Admin registration is disabled by system policy and Firestore security rules.',
      'All school approvals, resource moderation, and governance actions are recorded in the audit log.',
    ],
    icon: ShieldCheck,
  },
};

function getDashboardForRole(role?: UserRole): string {
  if (!role) return '/student/dashboard';
  return PORTAL_META[role]?.dashboardPath || '/student/dashboard';
}

function mapAuthError(err: unknown): string {
  const code = (err as { code?: string })?.code || '';
  const msg = err instanceof Error ? err.message : String(err);
  if (code === 'auth/popup-closed-by-user') return 'Sign-in window was closed before completing login.';
  if (code === 'auth/popup-blocked') return 'Pop-up was blocked by your browser. Please allow pop-ups and try again.';
  if (code === 'auth/operation-not-allowed') {
    return 'Email & Password sign-in is not enabled in this Firebase project yet. Please use "Continue with Google" above, or enable Email/Password in Firebase Console.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Incorrect email or password. Please check your credentials or use Forgot Password.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many login attempts. Please wait a few minutes before trying again.';
  }
  return msg || 'Unable to sign in right now. Please try again.';
}

export const RoleLoginPage: React.FC<RoleLoginPageProps> = ({ portalRole }) => {
  const navigate = useNavigate();
  const { firebaseUser, profile, authReady, isSuperAdmin, saveUserProfile, signOut } = useAuth();
  const meta = PORTAL_META[portalRole];
  const PortalIcon = meta.icon;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [showReset, setShowReset] = useState(false);
  const [resetEmail, setResetEmail] = useState('');

  useEffect(() => {
    setError(null);
    setInfo(null);
    setShowReset(false);
  }, [portalRole]);

  const handleGoogleLogin = async () => {
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      const cred = await signInWithGoogle();
      const user = cred.user;
      if (portalRole === 'super_admin') {
        if (user.email === SUPER_ADMIN_EMAIL && user.emailVerified) {
          navigate('/admin/dashboard');
        } else {
          setError('This Google account is not authorized for GyanSetu Super Admin governance.');
        }
        return;
      }

      const snap = await getDoc(doc(db, 'users', user.uid)).catch(() => null);
      if (snap && snap.exists()) {
        const existing = snap.data() as UserProfile;
        navigate(getDashboardForRole(existing.role));
      } else {
        navigate(`/register?role=${portalRole}`);
      }
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }
    setError(null);
    setInfo(null);
    setSubmitting(true);
    try {
      const user = await signInWithEmail(email, password);
      if (portalRole === 'super_admin') {
        if (user.email === SUPER_ADMIN_EMAIL && user.emailVerified) {
          navigate('/admin/dashboard');
        } else {
          setError('Unauthorized account or unverified email for Super Admin access.');
        }
        return;
      }
      navigate(meta.dashboardPath);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handlePasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) {
      setError('Enter your registered email address to receive a password reset link.');
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await resetUserPassword(resetEmail);
      setInfo('If an account exists for that email, a password reset link has been sent.');
      setShowReset(false);
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const handleBootstrapAdminProfile = async () => {
    if (!firebaseUser || !isSuperAdmin) return;
    setSubmitting(true);
    try {
      await saveUserProfile({
        email: firebaseUser.email || SUPER_ADMIN_EMAIL,
        fullName: firebaseUser.displayName || 'GyanSetu Super Admin',
        role: 'super_admin',
        preferredLanguage: 'English',
        verificationStatus: 'verified',
      });
      navigate('/admin/dashboard');
    } catch (err) {
      setError(mapAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  const roleTabs: UserRole[] = ['student', 'teacher', 'school_admin', 'parent', 'super_admin'];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F5F8FC] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto">
        {/* Role Switcher Navigation */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-8">
          {roleTabs.map((r) => {
            const tab = PORTAL_META[r];
            const active = r === portalRole;
            return (
              <Link
                key={r}
                to={tab.path}
                className={`px-4 py-2 rounded-xl text-sm font-semibold transition-colors ${
                  active
                    ? 'bg-[#142B4A] text-white'
                    : 'bg-white text-[#475569] border border-[#E2E8F0] hover:border-[#2563EB] hover:text-[#142B4A]'
                }`}
              >
                {tab.shortLabel} Portal
              </Link>
            );
          })}
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden shadow-sm">
          {/* Left Context Column */}
          <div className="lg:col-span-5 bg-[#142B4A] text-white p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3 mb-6">
                <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center">
                  <PortalIcon className="w-6 h-6 text-[#60A5FA]" />
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider text-[#93C5FD] font-semibold">
                    GyanSetu Education Network
                  </p>
                  <h1 className="text-xl font-bold font-heading">{meta.title}</h1>
                </div>
              </div>

              <p className="text-sm text-[#CBD5E1] leading-relaxed mb-6">{meta.subtitle}</p>

              <div className="rounded-xl overflow-hidden border border-white/10 mb-6 aspect-[16/10] bg-[#0F2038]">
                <img
                  src={meta.image}
                  alt={meta.title}
                  className="w-full h-full object-cover opacity-90"
                />
              </div>

              <ul className="space-y-3">
                {meta.guidance.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2.5 text-sm text-[#E2E8F0]">
                    <CheckCircle2 className="w-4 h-4 text-[#0F9D9A] shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-8 pt-5 border-t border-white/10 text-xs text-[#94A3B8]">
              Unified secure authentication · Role-based access protection · Independent Indian K-12 learning platform
            </div>
          </div>

          {/* Right Form Column */}
          <div className="lg:col-span-7 p-8 sm:p-10 flex flex-col justify-center">
            {authReady && firebaseUser ? (
              <div className="space-y-6">
                <div className="p-5 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                  <p className="text-xs font-semibold uppercase tracking-wider text-[#64748B] mb-1">
                    Active Session
                  </p>
                  <p className="text-base font-bold text-[#0F172A]">
                    {profile?.fullName || firebaseUser.displayName || firebaseUser.email}
                  </p>
                  <p className="text-sm text-[#475569]">{firebaseUser.email}</p>
                  {profile && (
                    <p className="text-xs text-[#0F9D9A] font-medium mt-2">
                      Role: {profile.role.replace('_', ' ')} · Status: {profile.verificationStatus}
                    </p>
                  )}
                </div>

                {portalRole === 'super_admin' && !isSuperAdmin ? (
                  <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-3">
                    <Lock className="w-5 h-5 shrink-0 mt-0.5 text-red-600" />
                    <div>
                      <p className="font-semibold">Restricted Governance Access</p>
                      <p className="mt-1">
                        Your current signed-in account does not hold Super Admin authorization. Sign out to switch accounts, or go to your own dashboard.
                      </p>
                    </div>
                  </div>
                ) : null}

                {portalRole === 'super_admin' && isSuperAdmin && !profile ? (
                  <button
                    type="button"
                    onClick={handleBootstrapAdminProfile}
                    disabled={submitting}
                    className="w-full py-3 px-4 rounded-xl bg-[#142B4A] hover:bg-[#1E3A5F] text-white font-semibold flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                  >
                    <ShieldCheck className="w-5 h-5" />
                    Initialize Super Admin Profile & Enter Console
                  </button>
                ) : profile ? (
                  <Link
                    to={portalRole === 'super_admin' && isSuperAdmin ? '/admin/dashboard' : getDashboardForRole(profile.role)}
                    className="w-full py-3 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    Continue to Your Dashboard
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                ) : portalRole !== 'super_admin' ? (
                  <Link
                    to={`/register?role=${portalRole}`}
                    className="w-full py-3 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold flex items-center justify-center gap-2 transition-colors"
                  >
                    Complete Your {meta.shortLabel} Profile
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                ) : null}

                <button
                  type="button"
                  onClick={() => signOut()}
                  className="w-full py-2.5 px-4 rounded-xl border border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC] text-sm font-semibold transition-colors"
                >
                  Sign Out & Switch Account
                </button>
              </div>
            ) : (
              <div>
                <div className="mb-6">
                  <h2 className="text-2xl font-bold text-[#0F172A] font-heading">
                    Sign in as {meta.shortLabel}
                  </h2>
                  <p className="text-sm text-[#475569] mt-1">
                    {portalRole === 'super_admin'
                      ? 'Authorized platform administrators only. Sign in with your verified governance account.'
                      : 'Sign in with Google for instant access or use your registered email and password.'}
                  </p>
                </div>

                {error && (
                  <div className="mb-5 p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
                    <span>{error}</span>
                  </div>
                )}

                {info && (
                  <div className="mb-5 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-600" />
                    <span>{info}</span>
                  </div>
                )}

                {/* Google Sign-In */}
                <GoogleSignInButton
                  onClick={handleGoogleLogin}
                  disabled={submitting}
                  fullWidth
                  label={submitting ? 'Signing in...' : 'Sign in with Google'}
                />

                <div className="relative my-6">
                  <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-[#E2E8F0]" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase tracking-wider">
                    <span className="bg-white px-3 text-[#64748B] font-medium">Or with Email</span>
                  </div>
                </div>

                {!showReset ? (
                  <form onSubmit={handleEmailLogin} className="space-y-4">
                    <div>
                      <label htmlFor="login-email" className="block text-sm font-semibold text-[#1E293B] mb-1.5">
                        Email Address
                      </label>
                      <div className="relative">
                        <Mail className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          id="login-email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="name@school.edu.in"
                          className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#CBD5E1] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label htmlFor="login-password" className="block text-sm font-semibold text-[#1E293B]">
                          Password
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setShowReset(true);
                            setResetEmail(email);
                          }}
                          className="text-xs font-semibold text-[#2563EB] hover:underline"
                        >
                          Forgot password?
                        </button>
                      </div>
                      <div className="relative">
                        <input
                          id="login-password"
                          type={showPassword ? 'text' : 'password'}
                          required
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="Enter your password"
                          className="w-full pl-4 pr-11 py-2.5 rounded-xl border border-[#CBD5E1] text-sm text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-[#64748B] hover:text-[#142B4A]"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full py-3 px-4 rounded-xl bg-[#142B4A] hover:bg-[#1E3A5F] text-white font-semibold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-60"
                    >
                      {submitting ? 'Verifying...' : `Sign In to ${meta.shortLabel} Dashboard`}
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </form>
                ) : (
                  <form onSubmit={handlePasswordReset} className="space-y-4 p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                    <p className="text-sm font-semibold text-[#0F172A]">Reset Your Password</p>
                    <input
                      type="email"
                      required
                      value={resetEmail}
                      onChange={(e) => setResetEmail(e.target.value)}
                      placeholder="Enter your registered email"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                    />
                    <div className="flex items-center gap-2">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] disabled:opacity-60"
                      >
                        Send Reset Link
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowReset(false)}
                        className="px-4 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm font-semibold text-[#475569]"
                      >
                        Cancel
                      </button>
                    </div>
                  </form>
                )}

                {portalRole !== 'super_admin' ? (
                  <div className="mt-6 pt-5 border-t border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-sm">
                    <span className="text-[#475569]">New to GyanSetu?</span>
                    <Link
                      to={`/register?role=${portalRole}`}
                      className="font-semibold text-[#2563EB] hover:underline inline-flex items-center gap-1"
                    >
                      Create {meta.shortLabel} Account
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                ) : (
                  <div className="mt-6 pt-5 border-t border-[#E2E8F0] text-xs text-[#64748B] flex items-center gap-2">
                    <Lock className="w-4 h-4 text-[#142B4A]" />
                    <span>Public registration is closed for Super Admin. Governance accounts are provisioned securely.</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
