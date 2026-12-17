import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  GraduationCap,
  BookOpen,
  Building2,
  Users,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { signInWithGoogle, registerWithEmail } from '../lib/firebase.ts';
import { GoogleSignInButton } from '../components/GoogleSignInButton.tsx';
import {
  fetchVerifiedSchools,
  registerSchool,
  createParentLinkRequest,
} from '../lib/firestoreService.ts';
import {
  SUPPORTED_LANGUAGES,
  INDIAN_STATES,
  CLASS_LEVELS,
  SEED_SCHOOLS,
} from '../data/curriculum.ts';
import type { School } from '../types/index.ts';

type RegistrableRole = 'student' | 'teacher' | 'school_admin' | 'parent';

const ROLE_OPTIONS: {
  id: RegistrableRole;
  label: string;
  desc: string;
  icon: React.FC<{ className?: string }>;
}[] = [
  { id: 'student', label: 'Student', desc: 'Classes 1–12 learners across India', icon: GraduationCap },
  { id: 'teacher', label: 'Teacher', desc: 'Verified educators & note contributors', icon: BookOpen },
  { id: 'school_admin', label: 'Register a School', desc: 'Institutional onboarding & network', icon: Building2 },
  { id: 'parent', label: 'Parent / Guardian', desc: 'Follow authorized child milestones', icon: Users },
];

