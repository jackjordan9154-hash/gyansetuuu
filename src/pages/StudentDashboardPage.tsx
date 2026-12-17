import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  LayoutDashboard,
  BookOpen,
  FileText,
  Sparkles,
  CheckSquare,
  CalendarDays,
  BarChart3,
  Award,
  Bookmark,
  User,
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Clock,
  ArrowRight,
  Bell,
  ClipboardList,
  FlaskConical,
  Send,
  Mail,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  LineChart,
  Line,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { signInWithGoogle } from '../lib/firebase.ts';
import { GoogleSignInButton } from '../components/GoogleSignInButton.tsx';
import {
  fetchMyStudyTasks,
  createStudyTask,
  updateStudyTask,
  deleteStudyTask,
  fetchMyQuizAttempts,
  fetchMyBookmarks,
  removeBookmark,
  fetchSchoolAssignments,
  fetchMySubmissions,
  submitAssignmentWork,
  fetchAnnouncements,
  fetchMyNotifications,
} from '../lib/firestoreService.ts';
import {
  VERIFIED_CHAPTERS,
  SUPPORTED_LANGUAGES,
  CLASS_LEVELS,
  INDIAN_STATES,
} from '../data/curriculum.ts';
import type {
  StudyTask,
  QuizAttempt,
  BookmarkItem,
  Assignment,
  Submission,
  Announcement,
  NotificationItem,
} from '../types/index.ts';

type StudentTab =
  | 'overview'
  | 'planner'
  | 'insights'
  | 'assignments'
  | 'bookmarks'
  | 'achieve'
  | 'profile';

const DAYS_OF_WEEK = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

