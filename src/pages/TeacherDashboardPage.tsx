import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  ClipboardList,
  CheckSquare,
  FileText,
  Sparkles,
  User,
  Plus,
  CheckCircle2,
  Clock,
  ArrowRight,
  Upload,
  Mail,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { signInWithGoogle } from '../lib/firebase.ts';
import { GoogleSignInButton } from '../components/GoogleSignInButton.tsx';
import {
  fetchSchoolAssignments,
  createAssignment,
  fetchSchoolSubmissions,
  gradeSubmission,
  fetchMyUploadedResources,
  createQuizDoc,
} from '../lib/firestoreService.ts';
import { CLASS_LEVELS, SUPPORTED_LANGUAGES } from '../data/curriculum.ts';
import type { Assignment, Submission, LearningResource, QuizQuestion } from '../types/index.ts';

type TeacherTab = 'overview' | 'assignments' | 'submissions' | 'quizzes' | 'resources' | 'profile';

export const TeacherDashboardPage: React.FC = () => {
  const { firebaseUser, profile, authReady, isSuperAdmin, updateUserProfileFields } = useAuth();
  const [activeTab, setActiveTab] = useState<TeacherTab>('overview');
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [myResources, setMyResources] = useState<LearningResource[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  // Create Assignment form
  const [asgTitle, setAsgTitle] = useState('');
  const [asgClass, setAsgClass] = useState('Class 10');
  const [asgSubject, setAsgSubject] = useState('Science');
  const [asgDue, setAsgDue] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 7);
    return d.toISOString().slice(0, 10);
  });
  const [asgMaxMarks, setAsgMaxMarks] = useState('25');
  const [asgDesc, setAsgDesc] = useState('');
  const [savingAsg, setSavingAsg] = useState(false);

  // Grading state
  const [gradingId, setGradingId] = useState<string | null>(null);
  const [marksInput, setMarksInput] = useState('20');
  const [feedbackInput, setFeedbackInput] = useState('');

  // Quiz builder state
  const [quizTitle, setQuizTitle] = useState('');
  const [quizBoard, setQuizBoard] = useState('CBSE');
  const [quizClass, setQuizClass] = useState('Class 10');
  const [quizSubject, setQuizSubject] = useState('Mathematics');
  const [quizDuration, setQuizDuration] = useState('15');
  const [quizVisibility, setQuizVisibility] = useState<'public' | 'school_private'>('public');
  const [qText, setQText] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qCorrect, setQCorrect] = useState('A');
  const [qExplanation, setQExplanation] = useState('');
  const [draftQuestions, setDraftQuestions] = useState<QuizQuestion[]>([]);
  const [savingQuiz, setSavingQuiz] = useState(false);

  // Profile fields
  const [editSubjects, setEditSubjects] = useState('');
  const [editClasses, setEditClasses] = useState('');
  const [editLang, setEditLang] = useState('English');

  useEffect(() => {
    if (profile) {
      setEditSubjects(profile.subjectsTaught || '');
      setEditClasses(profile.classesTaught || '');
      setEditLang(profile.preferredLanguage || 'English');
    }
  }, [profile]);

  const loadTeacherData = async () => {
    if (!firebaseUser || !profile) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [resList, asgList, subList] = await Promise.all([
        fetchMyUploadedResources().catch(() => []),
        profile.schoolId ? fetchSchoolAssignments(profile.schoolId).catch(() => []) : Promise.resolve([]),
        profile.schoolId ? fetchSchoolSubmissions(profile.schoolId).catch(() => []) : Promise.resolve([]),
      ]);
      setMyResources(resList);
      setAssignments(asgList);
      setSubmissions(subList);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authReady) loadTeacherData();
  }, [authReady, firebaseUser?.uid, profile?.schoolId]);

  const handleCreateAssignment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || asgTitle.trim().length < 3) return;
    setSavingAsg(true);
    setStatusMsg(null);
    try {
      await createAssignment({
        teacherName: profile.fullName,
        schoolId: profile.schoolId || 'independent',
        classLevel: asgClass,
        subject: asgSubject,
        title: asgTitle.trim(),
        description: asgDesc.trim(),
        dueDate: asgDue,
        maxMarks: Number(asgMaxMarks) || 25,
      });
      setAsgTitle('');
      setAsgDesc('');
      setStatusMsg('Assignment published to your school students.');
      await loadTeacherData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to create assignment.');
    } finally {
      setSavingAsg(false);
    }
  };

  const handleGradeSubmission = async (subId: string) => {
    try {
      await gradeSubmission(subId, Number(marksInput) || 0, feedbackInput.trim() || 'Reviewed.');
      setGradingId(null);
      setFeedbackInput('');
      setStatusMsg('Submission graded and feedback saved.');
      await loadTeacherData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to save grade.');
    }
  };

  const handleAddDraftQuestion = () => {
    if (!qText.trim() || !qOptA.trim() || !qOptB.trim()) return;
    const options = [qOptA.trim(), qOptB.trim(), qOptC.trim(), qOptD.trim()].filter(Boolean);
    const answerIndex = qCorrect === 'A' ? 0 : qCorrect === 'B' ? 1 : qCorrect === 'C' ? 2 : 3;
    const correctAnswer = options[answerIndex] || options[0];
    setDraftQuestions((prev) => [
      ...prev,
      {
        id: `q_${Date.now()}_${prev.length}`,
        type: 'mcq',
        topic: quizSubject,
        question: qText.trim(),
        options,
        correctAnswer,
        explanation: qExplanation.trim() || 'Review the textbook concept for this question.',
        marks: 1,
      },
    ]);
    setQText('');
    setQOptA('');
    setQOptB('');
    setQOptC('');
    setQOptD('');
    setQExplanation('');
  };

  const handlePublishQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !quizTitle.trim() || draftQuestions.length === 0) {
      setStatusMsg('Enter a quiz title and add at least one question before publishing.');
      return;
    }
    setSavingQuiz(true);
    try {
      await createQuizDoc({
        title: quizTitle.trim(),
        category: 'Chapter Quiz',
        board: quizBoard,
        classLevel: quizClass,
        subject: quizSubject,
        durationMinutes: Number(quizDuration) || 15,
        creatorName: profile.fullName,
        schoolId: profile.schoolId || 'independent',
        visibility: quizVisibility,
        questions: draftQuestions,
      });
      setQuizTitle('');
      setDraftQuestions([]);
      setStatusMsg('Quiz published to GyanSetu Quiz Practice!');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to publish quiz.');
    } finally {
      setSavingQuiz(false);
    }
  };

  const handleSaveTeacherProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await updateUserProfileFields({
        subjectsTaught: editSubjects.trim(),
        classesTaught: editClasses.trim(),
        preferredLanguage: editLang,
      });
      setStatusMsg('Teacher profile saved.');
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to update profile.');
    }
  };

  if (!authReady) {
    return <div className="min-h-[60vh] flex items-center justify-center bg-[#F5F8FC] text-sm text-[#475569]">Loading Teacher Workspace...</div>;
  }

  if (!firebaseUser) {
    return (
      <div className="min-h-[70vh] bg-[#F5F8FC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center">
          <BookOpen className="w-10 h-10 text-[#2563EB] mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-[#142B4A] font-heading">Teacher Dashboard</h1>
          <p className="text-sm text-[#475569] mt-2">
            Sign in with your Teacher account to create assignments, grade student submissions, build quizzes, and publish verified study notes.
          </p>
          <div className="mt-6 space-y-3">
            <GoogleSignInButton onClick={() => signInWithGoogle().catch(() => {})} fullWidth />
            <Link to="/login/teacher" className="w-full py-2.5 px-4 rounded-xl border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#142B4A] font-semibold text-sm inline-flex items-center justify-center gap-2">
              Teacher Email Login <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!profile || (profile.role !== 'teacher' && !isSuperAdmin)) {
    return (
      <div className="min-h-[70vh] bg-[#F5F8FC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center">
          <h1 className="text-xl font-bold text-[#142B4A] font-heading">Teacher Role Required</h1>
          <p className="text-sm text-[#475569] mt-2">
            {profile
              ? `Your current account is registered as "${profile.role.replace('_', ' ')}".`
              : 'Complete Teacher registration to activate your educator dashboard.'}
          </p>
          <div className="mt-6 flex flex-col gap-2">
            {!profile ? (
              <Link to="/register?role=teacher" className="py-2.5 px-4 rounded-xl bg-[#2563EB] text-white text-sm font-semibold">
                Register as Teacher
              </Link>
            ) : (
              <Link to="/student/dashboard" className="py-2.5 px-4 rounded-xl bg-[#142B4A] text-white text-sm font-semibold">
                Go to Your Dashboard
              </Link>
            )}
          </div>
        </div>
      </div>
    );
  }

  const pendingSubmissions = submissions.filter((s) => s.status === 'submitted');

  return (
    <div className="min-h-screen bg-[#F5F8FC] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Verification Banner */}
        <div className="bg-[#142B4A] text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
              Teacher Workspace · {profile.schoolName || 'Independent Educator'}
            </p>
            <h1 className="text-2xl font-bold font-heading mt-1">{profile.fullName}</h1>
            <p className="text-sm text-[#CBD5E1] mt-1">
              {profile.subjectsTaught || 'General Subjects'} · {profile.classesTaught || 'Classes 1–12'} · Verification:{' '}
              <span className="font-semibold text-white uppercase">{profile.verificationStatus}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/notes" className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center gap-2">
              <Upload className="w-4 h-4" /> Upload Study Notes
            </Link>
            <Link to="/ai" className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold inline-flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#60A5FA]" /> AI Lesson Prep
            </Link>
            <Link to="/mail" className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold inline-flex items-center gap-2">
              <Mail className="w-4 h-4 text-[#60A5FA]" /> Gmail
            </Link>
          </div>
        </div>

        {profile.verificationStatus === 'pending' && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Your educator account is awaiting institutional verification by your School Admin or GyanSetu Super Admin. You can prepare assignments, quizzes, and study materials now.
            </span>
          </div>
        )}

        {statusMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center justify-between">
            <span>{statusMsg}</span>
            <button type="button" onClick={() => setStatusMsg(null)} className="text-xs font-semibold underline">Dismiss</button>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'overview', label: 'Overview', icon: BookOpen },
              { id: 'assignments', label: 'Assignments', icon: ClipboardList },
              { id: 'submissions', label: `Submissions (${pendingSubmissions.length})`, icon: CheckCircle2 },
              { id: 'quizzes', label: 'Create Quiz', icon: CheckSquare },
              { id: 'resources', label: 'My Notes', icon: FileText },
              { id: 'profile', label: 'Profile', icon: User },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 transition-colors ${
                  activeTab === t.id
                    ? 'bg-[#142B4A] text-white'
                    : 'bg-white text-[#334155] border border-[#E2E8F0] hover:border-[#2563EB]'
                }`}
              >
                <Icon className="w-4 h-4" />
                {t.label}
              </button>
            );
          })}
        </div>

        {activeTab === 'overview' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                <p className="text-xs font-semibold text-[#64748B]">Active Assignments</p>
                <p className="text-2xl font-bold text-[#142B4A] mt-1 tabular-nums">{assignments.length}</p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                <p className="text-xs font-semibold text-[#64748B]">Pending Submissions</p>
                <p className="text-2xl font-bold text-[#2563EB] mt-1 tabular-nums">{pendingSubmissions.length}</p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                <p className="text-xs font-semibold text-[#64748B]">Total Submissions</p>
                <p className="text-2xl font-bold text-[#0F9D9A] mt-1 tabular-nums">{submissions.length}</p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                <p className="text-xs font-semibold text-[#64748B]">Uploaded Resources</p>
                <p className="text-2xl font-bold text-[#7C3AED] mt-1 tabular-nums">{myResources.length}</p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                <h2 className="text-base font-bold text-[#142B4A] mb-3">Quick Teaching Actions</h2>
                <div className="space-y-2.5">
                  <button type="button" onClick={() => setActiveTab('assignments')} className="w-full p-3.5 rounded-xl border border-[#E2E8F0] hover:border-[#2563EB] text-left flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#0F172A]">Post a Class Assignment</span>
                    <ArrowRight className="w-4 h-4 text-[#2563EB]" />
                  </button>
                  <button type="button" onClick={() => setActiveTab('quizzes')} className="w-full p-3.5 rounded-xl border border-[#E2E8F0] hover:border-[#2563EB] text-left flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#0F172A]">Author a Chapter Quiz</span>
                    <ArrowRight className="w-4 h-4 text-[#2563EB]" />
                  </button>
                  <Link to="/notes" className="w-full p-3.5 rounded-xl border border-[#E2E8F0] hover:border-[#2563EB] text-left flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#0F172A]">Upload Public or School-Private Notes</span>
                    <ArrowRight className="w-4 h-4 text-[#2563EB]" />
                  </Link>
                </div>
              </div>

              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                <h2 className="text-base font-bold text-[#142B4A] mb-3">Recent Activity</h2>
                {loading ? (
                  <p className="text-sm text-[#64748B]">Loading records...</p>
                ) : submissions.length === 0 && assignments.length === 0 ? (
                  <p className="text-sm text-[#64748B]">Create your first assignment or upload study notes to see activity here.</p>
                ) : (
                  <div className="space-y-2.5">
                    {assignments.slice(0, 3).map((a) => (
                      <div key={a.id} className="p-3 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                        <p className="text-sm font-semibold text-[#0F172A]">{a.title}</p>
                        <p className="text-xs text-[#64748B]">{a.classLevel} · {a.subject} · Due {a.dueDate}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'assignments' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] p-6">
              <h2 className="text-lg font-bold text-[#142B4A] font-heading">Create Class Assignment</h2>
              <form onSubmit={handleCreateAssignment} className="mt-4 space-y-3.5">
                <input
                  type="text"
                  required
                  value={asgTitle}
                  onChange={(e) => setAsgTitle(e.target.value)}
                  placeholder="Assignment title *"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                />
                <div className="grid grid-cols-2 gap-3">
                  <select value={asgClass} onChange={(e) => setAsgClass(e.target.value)} className="px-3 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white">
                    {CLASS_LEVELS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                  <input
                    type="text"
                    required
                    value={asgSubject}
                    onChange={(e) => setAsgSubject(e.target.value)}
                    placeholder="Subject *"
                    className="px-3 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <input type="date" value={asgDue} onChange={(e) => setAsgDue(e.target.value)} className="px-3 py-2.5 rounded-xl border border-[#CBD5E1] text-sm" />
                  <input type="number" min={1} max={500} value={asgMaxMarks} onChange={(e) => setAsgMaxMarks(e.target.value)} placeholder="Max marks" className="px-3 py-2.5 rounded-xl border border-[#CBD5E1] text-sm" />
                </div>
                <textarea
                  rows={4}
                  value={asgDesc}
                  onChange={(e) => setAsgDesc(e.target.value)}
                  placeholder="Instructions, chapters covered, and rubric expectations..."
                  className="w-full p-3.5 rounded-xl border border-[#CBD5E1] text-sm"
                />
                <button type="submit" disabled={savingAsg} className="w-full py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold">
                  {savingAsg ? 'Publishing...' : 'Publish Assignment'}
                </button>
              </form>
            </div>

            <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] p-6">
              <h2 className="text-lg font-bold text-[#142B4A] font-heading mb-4">Published Assignments ({assignments.length})</h2>
              {assignments.length === 0 ? (
                <p className="text-sm text-[#64748B]">No assignments created yet.</p>
              ) : (
                <div className="space-y-3">
                  {assignments.map((a) => (
                    <div key={a.id} className="p-4 rounded-xl border border-[#E2E8F0]">
                      <p className="text-xs font-semibold text-[#2563EB]">{a.classLevel} · {a.subject} · Max {a.maxMarks} marks</p>
                      <h3 className="text-sm font-bold text-[#0F172A] mt-0.5">{a.title}</h3>
                      {a.description && <p className="text-xs text-[#475569] mt-1">{a.description}</p>}
                      <p className="text-xs text-[#64748B] mt-2">Due: {a.dueDate} · Posted by {a.teacherName}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'submissions' && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
            <h2 className="text-lg font-bold text-[#142B4A] font-heading mb-4">Student Submissions ({submissions.length})</h2>
            {submissions.length === 0 ? (
              <p className="text-sm text-[#64748B]">No student submissions received for your school yet.</p>
            ) : (
              <div className="space-y-4">
                {submissions.map((sub) => (
                  <div key={sub.id} className="p-4 rounded-xl border border-[#E2E8F0]">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-[#0F9D9A]">
                          {sub.studentName} · {sub.assignmentTitle || sub.assignmentId}
                        </p>
                        <p className="text-sm text-[#0F172A] mt-1 whitespace-pre-wrap">{sub.content}</p>
                      </div>
                      <span className="text-xs font-semibold uppercase text-[#475569]">{sub.status}</span>
                    </div>

                    {sub.status === 'reviewed' && (
                      <div className="mt-3 p-3 rounded-xl bg-[#F5F8FC] text-xs text-[#334155]">
                        <strong>Marks Awarded:</strong> {sub.marksAwarded} · <strong>Feedback:</strong> {sub.feedback}
                      </div>
                    )}

                    {gradingId === sub.id ? (
                      <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="number"
                          min={0}
                          max={500}
                          value={marksInput}
                          onChange={(e) => setMarksInput(e.target.value)}
                          placeholder="Marks"
                          className="px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
                        />
                        <input
                          type="text"
                          value={feedbackInput}
                          onChange={(e) => setFeedbackInput(e.target.value)}
                          placeholder="Constructive feedback..."
                          className="sm:col-span-2 px-3 py-2 rounded-xl border border-[#CBD5E1] text-sm"
                        />
                        <div className="sm:col-span-3 flex gap-2">
                          <button type="button" onClick={() => handleGradeSubmission(sub.id)} className="px-4 py-2 rounded-xl bg-[#0F9D9A] text-white text-xs font-semibold">
                            Save Grade & Feedback
                          </button>
                          <button type="button" onClick={() => setGradingId(null)} className="px-4 py-2 rounded-xl border border-[#CBD5E1] text-xs font-semibold">
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setGradingId(sub.id);
                          setMarksInput(String(sub.marksAwarded ?? 20));
                          setFeedbackInput(sub.feedback || '');
                        }}
                        className="mt-3 px-4 py-1.5 rounded-lg bg-[#142B4A] text-white text-xs font-semibold"
                      >
                        {sub.status === 'reviewed' ? 'Update Grade' : 'Review & Grade'}
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'quizzes' && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-6">
            <div>
              <h2 className="text-lg font-bold text-[#142B4A] font-heading">Create Teacher Quiz</h2>
              <p className="text-sm text-[#475569] mt-1">
                Publish a chapter quiz either publicly across the GyanSetu network or privately for your school.
              </p>
            </div>

            <form onSubmit={handlePublishQuiz} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <input
                  type="text"
                  required
                  value={quizTitle}
                  onChange={(e) => setQuizTitle(e.target.value)}
                  placeholder="Quiz title (e.g., Class 10 Optics Quick Check)"
                  className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                />
                <select value={quizVisibility} onChange={(e) => setQuizVisibility(e.target.value as 'public' | 'school_private')} className="px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white">
                  <option value="public">PUBLIC (All India Students)</option>
                  <option value="school_private">SCHOOL PRIVATE</option>
                </select>
                <select value={quizBoard} onChange={(e) => setQuizBoard(e.target.value)} className="px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white">
                  <option value="CBSE">CBSE</option>
                  <option value="NCERT">NCERT</option>
                  <option value="ICSE">ICSE</option>
                  <option value="ISC">ISC</option>
                </select>
                <select value={quizClass} onChange={(e) => setQuizClass(e.target.value)} className="px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white">
                  {CLASS_LEVELS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
                <input
                  type="text"
                  value={quizSubject}
                  onChange={(e) => setQuizSubject(e.target.value)}
                  placeholder="Subject"
                  className="px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                />
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={quizDuration}
                  onChange={(e) => setQuizDuration(e.target.value)}
                  placeholder="Duration (minutes)"
                  className="px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                />
              </div>

              <div className="p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] space-y-3">
                <p className="text-xs font-bold uppercase text-[#142B4A]">Add Multiple-Choice Question</p>
                <input
                  type="text"
                  value={qText}
                  onChange={(e) => setQText(e.target.value)}
                  placeholder="Enter question text..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input type="text" value={qOptA} onChange={(e) => setQOptA(e.target.value)} placeholder="Option A *" className="px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm" />
                  <input type="text" value={qOptB} onChange={(e) => setQOptB(e.target.value)} placeholder="Option B *" className="px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm" />
                  <input type="text" value={qOptC} onChange={(e) => setQOptC(e.target.value)} placeholder="Option C" className="px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm" />
                  <input type="text" value={qOptD} onChange={(e) => setQOptD(e.target.value)} placeholder="Option D" className="px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm" />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <select value={qCorrect} onChange={(e) => setQCorrect(e.target.value)} className="px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm">
                    <option value="A">Correct Answer: Option A</option>
                    <option value="B">Correct Answer: Option B</option>
                    <option value="C">Correct Answer: Option C</option>
                    <option value="D">Correct Answer: Option D</option>
                  </select>
                  <input
                    type="text"
                    value={qExplanation}
                    onChange={(e) => setQExplanation(e.target.value)}
                    placeholder="Brief explanation"
                    className="sm:col-span-2 px-3 py-2 rounded-xl border border-[#CBD5E1] bg-white text-sm"
                  />
                </div>
                <button type="button" onClick={handleAddDraftQuestion} className="px-4 py-2 rounded-xl bg-[#142B4A] text-white text-xs font-semibold inline-flex items-center gap-1.5">
                  <Plus className="w-4 h-4" /> Add Question to Quiz ({draftQuestions.length})
                </button>
              </div>

              {draftQuestions.length > 0 && (
                <div className="space-y-2">
                  {draftQuestions.map((dq, i) => (
                    <div key={dq.id} className="p-3 rounded-xl border border-[#E2E8F0] text-sm flex items-center justify-between">
                      <span>
                        <strong>Q{i + 1}:</strong> {dq.question} (Ans: {dq.correctAnswer})
                      </span>
                      <button
                        type="button"
                        onClick={() => setDraftQuestions((prev) => prev.filter((x) => x.id !== dq.id))}
                        className="text-xs font-semibold text-red-600"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
              )}

              <button
                type="submit"
                disabled={savingQuiz || draftQuestions.length === 0}
                className="px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold disabled:opacity-50"
              >
                {savingQuiz ? 'Publishing Quiz...' : `Publish Quiz (${draftQuestions.length} Questions)`}
              </button>
            </form>
          </div>
        )}

        {activeTab === 'resources' && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#142B4A] font-heading">My Uploaded Notes & Materials</h2>
              <Link to="/notes" className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold">
                Upload New Material
              </Link>
            </div>
            {myResources.length === 0 ? (
              <p className="text-sm text-[#64748B]">You haven’t uploaded study materials yet. Use GyanSetu Notes to publish PUBLIC or SCHOOL PRIVATE study resources.</p>
            ) : (
              <div className="space-y-3">
                {myResources.map((r) => (
                  <div key={r.id} className="p-4 rounded-xl border border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#2563EB]">
                        {r.visibility === 'public' ? 'PUBLIC NATIONAL' : 'SCHOOL PRIVATE'} · {r.board} · {r.classLevel} · {r.subject}
                      </p>
                      <p className="text-sm font-bold text-[#0F172A] mt-0.5">{r.title}</p>
                    </div>
                    <span className="text-xs font-semibold uppercase text-[#475569]">{r.approvalStatus}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
            <h2 className="text-lg font-bold text-[#142B4A] font-heading mb-4">Educator Profile</h2>
            <form onSubmit={handleSaveTeacherProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Subjects Taught</label>
                <input type="text" value={editSubjects} onChange={(e) => setEditSubjects(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Classes Taught</label>
                <input type="text" value={editClasses} onChange={(e) => setEditClasses(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Preferred Language</label>
                <select value={editLang} onChange={(e) => setEditLang(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white">
                  {SUPPORTED_LANGUAGES.map((l) => <option key={l.code} value={l.name}>{l.name}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <button type="submit" className="px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold">
                  Save Educator Profile
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