export const RegisterPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { firebaseUser, profile, saveUserProfile, preferredLanguage } = useAuth();

  const initialRoleParam = searchParams.get('role');
  const initialRole: RegistrableRole =
    initialRoleParam === 'teacher' ||
    initialRoleParam === 'school_admin' ||
    initialRoleParam === 'parent'
      ? initialRoleParam
      : 'student';

  const [role, setRole] = useState<RegistrableRole>(initialRole);
  const [schools, setSchools] = useState<School[]>(SEED_SCHOOLS);

  // Auth fields (only needed if user is not already signed in)
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Common profile fields
  const [fullName, setFullName] = useState('');
  const [board, setBoard] = useState<'CBSE' | 'ICSE' | 'ISC' | 'NCERT' | 'State Board'>('CBSE');
  const [classLevel, setClassLevel] = useState('Class 10');
  const [selectedSchoolId, setSelectedSchoolId] = useState(SEED_SCHOOLS[0]?.id || 'independent');
  const [customSchoolName, setCustomSchoolName] = useState('');
  const [stateName, setStateName] = useState('Karnataka');
  const [city, setCity] = useState('');
  const [language, setLanguage] = useState(preferredLanguage || 'English');
  const [parentalConsent, setParentalConsent] = useState(false);

  // Teacher fields
  const [subjectsTaught, setSubjectsTaught] = useState('');
  const [classesTaught, setClassesTaught] = useState('Classes 9–12');

  // School registration fields
  const [schoolOfficialName, setSchoolOfficialName] = useState('');
  const [schoolAddress, setSchoolAddress] = useState('');
  const [schoolDistrict, setSchoolDistrict] = useState('');
  const [schoolOfficialEmail, setSchoolOfficialEmail] = useState('');
  const [schoolPhone, setSchoolPhone] = useState('');
  const [schoolStudentCount, setSchoolStudentCount] = useState('600');
  const [schoolDescription, setSchoolDescription] = useState('');

  // Parent link optional fields
  const [childName, setChildName] = useState('');
  const [childEmail, setChildEmail] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);

  useEffect(() => {
    if (firebaseUser) {
      if (!fullName && firebaseUser.displayName) setFullName(firebaseUser.displayName);
      if (!email && firebaseUser.email) setEmail(firebaseUser.email);
    }
  }, [firebaseUser, fullName, email]);

  useEffect(() => {
    fetchVerifiedSchools()
      .then((live) => {
        if (live.length > 0) {
          const map = new Map<string, School>();
          SEED_SCHOOLS.forEach((s) => map.set(s.id, s));
          live.forEach((s) => map.set(s.id, s));
          setSchools(Array.from(map.values()));
        }
      })
      .catch(() => {
        // Seed schools remain available
      });
  }, []);

  const handleGoogleAuth = async () => {
    setError(null);
    setSubmitting(true);
    try {
      const cred = await signInWithGoogle();
      if (cred.user.displayName && !fullName) setFullName(cred.user.displayName);
      if (cred.user.email) setEmail(cred.user.email);
      setInfo('Google account connected. Complete your academic profile below to finish setup.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to connect Google account.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (fullName.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    if (role === 'student' && !parentalConsent) {
      setError('Please confirm parental/guardian awareness and DPDP Act 2023 privacy consent to continue.');
      return;
    }

    if (role === 'school_admin' && schoolOfficialName.trim().length < 3) {
      setError('Please enter the official name of your school.');
      return;
    }

    setSubmitting(true);
    try {
      let currentUser = firebaseUser;
      if (!currentUser) {
        if (!email.trim() || password.length < 6) {
          setError('Please sign in with Google above or enter an email and password (minimum 6 characters).');
          setSubmitting(false);
          return;
        }
        try {
          currentUser = await registerWithEmail(email, password);
        } catch (authErr) {
          const code = (authErr as { code?: string })?.code || '';
          if (code === 'auth/operation-not-allowed') {
            setError(
              'Email & Password registration is not enabled in this Firebase project yet. Please click "Connect with Google" at the top of this form to register instantly.',
            );
          } else if (code === 'auth/email-already-in-use') {
            setError('An account with this email already exists. Please use the Login page instead.');
          } else {
            setError(authErr instanceof Error ? authErr.message : 'Unable to create account.');
          }
          setSubmitting(false);
          return;
        }
      }

      let resolvedSchoolId = selectedSchoolId;
      let resolvedSchoolName =
        selectedSchoolId === 'independent'
          ? customSchoolName.trim() || 'Independent Learner'
          : schools.find((s) => s.id === selectedSchoolId)?.name || 'Independent Learner';

      if (role === 'school_admin') {
        resolvedSchoolName = schoolOfficialName.trim();
        resolvedSchoolId = await registerSchool({
          name: resolvedSchoolName,
          board,
          address: schoolAddress.trim(),
          city: city.trim() || 'Bengaluru',
          district: schoolDistrict.trim() || city.trim() || 'Urban',
          state: stateName,
          officialEmail: schoolOfficialEmail.trim() || currentUser.email || email,
          contactPhone: schoolPhone.trim(),
          adminName: fullName.trim(),
          description: schoolDescription.trim(),
          studentCount: Number(schoolStudentCount) || 500,
        });
      }

      await saveUserProfile({
        email: currentUser.email || email.trim(),
        fullName: fullName.trim(),
        role,
        classLevel: role === 'student' ? classLevel : undefined,
        board,
        schoolId: role === 'parent' ? undefined : resolvedSchoolId,
        schoolName: role === 'parent' ? undefined : resolvedSchoolName,
        state: stateName,
        city: city.trim() || undefined,
        preferredLanguage: language,
        subjectsTaught: role === 'teacher' ? subjectsTaught.trim() || 'Mathematics, Science' : undefined,
        classesTaught: role === 'teacher' ? classesTaught.trim() || 'Classes 9–12' : undefined,
        verificationStatus: role === 'student' || role === 'parent' ? 'verified' : 'pending',
        parentalConsentConfirmed: role === 'student' ? parentalConsent : undefined,
      });

      if (role === 'parent' && childName.trim().length >= 2 && childEmail.trim().includes('@')) {
        try {
          await createParentLinkRequest({
            studentName: childName.trim(),
            studentEmail: childEmail.trim(),
          });
        } catch {
          // Non-fatal; parent can also request link from Parent Dashboard
        }
      }

      const targetMap: Record<RegistrableRole, string> = {
        student: '/student/dashboard',
        teacher: '/teacher/dashboard',
        school_admin: '/school/dashboard',
        parent: '/parent/dashboard',
      };
      navigate(targetMap[role]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save registration details.');
    } finally {
      setSubmitting(false);
    }
  };

  if (profile) {
    const dest =
      profile.role === 'teacher'
        ? '/teacher/dashboard'
        : profile.role === 'school_admin'
          ? '/school/dashboard'
          : profile.role === 'super_admin'
            ? '/admin/dashboard'
            : profile.role === 'parent'
              ? '/parent/dashboard'
              : '/student/dashboard';

    return (
      <div className="min-h-[70vh] bg-[#F5F8FC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center">
          <CheckCircle2 className="w-12 h-12 text-[#0F9D9A] mx-auto mb-4" />
          <h1 className="text-2xl font-bold text-[#0F172A] font-heading">Profile Already Active</h1>
          <p className="text-sm text-[#475569] mt-2">
            You are signed in as <span className="font-semibold text-[#0F172A]">{profile.fullName}</span> ({profile.role.replace('_', ' ')}).
          </p>
          <Link
            to={dest}
            className="mt-6 w-full py-3 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm inline-flex items-center justify-center gap-2"
          >
            Go to My Dashboard
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F5F8FC] py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-8">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#2563EB] mb-2">
            GyanSetu Education Network · Onboarding
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-[#142B4A] font-heading">
            Join India’s Connected Learning Network
          </h1>
          <p className="text-sm text-[#475569] mt-2 max-w-2xl mx-auto">
            Create your Student, Teacher, School, or Parent account. Platform Super Admin access is restricted and cannot be self-registered.
          </p>
        </div>

        {/* Role Selector Grid */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-8">
          {ROLE_OPTIONS.map((opt) => {
            const Icon = opt.icon;
            const active = role === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRole(opt.id)}
                className={`p-4 rounded-2xl border text-left transition-colors ${
                  active
                    ? 'bg-[#142B4A] text-white border-[#142B4A]'
                    : 'bg-white text-[#0F172A] border-[#E2E8F0] hover:border-[#2563EB]'
                }`}
              >
                <Icon className={`w-5 h-5 mb-2 ${active ? 'text-[#60A5FA]' : 'text-[#2563EB]'}`} />
                <div className="font-semibold text-sm">{opt.label}</div>
                <div className={`text-xs mt-1 ${active ? 'text-[#CBD5E1]' : 'text-[#64748B]'}`}>{opt.desc}</div>
              </button>
            );
          })}
        </div>

        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 sm:p-8 shadow-sm">
          {error && (
            <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-start gap-2.5">
              <AlertCircle className="w-5 h-5 shrink-0 text-red-600 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {info && (
            <div className="mb-6 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-800 flex items-start gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-600 mt-0.5" />
              <span>{info}</span>
            </div>
          )}

          {/* Step 1: Account Connection */}
          <div className="mb-8 pb-6 border-b border-[#E2E8F0]">
            <h2 className="text-base font-bold text-[#142B4A] mb-3">
              1. Account Credentials
            </h2>
            {firebaseUser ? (
              <div className="p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <CheckCircle2 className="w-5 h-5 text-[#0F9D9A]" />
                  <div>
                    <p className="text-sm font-semibold text-[#0F172A]">Connected as {firebaseUser.email}</p>
                    <p className="text-xs text-[#64748B]">Complete your profile details below to activate your dashboard.</p>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <GoogleSignInButton
                  onClick={handleGoogleAuth}
                  disabled={submitting}
                  label={submitting ? 'Connecting...' : 'Sign in with Google'}
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] mb-1">Or Register with Email</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@school.edu.in"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#475569] mb-1">Create Password (6+ chars)</label>
                    <input
                      type="password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Minimum 6 characters"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Step 2: Role-specific Profile Details */}
          <form onSubmit={handleSubmit} className="space-y-5">
            <h2 className="text-base font-bold text-[#142B4A]">
              2. {ROLE_OPTIONS.find((r) => r.id === role)?.label} Profile Details
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">
                  {role === 'school_admin' ? 'School Administrator Full Name *' : 'Full Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g., Aarav Sharma"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Preferred Language *</label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                >
                  {SUPPORTED_LANGUAGES.map((l) => (
                    <option key={l.code} value={l.name}>
                      {l.name} ({l.native})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {role === 'student' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Class (1–12) *</label>
                    <select
                      value={classLevel}
                      onChange={(e) => setClassLevel(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                    >
                      {CLASS_LEVELS.map((cls) => (
                        <option key={cls} value={cls}>
                          {cls}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Education Board *</label>
                    <select
                      value={board}
                      onChange={(e) => setBoard(e.target.value as typeof board)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                    >
                      <option value="NCERT">NCERT</option>
                      <option value="CBSE">CBSE</option>
                      <option value="ICSE">ICSE</option>
                      <option value="ISC">ISC</option>
                      <option value="State Board">State Board</option>
                    </select>
                  </div>
                </div>
              </>
            )}

            {(role === 'student' || role === 'teacher') && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">School</label>
                  <select
                    value={selectedSchoolId}
                    onChange={(e) => setSelectedSchoolId(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                  >
                    {schools.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name} ({s.city})
                      </option>
                    ))}
                    <option value="independent">Other / Independent School</option>
                  </select>
                </div>
                {selectedSchoolId === 'independent' ? (
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Enter School Name</label>
                    <input
                      type="text"
                      value={customSchoolName}
                      onChange={(e) => setCustomSchoolName(e.target.value)}
                      placeholder="Your school name"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Board</label>
                    <select
                      value={board}
                      onChange={(e) => setBoard(e.target.value as typeof board)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                    >
                      <option value="CBSE">CBSE</option>
                      <option value="ICSE">ICSE</option>
                      <option value="ISC">ISC</option>
                      <option value="NCERT">NCERT</option>
                      <option value="State Board">State Board</option>
                    </select>
                  </div>
                )}
              </div>
            )}

            {role === 'teacher' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Subjects Taught *</label>
                  <input
                    type="text"
                    required
                    value={subjectsTaught}
                    onChange={(e) => setSubjectsTaught(e.target.value)}
                    placeholder="e.g., Physics, Science, Mathematics"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Classes Taught *</label>
                  <input
                    type="text"
                    required
                    value={classesTaught}
                    onChange={(e) => setClassesTaught(e.target.value)}
                    placeholder="e.g., Classes 9–12"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
              </div>
            )}

            {role === 'school_admin' && (
              <div className="space-y-4 p-5 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#142B4A]">
                  Institutional Verification Details
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Official School Name *</label>
                    <input
                      type="text"
                      required
                      value={schoolOfficialName}
                      onChange={(e) => setSchoolOfficialName(e.target.value)}
                      placeholder="e.g., Vidya Mandir Public School"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Affiliated Board *</label>
                    <select
                      value={board}
                      onChange={(e) => setBoard(e.target.value as typeof board)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                    >
                      <option value="CBSE">CBSE</option>
                      <option value="ICSE">ICSE</option>
                      <option value="ISC">ISC</option>
                      <option value="NCERT">NCERT</option>
                      <option value="State Board">State Board</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Official School Email *</label>
                    <input
                      type="email"
                      required
                      value={schoolOfficialEmail}
                      onChange={(e) => setSchoolOfficialEmail(e.target.value)}
                      placeholder="principal@school.edu.in"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Contact Phone</label>
                    <input
                      type="tel"
                      value={schoolPhone}
                      onChange={(e) => setSchoolPhone(e.target.value)}
                      placeholder="+91 80 2345 6789"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">District</label>
                    <input
                      type="text"
                      value={schoolDistrict}
                      onChange={(e) => setSchoolDistrict(e.target.value)}
                      placeholder="e.g., Bengaluru Urban"
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Approximate Students</label>
                    <input
                      type="number"
                      min={10}
                      max={50000}
                      value={schoolStudentCount}
                      onChange={(e) => setSchoolStudentCount(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">School Address</label>
                  <input
                    type="text"
                    value={schoolAddress}
                    onChange={(e) => setSchoolAddress(e.target.value)}
                    placeholder="Street address, area, PIN code"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">About the School</label>
                  <textarea
                    rows={3}
                    value={schoolDescription}
                    onChange={(e) => setSchoolDescription(e.target.value)}
                    placeholder="Academic strengths, STEM clubs, language programs, and collaboration interests..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                  />
                </div>
              </div>
            )}

            {role === 'parent' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Child’s Full Name (Optional)</label>
                  <input
                    type="text"
                    value={childName}
                    onChange={(e) => setChildName(e.target.value)}
                    placeholder="Child’s name for link request"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Child’s Student Email (Optional)</label>
                  <input
                    type="email"
                    value={childEmail}
                    onChange={(e) => setChildEmail(e.target.value)}
                    placeholder="child@school.edu.in"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                  />
                </div>
              </div>
            )}

            {/* Location */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">State / UT *</label>
                <select
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                >
                  {INDIAN_STATES.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">City / Town</label>
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="e.g., Pune, Jaipur, Kochi"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                />
              </div>
            </div>

            {role === 'student' && (
              <label className="flex items-start gap-3 p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={parentalConsent}
                  onChange={(e) => setParentalConsent(e.target.checked)}
                  className="mt-1 rounded border-[#94A3B8] text-[#2563EB]"
                />
                <span className="text-xs text-[#334155] leading-relaxed">
                  <strong>Parental / Guardian Awareness & Data Privacy (DPDP Act 2023 Awareness):</strong> I confirm that my parent or legal guardian is aware of this student account (if under 18), and I agree to GyanSetu’s ad-free, non-profiling student safety and privacy guidelines.
                </span>
              </label>
            )}

            {(role === 'teacher' || role === 'school_admin') && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                <span>
                  Accounts for Teachers and Schools begin in <strong>Pending Verification</strong> status until reviewed by the School Admin or GyanSetu Super Admin. You can access your dashboard immediately while verification completes.
                </span>
              </div>
            )}

            <div className="pt-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {submitting ? 'Creating Account...' : 'Complete Registration'}
                <ArrowRight className="w-4 h-4" />
              </button>
              <Link to={`/login/${role === 'school_admin' ? 'school' : role}`} className="text-sm font-semibold text-[#475569] hover:text-[#142B4A]">
                Already registered? Sign in here
              </Link>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