export const StudentDashboardPage: React.FC = () => {
  const { firebaseUser, profile, authReady, updateUserProfileFields } = useAuth();
  const [activeTab, setActiveTab] = useState<StudentTab>('overview');

  const [tasks, setTasks] = useState<StudyTask[]>([]);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>([]);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Planner form state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskSubject, setNewTaskSubject] = useState('Mathematics');
  const [newTaskType, setNewTaskType] = useState<StudyTask['taskType']>('study');
  const [newTaskDueDate, setNewTaskDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3);
    return d.toISOString().slice(0, 10);
  });
  const [newTaskDay, setNewTaskDay] = useState('Monday');
  const [newTaskTime, setNewTaskTime] = useState('06:00 PM');
  const [newTaskPriority, setNewTaskPriority] = useState<StudyTask['priority']>('medium');
  const [savingTask, setSavingTask] = useState(false);

  // Assignment submission state
  const [activeAssignmentId, setActiveAssignmentId] = useState<string | null>(null);
  const [submissionText, setSubmissionText] = useState('');
  const [submittingWork, setSubmittingWork] = useState(false);

  // Profile edit state
  const [editName, setEditName] = useState('');
  const [editClass, setEditClass] = useState('Class 10');
  const [editBoard, setEditBoard] = useState('CBSE');
  const [editLang, setEditLang] = useState('English');
  const [editState, setEditState] = useState('Karnataka');
  const [editCity, setEditCity] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (profile) {
      setEditName(profile.fullName || '');
      setEditClass(profile.classLevel || 'Class 10');
      setEditBoard(profile.board || 'CBSE');
      setEditLang(profile.preferredLanguage || 'English');
      setEditState(profile.state || 'Karnataka');
      setEditCity(profile.city || '');
    }
  }, [profile]);

  const loadData = async () => {
    if (!firebaseUser || !profile) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [tRes, aRes, bRes, subRes, annRes, notRes] = await Promise.all([
        fetchMyStudyTasks().catch(() => []),
        fetchMyQuizAttempts().catch(() => []),
        fetchMyBookmarks().catch(() => []),
        fetchMySubmissions().catch(() => []),
        fetchAnnouncements(profile.schoolId).catch(() => []),
        fetchMyNotifications().catch(() => []),
      ]);
      setTasks(tRes);
      setAttempts(aRes);
      setBookmarks(bRes);
      setSubmissions(subRes);
      setAnnouncements(annRes);
      setNotifications(notRes);

      if (profile.schoolId && profile.schoolId !== 'independent') {
        const asgRes = await fetchSchoolAssignments(profile.schoolId).catch(() => []);
        setAssignments(asgRes);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authReady) {
      loadData();
    }
  }, [authReady, firebaseUser?.uid, profile?.schoolId]);

  const completedTasksCount = tasks.filter((t) => t.completed).length;
  const avgQuizScore = useMemo(() => {
    if (attempts.length === 0) return 0;
    const sum = attempts.reduce((acc, a) => acc + (a.percentage || 0), 0);
    return Math.round(sum / attempts.length);
  }, [attempts]);

  const subjectChartData = useMemo(() => {
    const map = new Map<string, { sum: number; count: number }>();
    attempts.forEach((a) => {
      const curr = map.get(a.subject) || { sum: 0, count: 0 };
      map.set(a.subject, { sum: curr.sum + a.percentage, count: curr.count + 1 });
    });
    if (map.size === 0) {
      return [
        { subject: 'Science', score: 0 },
        { subject: 'Maths', score: 0 },
        { subject: 'Social Sci', score: 0 },
      ];
    }
    return Array.from(map.entries()).map(([subject, val]) => ({
      subject: subject.length > 14 ? `${subject.slice(0, 12)}…` : subject,
      score: Math.round(val.sum / val.count),
    }));
  }, [attempts]);

  const progressTrendData = useMemo(() => {
    return [...attempts]
      .reverse()
      .slice(-8)
      .map((a, idx) => ({
        attempt: `Quiz ${idx + 1}`,
        percentage: Math.round(a.percentage),
      }));
  }, [attempts]);

  const weakTopicsSummary = useMemo(() => {
    const counts = new Map<string, number>();
    attempts.forEach((a) => {
      (a.weakTopics || []).forEach((topic) => {
        counts.set(topic, (counts.get(topic) || 0) + 1);
      });
    });
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
  }, [attempts]);

  const examCountdowns = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return tasks
      .filter((t) => t.taskType === 'exam' && !t.completed)
      .map((t) => {
        const due = new Date(t.dueDate);
        const diffDays = Math.ceil((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
        return { ...t, daysLeft: diffDays };
      })
      .sort((a, b) => a.daysLeft - b.daysLeft);
  }, [tasks]);

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newTaskTitle.trim().length < 2) return;
    setSavingTask(true);
    setStatusMessage(null);
    try {
      await createStudyTask({
        title: newTaskTitle.trim(),
        subject: newTaskSubject,
        taskType: newTaskType,
        dueDate: newTaskDueDate,
        dayOfWeek: newTaskDay,
        timeSlot: newTaskTime,
        priority: newTaskPriority,
        completed: false,
      });
      setNewTaskTitle('');
      const refreshed = await fetchMyStudyTasks();
      setTasks(refreshed);
      setStatusMessage('Study task added to your planner.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to save study task.');
    } finally {
      setSavingTask(false);
    }
  };

  const handleToggleTask = async (task: StudyTask) => {
    const next = !task.completed;
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, completed: next } : t)));
    try {
      await updateStudyTask(task.id, { completed: next });
    } catch {
      setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, completed: !next } : t)));
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    try {
      await deleteStudyTask(taskId);
    } catch {
      loadData();
    }
  };

  const handleRemoveBookmark = async (id: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
    try {
      await removeBookmark(id);
    } catch {
      loadData();
    }
  };

  const handleSubmitAssignment = async (assignment: Assignment) => {
    if (!profile || submissionText.trim().length < 5) return;
    setSubmittingWork(true);
    try {
      await submitAssignmentWork({
        assignmentId: assignment.id,
        assignmentTitle: assignment.title,
        studentName: profile.fullName,
        schoolId: assignment.schoolId,
        content: submissionText.trim(),
      });
      setSubmissionText('');
      setActiveAssignmentId(null);
      const refreshed = await fetchMySubmissions();
      setSubmissions(refreshed);
      setStatusMessage(`Assignment "${assignment.title}" submitted for teacher review.`);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to submit assignment.');
    } finally {
      setSubmittingWork(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setStatusMessage(null);
    try {
      await updateUserProfileFields({
        fullName: editName.trim(),
        classLevel: editClass,
        board: editBoard,
        preferredLanguage: editLang,
        state: editState,
        city: editCity.trim(),
      });
      setStatusMessage('Student profile updated successfully.');
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[#F5F8FC] text-sm text-[#475569]">
        Loading your Student Dashboard...
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="min-h-[70vh] bg-[#F5F8FC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center">
          <LayoutDashboard className="w-10 h-10 text-[#2563EB] mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-[#142B4A] font-heading">Student Dashboard</h1>
          <p className="text-sm text-[#475569] mt-2">
            Sign in to access your study planner, quiz progress insights, bookmarks, school assignments, and personal learning milestones.
          </p>
          <div className="mt-6 space-y-3">
            <GoogleSignInButton onClick={() => signInWithGoogle().catch(() => {})} fullWidth />
            <Link
              to="/login/student"
              className="w-full py-2.5 px-4 rounded-xl border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#142B4A] font-semibold text-sm inline-flex items-center justify-center gap-2"
            >
              Student Email Login
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="min-h-[70vh] bg-[#F5F8FC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center">
          <h1 className="text-2xl font-bold text-[#142B4A] font-heading">Complete Your Student Profile</h1>
          <p className="text-sm text-[#475569] mt-2">
            Select your Class (1–12), Board, School, and Preferred Language to personalize your GyanSetu workspace.
          </p>
          <Link
            to="/register?role=student"
            className="mt-6 w-full py-3 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold text-sm inline-flex items-center justify-center gap-2"
          >
            Finish Student Onboarding
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    );
  }

  const milestones = [
    {
      title: 'Curious Learner',
      desc: 'Joined GyanSetu and configured your class & board profile.',
      unlocked: true,
    },
    {
      title: 'First Practice Quiz',
      desc: 'Complete at least 1 practice or chapter quiz.',
      unlocked: attempts.length >= 1,
    },
    {
      title: 'Mastery Builder',
      desc: 'Score 75% or higher on a practice quiz.',
      unlocked: attempts.some((a) => a.percentage >= 75),
    },
    {
      title: 'Organized Planner',
      desc: 'Complete 3 or more tasks in your Study Planner.',
      unlocked: completedTasksCount >= 3,
    },
    {
      title: 'Knowledge Curator',
      desc: 'Bookmark 2 or more chapters or study notes for revision.',
      unlocked: bookmarks.length >= 2,
    },
    {
      title: 'Dedicated Scholar',
      desc: 'Submit a school assignment or complete 5 quizzes.',
      unlocked: submissions.length >= 1 || attempts.length >= 5,
    },
  ];

  const navItems: { id: StudentTab; label: string; icon: React.FC<{ className?: string }> }[] = [
    { id: 'overview', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'planner', label: 'Planner', icon: CalendarDays },
    { id: 'insights', label: 'Insights', icon: BarChart3 },
    { id: 'assignments', label: 'Assignments', icon: ClipboardList },
    { id: 'bookmarks', label: 'Bookmarks', icon: Bookmark },
    { id: 'achieve', label: 'Achieve', icon: Award },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="min-h-screen bg-[#F5F8FC] pb-20 lg:pb-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:block lg:col-span-3 space-y-4">
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#0F9D9A]">
                Student Workspace
              </p>
              <h2 className="text-lg font-bold text-[#142B4A] mt-1 font-heading">{profile.fullName}</h2>
              <p className="text-xs text-[#475569] mt-1">
                {profile.classLevel || 'Class 10'} · {profile.board || 'CBSE'} · {profile.preferredLanguage}
              </p>
              {profile.schoolName && (
                <p className="text-xs text-[#64748B] mt-1 truncate">{profile.schoolName}</p>
              )}

              <nav className="mt-5 space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                        active
                          ? 'bg-[#142B4A] text-white'
                          : 'text-[#334155] hover:bg-[#F1F5F9]'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </button>
                  );
                })}
              </nav>

              <div className="mt-5 pt-4 border-t border-[#E2E8F0] space-y-1">
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#64748B] mb-2">
                  Learning Portals
                </p>
                <Link to="/classes" className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#334155] hover:bg-[#F1F5F9]">
                  <BookOpen className="w-4 h-4 text-[#2563EB]" /> Learn Chapters
                </Link>
                <Link to="/notes" className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#334155] hover:bg-[#F1F5F9]">
                  <FileText className="w-4 h-4 text-[#0F9D9A]" /> GyanSetu Notes
                </Link>
                <Link to="/ai" className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#334155] hover:bg-[#F1F5F9]">
                  <Sparkles className="w-4 h-4 text-[#7C3AED]" /> GyanSetu AI Tutor
                </Link>
                <Link to="/quiz" className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#334155] hover:bg-[#F1F5F9]">
                  <CheckSquare className="w-4 h-4 text-[#2563EB]" /> Practice Quizzes
                </Link>
                <Link to="/activities" className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#334155] hover:bg-[#F1F5F9]">
                  <FlaskConical className="w-4 h-4 text-[#0F9D9A]" /> Interactive Labs
                </Link>
                <Link to="/mail" className="flex items-center gap-2.5 px-3 py-2 rounded-xl text-sm text-[#334155] hover:bg-[#F1F5F9]">
                  <Mail className="w-4 h-4 text-[#2563EB]" /> GyanSetu Mail (Gmail)
                </Link>
              </div>
            </div>
          </aside>

          {/* Main Dashboard Area */}
          <main className="lg:col-span-9 space-y-6">
            {statusMessage && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center justify-between">
                <span>{statusMessage}</span>
                <button type="button" onClick={() => setStatusMessage(null)} className="text-xs font-semibold underline">
                  Dismiss
                </button>
              </div>
            )}

            {/* OVERVIEW TAB */}
            {activeTab === 'overview' && (
              <>
                <div className="bg-[#142B4A] text-white rounded-2xl p-6 sm:p-7 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
                      Namaste, {profile.fullName}
                    </p>
                    <h1 className="text-2xl sm:text-3xl font-bold font-heading mt-1">
                      Ready to continue learning?
                    </h1>
                    <p className="text-sm text-[#CBD5E1] mt-1.5">
                      {profile.classLevel || 'Class 10'} · {profile.board || 'CBSE'} · {profile.schoolName || 'Independent Learner'} · {profile.preferredLanguage}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      to="/classes"
                      className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center gap-2"
                    >
                      Continue Learning
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      to="/ai"
                      className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold inline-flex items-center gap-2"
                    >
                      <Sparkles className="w-4 h-4 text-[#60A5FA]" /> Ask AI Tutor
                    </Link>
                  </div>
                </div>

                {/* KPI Grid */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4">
                    <p className="text-xs font-semibold text-[#64748B]">Quiz Average</p>
                    <p className="text-2xl font-bold text-[#142B4A] mt-1 tabular-nums">
                      {attempts.length > 0 ? `${avgQuizScore}%` : '—'}
                    </p>
                    <p className="text-xs text-[#475569] mt-1 tabular-nums">{attempts.length} quizzes taken</p>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4">
                    <p className="text-xs font-semibold text-[#64748B]">Study Tasks Done</p>
                    <p className="text-2xl font-bold text-[#0F9D9A] mt-1 tabular-nums">
                      {completedTasksCount}/{tasks.length}
                    </p>
                    <p className="text-xs text-[#475569] mt-1">Planner progress</p>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4">
                    <p className="text-xs font-semibold text-[#64748B]">Saved Bookmarks</p>
                    <p className="text-2xl font-bold text-[#2563EB] mt-1 tabular-nums">{bookmarks.length}</p>
                    <p className="text-xs text-[#475569] mt-1">Chapters & notes</p>
                  </div>
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4">
                    <p className="text-xs font-semibold text-[#64748B]">Milestones Earned</p>
                    <p className="text-2xl font-bold text-[#7C3AED] mt-1 tabular-nums">
                      {milestones.filter((m) => m.unlocked).length}/{milestones.length}
                    </p>
                    <p className="text-xs text-[#475569] mt-1">GyanSetu Achieve</p>
                  </div>
                </div>

                {/* Continue Learning & Upcoming Tasks */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-base font-bold text-[#142B4A]">Recommended Chapters</h2>
                      <Link to="/classes" className="text-xs font-semibold text-[#2563EB] hover:underline">
                        All Classes
                      </Link>
                    </div>
                    <div className="space-y-3">
                      {VERIFIED_CHAPTERS.slice(0, 3).map((ch) => (
                        <Link
                          key={ch.id}
                          to="/classes"
                          className="block p-3.5 rounded-xl border border-[#E2E8F0] hover:border-[#2563EB] transition-colors"
                        >
                          <p className="text-xs font-semibold text-[#0F9D9A]">
                            {ch.board} · {ch.classLevel} · {ch.subject}
                          </p>
                          <p className="text-sm font-bold text-[#0F172A] mt-0.5">
                            Ch. {ch.chapterNumber}: {ch.title}
                          </p>
                          <p className="text-xs text-[#64748B] mt-1 line-clamp-1">{ch.summary}</p>
                        </Link>
                      ))}
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                    <div className="flex items-center justify-between mb-4">
                      <h2 className="text-base font-bold text-[#142B4A]">Upcoming Study Plan</h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab('planner')}
                        className="text-xs font-semibold text-[#2563EB] hover:underline"
                      >
                        Open Planner
                      </button>
                    </div>
                    {loading ? (
                      <p className="text-sm text-[#64748B]">Loading tasks...</p>
                    ) : tasks.length === 0 ? (
                      <div className="p-6 rounded-xl bg-[#F5F8FC] text-center">
                        <p className="text-sm text-[#475569]">No study tasks planned yet.</p>
                        <button
                          type="button"
                          onClick={() => setActiveTab('planner')}
                          className="mt-3 px-4 py-2 rounded-xl bg-[#142B4A] text-white text-xs font-semibold"
                        >
                          Create First Study Task
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        {tasks.slice(0, 4).map((t) => (
                          <div
                            key={t.id}
                            className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[#E2E8F0]"
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleTask(t)}
                              className="flex items-center gap-2.5 text-left min-w-0"
                            >
                              {t.completed ? (
                                <CheckCircle2 className="w-4 h-4 text-[#0F9D9A] shrink-0" />
                              ) : (
                                <Circle className="w-4 h-4 text-[#94A3B8] shrink-0" />
                              )}
                              <div className="min-w-0">
                                <p className={`text-sm font-semibold truncate ${t.completed ? 'line-through text-[#94A3B8]' : 'text-[#0F172A]'}`}>
                                  {t.title}
                                </p>
                                <p className="text-xs text-[#64748B]">
                                  {t.subject} · Due {t.dueDate}
                                </p>
                              </div>
                            </button>
                            <span className="text-[11px] font-semibold uppercase text-[#475569] shrink-0">
                              {t.priority}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                {/* Announcements & Notifications */}
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                  <div className="flex items-center gap-2 mb-4">
                    <Bell className="w-4 h-4 text-[#2563EB]" />
                    <h2 className="text-base font-bold text-[#142B4A]">
                      School & Network Announcements
                    </h2>
                  </div>
                  {announcements.length === 0 && notifications.length === 0 ? (
                    <p className="text-sm text-[#64748B]">
                      No new announcements right now. Check GyanSetu Notes for newly verified cross-school study materials.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {announcements.slice(0, 4).map((a) => (
                        <div key={a.id} className="p-3.5 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                          <p className="text-xs font-semibold uppercase text-[#2563EB]">
                            {a.scope === 'platform' ? 'GyanSetu Network' : 'School Notice'} · {a.authorName}
                          </p>
                          <p className="text-sm font-bold text-[#0F172A] mt-0.5">{a.title}</p>
                          <p className="text-xs text-[#475569] mt-1">{a.body}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}

            {/* STUDY PLANNER TAB */}
            {activeTab === 'planner' && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
                  <h1 className="text-xl font-bold text-[#142B4A] font-heading">GyanSetu Study Planner</h1>
                  <p className="text-sm text-[#475569] mt-1">
                    Organize daily study sessions, revision targets, assignments, and exam countdowns saved securely to your account.
                  </p>

                  <form onSubmit={handleAddTask} className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    <input
                      type="text"
                      required
                      value={newTaskTitle}
                      onChange={(e) => setNewTaskTitle(e.target.value)}
                      placeholder="Task title (e.g., Revise Optics formulas)"
                      className="sm:col-span-2 lg:col-span-2 px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                    />
                    <input
                      type="text"
                      value={newTaskSubject}
                      onChange={(e) => setNewTaskSubject(e.target.value)}
                      placeholder="Subject"
                      className="px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                    />
                    <select
                      value={newTaskType}
                      onChange={(e) => setNewTaskType(e.target.value as StudyTask['taskType'])}
                      className="px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                    >
                      <option value="study">Study Session</option>
                      <option value="revision">Revision</option>
                      <option value="assignment">Assignment</option>
                      <option value="exam">Exam Countdown</option>
                    </select>
                    <input
                      type="date"
                      value={newTaskDueDate}
                      onChange={(e) => setNewTaskDueDate(e.target.value)}
                      className="px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newTaskDay}
                        onChange={(e) => setNewTaskDay(e.target.value)}
                        className="px-2.5 py-2.5 rounded-xl border border-[#CBD5E1] text-xs bg-white"
                      >
                        {DAYS_OF_WEEK.map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                      <select
                        value={newTaskPriority}
                        onChange={(e) => setNewTaskPriority(e.target.value as StudyTask['priority'])}
                        className="px-2.5 py-2.5 rounded-xl border border-[#CBD5E1] text-xs bg-white"
                      >
                        <option value="high">High</option>
                        <option value="medium">Medium</option>
                        <option value="low">Low</option>
                      </select>
                    </div>
                    <input
                      type="text"
                      value={newTaskTime}
                      onChange={(e) => setNewTaskTime(e.target.value)}
                      placeholder="Time slot (06:00 PM)"
                      className="px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                    />
                    <button
                      type="submit"
                      disabled={savingTask}
                      className="sm:col-span-2 py-2.5 px-4 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <Plus className="w-4 h-4" />
                      {savingTask ? 'Saving...' : 'Add to Study Plan'}
                    </button>
                  </form>
                </div>

                {examCountdowns.length > 0 && (
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                    <h2 className="text-base font-bold text-[#142B4A] mb-3 flex items-center gap-2">
                      <Clock className="w-4 h-4 text-[#7C3AED]" /> Exam Countdowns
                    </h2>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      {examCountdowns.map((ex) => (
                        <div key={ex.id} className="p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                          <p className="text-xs font-semibold text-[#7C3AED]">{ex.subject}</p>
                          <p className="text-sm font-bold text-[#0F172A] mt-0.5">{ex.title}</p>
                          <p className="text-xl font-bold text-[#142B4A] mt-2 tabular-nums">
                            {ex.daysLeft >= 0 ? `${ex.daysLeft} days left` : 'Date passed'}
                          </p>
                          <p className="text-xs text-[#64748B]">Exam Date: {ex.dueDate}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Task List */}
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
                  <h2 className="text-base font-bold text-[#142B4A] mb-4">All Planned Tasks ({tasks.length})</h2>
                  {tasks.length === 0 ? (
                    <p className="text-sm text-[#64748B]">Add your first task above to start tracking your weekly plan.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {tasks.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between gap-3 p-3.5 rounded-xl border border-[#E2E8F0] hover:bg-[#F8FAFC]"
                        >
                          <button
                            type="button"
                            onClick={() => handleToggleTask(t)}
                            className="flex items-start gap-3 text-left flex-1 min-w-0"
                          >
                            {t.completed ? (
                              <CheckCircle2 className="w-5 h-5 text-[#0F9D9A] shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="w-5 h-5 text-[#94A3B8] shrink-0 mt-0.5" />
                            )}
                            <div className="min-w-0">
                              <p className={`text-sm font-semibold ${t.completed ? 'line-through text-[#94A3B8]' : 'text-[#0F172A]'}`}>
                                {t.title}
                              </p>
                              <p className="text-xs text-[#64748B] mt-0.5">
                                {t.subject} · {t.taskType} · {t.dayOfWeek || 'Flexible'} {t.timeSlot ? `at ${t.timeSlot}` : ''} · Due {t.dueDate}
                              </p>
                            </div>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteTask(t.id)}
                            aria-label="Delete task"
                            className="p-2 rounded-lg text-[#64748B] hover:text-red-600 hover:bg-red-50"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Weekly Timetable View */}
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
                  <h2 className="text-base font-bold text-[#142B4A] mb-4">Weekly Study Timetable</h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-2.5">
                    {DAYS_OF_WEEK.map((day) => {
                      const dayTasks = tasks.filter((t) => t.dayOfWeek === day);
                      return (
                        <div key={day} className="p-3 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] min-h-[110px]">
                          <p className="text-xs font-bold text-[#142B4A] mb-2">{day.slice(0, 3)}</p>
                          {dayTasks.length === 0 ? (
                            <p className="text-[11px] text-[#94A3B8]">Open slot</p>
                          ) : (
                            <div className="space-y-1.5">
                              {dayTasks.map((dt) => (
                                <div key={dt.id} className="p-1.5 rounded-lg bg-white border border-[#E2E8F0] text-[11px]">
                                  <p className="font-semibold text-[#0F172A] truncate">{dt.title}</p>
                                  <p className="text-[#64748B]">{dt.timeSlot}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}

            {/* INSIGHTS TAB */}
            {activeTab === 'insights' && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <h1 className="text-xl font-bold text-[#142B4A] font-heading">GyanSetu Insights</h1>
                      <p className="text-sm text-[#475569] mt-1">
                        Private personal performance analytics from your quiz attempts. No public rankings or comparisons.
                      </p>
                    </div>
                    <Link
                      to="/quiz"
                      className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-sm font-semibold hover:bg-[#1D4ED8] inline-flex items-center gap-2 self-start"
                    >
                      Take a Practice Quiz <ArrowRight className="w-4 h-4" />
                    </Link>
                  </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                    <h2 className="text-sm font-bold text-[#142B4A] mb-4">Subject Mastery Average (%)</h2>
                    <div className="h-60">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={subjectChartData}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                          <XAxis dataKey="subject" tick={{ fontSize: 12, fill: '#475569' }} />
                          <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                          <Tooltip />
                          <Bar dataKey="score" fill="#2563EB" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                    <h2 className="text-sm font-bold text-[#142B4A] mb-4">Recent Quiz Trend (%)</h2>
                    {progressTrendData.length === 0 ? (
                      <div className="h-60 flex items-center justify-center text-sm text-[#64748B]">
                        Complete practice quizzes to visualize your growth trend over time.
                      </div>
                    ) : (
                      <div className="h-60">
                        <ResponsiveContainer width="100%" height="100%">
                          <LineChart data={progressTrendData}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                            <XAxis dataKey="attempt" tick={{ fontSize: 12, fill: '#475569' }} />
                            <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#475569' }} />
                            <Tooltip />
                            <Line type="monotone" dataKey="percentage" stroke="#0F9D9A" strokeWidth={2.5} dot={{ r: 4 }} />
                          </LineChart>
                        </ResponsiveContainer>
                      </div>
                    )}
                  </div>
                </div>

                {weakTopicsSummary.length > 0 && (
                  <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                    <h2 className="text-sm font-bold text-[#142B4A] mb-3">Recommended Revision Topics</h2>
                    <div className="flex flex-wrap gap-2">
                      {weakTopicsSummary.map(([topic, count]) => (
                        <Link
                          key={topic}
                          to="/ai"
                          className="px-3.5 py-2 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] hover:border-[#2563EB] text-xs font-semibold text-[#142B4A]"
                        >
                          {topic} · Revise with AI ({count}x missed)
                        </Link>
                      ))}
                    </div>
                  </div>
                )}

                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                  <h2 className="text-sm font-bold text-[#142B4A] mb-3">Recent Quiz History ({attempts.length})</h2>
                  {attempts.length === 0 ? (
                    <p className="text-sm text-[#64748B]">No quiz attempts recorded yet.</p>
                  ) : (
                    <div className="divide-y divide-[#E2E8F0]">
                      {attempts.map((a) => (
                        <div key={a.id} className="py-3 flex items-center justify-between gap-4">
                          <div>
                            <p className="text-sm font-semibold text-[#0F172A]">{a.quizTitle}</p>
                            <p className="text-xs text-[#64748B]">
                              {a.subject} · {a.classLevel || profile.classLevel} · {Math.round(a.timeSpentSeconds / 60)} min
                            </p>
                          </div>
                          <div className="text-right tabular-nums">
                            <p className="text-base font-bold text-[#142B4A]">{Math.round(a.percentage)}%</p>
                            <p className="text-xs text-[#64748B]">
                              {a.score}/{a.totalMarks} marks
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ASSIGNMENTS TAB */}
            {activeTab === 'assignments' && (
              <div className="space-y-6">
                <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
                  <h1 className="text-xl font-bold text-[#142B4A] font-heading">School Assignments</h1>
                  <p className="text-sm text-[#475569] mt-1">
                    Assignments posted by teachers at {profile.schoolName || 'your school'}.
                  </p>

                  {assignments.length === 0 ? (
                    <div className="mt-5 p-6 rounded-xl bg-[#F5F8FC] text-center text-sm text-[#64748B]">
                      No active assignments posted for your school yet.
                    </div>
                  ) : (
                    <div className="mt-5 space-y-4">
                      {assignments.map((asg) => {
                        const existingSub = submissions.find((s) => s.assignmentId === asg.id);
                        return (
                          <div key={asg.id} className="p-4 rounded-xl border border-[#E2E8F0]">
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <p className="text-xs font-semibold text-[#2563EB]">
                                  {asg.subject} · {asg.classLevel} · By {asg.teacherName}
                                </p>
                                <h3 className="text-base font-bold text-[#0F172A] mt-0.5">{asg.title}</h3>
                                {asg.description && (
                                  <p className="text-sm text-[#475569] mt-1">{asg.description}</p>
                                )}
                              </div>
                              <div className="text-right text-xs text-[#64748B] tabular-nums">
                                <p className="font-semibold text-[#142B4A]">Max Marks: {asg.maxMarks}</p>
                                <p>Due: {asg.dueDate}</p>
                              </div>
                            </div>

                            {existingSub ? (
                              <div className="mt-3 p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900">
                                <p className="font-semibold">
                                  Status: {existingSub.status === 'reviewed' ? 'Reviewed by Teacher' : 'Submitted'}
                                  {typeof existingSub.marksAwarded === 'number' ? ` · Score: ${existingSub.marksAwarded}/${asg.maxMarks}` : ''}
                                </p>
                                {existingSub.feedback && <p className="mt-1">Teacher Feedback: {existingSub.feedback}</p>}
                              </div>
                            ) : activeAssignmentId === asg.id ? (
                              <div className="mt-3 space-y-2">
                                <textarea
                                  rows={4}
                                  value={submissionText}
                                  onChange={(e) => setSubmissionText(e.target.value)}
                                  placeholder="Write your complete answer or work summary here..."
                                  className="w-full p-3 rounded-xl border border-[#CBD5E1] text-sm"
                                />
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={submittingWork}
                                    onClick={() => handleSubmitAssignment(asg)}
                                    className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                                  >
                                    <Send className="w-3.5 h-3.5" />
                                    {submittingWork ? 'Submitting...' : 'Submit Work'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setActiveAssignmentId(null)}
                                    className="px-4 py-2 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#475569]"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setActiveAssignmentId(asg.id)}
                                className="mt-3 px-4 py-2 rounded-xl bg-[#142B4A] text-white text-xs font-semibold"
                              >
                                Write & Submit Answer
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* BOOKMARKS TAB */}
            {activeTab === 'bookmarks' && (
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
                <h1 className="text-xl font-bold text-[#142B4A] font-heading">Saved Bookmarks</h1>
                <p className="text-sm text-[#475569] mt-1">
                  Quick revision access to your bookmarked chapters and GyanSetu Notes.
                </p>
                {bookmarks.length === 0 ? (
                  <div className="mt-5 p-6 rounded-xl bg-[#F5F8FC] text-center">
                    <p className="text-sm text-[#475569]">You haven’t bookmarked any chapters or notes yet.</p>
                    <div className="mt-3 flex justify-center gap-3">
                      <Link to="/classes" className="px-4 py-2 rounded-xl bg-[#142B4A] text-white text-xs font-semibold">
                        Browse Chapters
                      </Link>
                      <Link to="/notes" className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold">
                        Browse Notes
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="mt-5 space-y-3">
                    {bookmarks.map((bm) => (
                      <div key={bm.id} className="p-4 rounded-xl border border-[#E2E8F0] flex items-center justify-between gap-4">
                        <div>
                          <p className="text-xs font-semibold uppercase text-[#0F9D9A]">
                            {bm.targetType} · {bm.board || 'NCERT'} · {bm.classLevel || profile.classLevel}
                          </p>
                          <p className="text-sm font-bold text-[#0F172A] mt-0.5">{bm.title}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Link
                            to={bm.targetType === 'chapter' ? '/classes' : '/notes'}
                            className="px-3 py-1.5 rounded-lg bg-[#F1F5F9] text-xs font-semibold text-[#142B4A] hover:bg-[#E2E8F0]"
                          >
                            Open
                          </Link>
                          <button
                            type="button"
                            onClick={() => handleRemoveBookmark(bm.id)}
                            aria-label="Remove bookmark"
                            className="p-2 text-[#64748B] hover:text-red-600"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {/* ACHIEVE TAB */}
            {activeTab === 'achieve' && (
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
                <h1 className="text-xl font-bold text-[#142B4A] font-heading">GyanSetu Achieve</h1>
                <p className="text-sm text-[#475569] mt-1">
                  Encouraging personal milestones celebrating steady study habits. Your progress is strictly private—never used for public ranking or comparison.
                </p>
                <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {milestones.map((m) => (
                    <div
                      key={m.title}
                      className={`p-5 rounded-2xl border ${
                        m.unlocked
                          ? 'bg-[#F5F8FC] border-[#2563EB]/40'
                          : 'bg-white border-[#E2E8F0] opacity-70'
                      }`}
                    >
                      <Award className={`w-7 h-7 mb-3 ${m.unlocked ? 'text-[#2563EB]' : 'text-[#94A3B8]'}`} />
                      <h3 className="text-sm font-bold text-[#0F172A]">{m.title}</h3>
                      <p className="text-xs text-[#475569] mt-1">{m.desc}</p>
                      <p className={`text-xs font-semibold mt-3 ${m.unlocked ? 'text-[#0F9D9A]' : 'text-[#94A3B8]'}`}>
                        {m.unlocked ? 'Unlocked' : 'In Progress'}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* PROFILE TAB */}
            {activeTab === 'profile' && (
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
                <h1 className="text-xl font-bold text-[#142B4A] font-heading">Student Profile Settings</h1>
                <form onSubmit={handleSaveProfile} className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Class</label>
                    <select
                      value={editClass}
                      onChange={(e) => setEditClass(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                    >
                      {CLASS_LEVELS.map((c) => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Board</label>
                    <select
                      value={editBoard}
                      onChange={(e) => setEditBoard(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                    >
                      <option value="NCERT">NCERT</option>
                      <option value="CBSE">CBSE</option>
                      <option value="ICSE">ICSE</option>
                      <option value="ISC">ISC</option>
                      <option value="State Board">State Board</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">Preferred Language</label>
                    <select
                      value={editLang}
                      onChange={(e) => setEditLang(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                    >
                      {SUPPORTED_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.name}>{l.name} ({l.native})</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">State</label>
                    <select
                      value={editState}
                      onChange={(e) => setEditState(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm bg-white"
                    >
                      {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#334155] mb-1">City</label>
                    <input
                      type="text"
                      value={editCity}
                      onChange={(e) => setEditCity(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2 pt-2">
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="px-6 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold disabled:opacity-60"
                    >
                      {savingProfile ? 'Saving...' : 'Save Profile Changes'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </main>
        </div>
      </div>

      {/* Compact Mobile Bottom Nav */}
      <nav className="lg:hidden fixed bottom-0 inset-x-0 bg-white border-t border-[#E2E8F0] px-2 py-1.5 flex items-center justify-around z-30">
        {navItems.slice(0, 5).map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`flex flex-col items-center px-2 py-1 rounded-lg text-[11px] font-semibold ${
                active ? 'text-[#2563EB]' : 'text-[#64748B]'
              }`}
            >
              <Icon className="w-4 h-4 mb-0.5" />
              {item.label}
            </button>
          );
        })}
      </nav>
    </div>
  );
};
