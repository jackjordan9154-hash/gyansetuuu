import React, { useEffect, useMemo, useState } from 'react';
import ReactMarkdown from 'react-markdown';
import {
  Bookmark,
  CheckCircle2,
  Download,
  Eye,
  Flag,
  Globe,
  Lock,
  Plus,
  Search,
  Star,
  Upload,
  X,
} from 'lucide-react';
import {
  ACADEMIC_SESSIONS,
  BOARDS,
  CLASS_LEVELS,
  RESOURCE_TYPES,
  SEED_PUBLIC_RESOURCES,
  SUPPORTED_LANGUAGES,
} from '../data/curriculum.ts';
import {
  addBookmark,
  createResourceReport,
  fetchMyUploadedResources,
  fetchPublicApprovedResources,
  fetchSchoolPrivateResources,
  rateOrTrackResource,
  uploadLearningResource,
  writeAuditLog,
} from '../lib/firestoreService.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import type { LearningResource } from '../types/index.ts';

export const NotesLibraryPage: React.FC = () => {
  const { firebaseUser, profile, isSuperAdmin } = useAuth();

  const [scopeTab, setScopeTab] = useState<'public' | 'school_private' | 'my_uploads'>('public');
  const [publicRes, setPublicRes] = useState<LearningResource[]>(SEED_PUBLIC_RESOURCES);
  const [privateRes, setPrivateRes] = useState<LearningResource[]>([]);
  const [myUploads, setMyUploads] = useState<LearningResource[]>([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [board, setBoard] = useState('All');
  const [session, setSession] = useState('All');
  const [classLevel, setClassLevel] = useState('All');
  const [language, setLanguage] = useState('All');
  const [resourceType, setResourceType] = useState('All');
  const [schoolFilter, setSchoolFilter] = useState('All');

  // Preview, Upload & Report Modals
  const [previewItem, setPreviewItem] = useState<LearningResource | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [reportItem, setReportItem] = useState<LearningResource | null>(null);
  const [reportReason, setReportReason] = useState('Inaccurate academic content');
  const [reportDetails, setReportDetails] = useState('');
  const [toast, setToast] = useState<string>('');

  // Upload Form State (10-Step GyanSetu Upload Workflow)
  const [uTitle, setUTitle] = useState('');
  const [uDesc, setUDesc] = useState('');
  const [uType, setUType] = useState('Notes');
  const [uBoard, setUBoard] = useState('CBSE');
  const [uSession, setUSession] = useState('2026-27');
  const [uClass, setUClass] = useState('Class 10');
  const [uSubject, setUSubject] = useState('Science');
  const [uChapter, setUChapter] = useState('');
  const [uLanguage, setULanguage] = useState('English');
  const [uVisibility, setUVisibility] = useState<'public' | 'school_private'>('public');
  const [uContent, setUContent] = useState('');
  const [uFileName, setUFileName] = useState('');
  const [uCopyright, setUCopyright] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 4000);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const livePub = await fetchPublicApprovedResources().catch(() => []);
      const map = new Map<string, LearningResource>();
      [...livePub, ...SEED_PUBLIC_RESOURCES].forEach((r) => map.set(r.id, r));
      setPublicRes(Array.from(map.values()));

      if (firebaseUser) {
        const mine = await fetchMyUploadedResources().catch(() => []);
        setMyUploads(mine);
        if (profile?.schoolId) {
          const priv = await fetchSchoolPrivateResources(profile.schoolId).catch(() => []);
          setPrivateRes(priv);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firebaseUser?.uid, profile?.schoolId]);

  const activeList = scopeTab === 'public' ? publicRes : scopeTab === 'school_private' ? privateRes : myUploads;

  const schoolOptions = useMemo(() => {
    const set = new Set<string>();
    activeList.forEach((r) => set.add(r.schoolName));
    return ['All', ...Array.from(set)];
  }, [activeList]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activeList.filter((r) => {
      if (board !== 'All' && r.board !== board) return false;
      if (session !== 'All' && r.session !== session) return false;
      if (classLevel !== 'All' && r.classLevel !== classLevel) return false;
      if (language !== 'All' && r.language !== language) return false;
      if (resourceType !== 'All' && r.resourceType !== resourceType) return false;
      if (schoolFilter !== 'All' && r.schoolName !== schoolFilter) return false;
      if (q) {
        const hay = `${r.title} ${r.subject} ${r.chapter} ${r.schoolName} ${r.contributorName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeList, board, session, classLevel, language, resourceType, schoolFilter, search]);

  const handleFilePick = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setUploadError('Please choose a text/markdown study note under 2 MB.');
      return;
    }
    setUploadError('');
    setUFileName(file.name);
    if (file.type.startsWith('text/') || file.name.endsWith('.md') || file.name.endsWith('.txt')) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setUContent(reader.result.slice(0, 14500));
        }
      };
      reader.readAsText(file);
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError('');
    if (!firebaseUser) {
      setUploadError('Please sign in first to upload study materials.');
      return;
    }
    if (!uTitle.trim() || !uChapter.trim() || !uContent.trim()) {
      setUploadError('Title, chapter, and study material notes are required.');
      return;
    }
    if (!uCopyright) {
      setUploadError('Please accept the copyright originality declaration before submitting.');
      return;
    }
    setSubmitting(true);
    try {
      const id = await uploadLearningResource(
        {
          title: uTitle,
          description: uDesc || `${uBoard} ${uClass} ${uSubject} study resource on ${uChapter}`,
          resourceType: uType,
          board: uBoard,
          session: uSession,
          classLevel: uClass,
          subject: uSubject,
          chapter: uChapter,
          language: uLanguage,
          contributorName: profile?.fullName || firebaseUser.displayName || 'GyanSetu Contributor',
          schoolId: profile?.schoolId || 'independent',
          schoolName: profile?.schoolName || 'GyanSetu Independent Learner',
          visibility: uVisibility,
          fileName: uFileName || `${uTitle.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.md`,
          fileType: uType,
          contentMarkdown: uContent,
          copyrightDeclared: true,
        },
        isSuperAdmin,
      );
      await writeAuditLog('RESOURCE_UPLOAD', 'learning_resource', id, `Uploaded "${uTitle}" (${uVisibility})`);
      setUploadOpen(false);
      setUTitle('');
      setUDesc('');
      setUChapter('');
      setUContent('');
      setUFileName('');
      setUCopyright(false);
      showToast(
        isSuperAdmin
          ? 'Resource published immediately to the national library.'
          : 'Resource submitted for moderation review. Check "My Uploads" to track approval status.',
      );
      await loadData();
      setScopeTab('my_uploads');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Upload failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownload = async (item: LearningResource) => {
    const content = `# ${item.title}\n\nBoard: ${item.board} | Class: ${item.classLevel} | Subject: ${item.subject} | Chapter: ${item.chapter}\nShared by: ${item.contributorName} (${item.schoolName})\n\n---\n\n${item.contentMarkdown || item.description || ''}`;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = item.fileName || `${item.id}.md`;
    a.click();
    URL.revokeObjectURL(url);
    await rateOrTrackResource(item.id, undefined, true);
    showToast('Study resource downloaded.');
  };

  const handleBookmark = async (item: LearningResource) => {
    if (!firebaseUser) {
      showToast('Please sign in to bookmark study materials.');
      return;
    }
    try {
      await addBookmark({
        targetId: item.id,
        targetType: 'resource',
        title: item.title,
        subject: item.subject,
        board: item.board,
        classLevel: item.classLevel,
      });
      showToast('Saved to your Bookmarks.');
    } catch {
      showToast('Could not save bookmark right now.');
    }
  };

  const handleRate = async (item: LearningResource, stars: number) => {
    if (!firebaseUser) {
      showToast('Sign in to rate learning resources.');
      return;
    }
    await rateOrTrackResource(item.id, stars);
    showToast(`Thank you! Rated ${stars}/5 stars.`);
  };

  const handleReportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportItem || !firebaseUser) {
      showToast('Sign in required to submit a moderation report.');
      return;
    }
    try {
      await createResourceReport({
        resourceId: reportItem.id,
        resourceTitle: reportItem.title,
        reason: reportReason,
        details: reportDetails,
      });
      setReportItem(null);
      setReportDetails('');
      showToast('Moderation report submitted to GyanSetu reviewers.');
    } catch {
      showToast('Unable to send report right now.');
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
        <div>
          <div className="text-xs font-semibold text-[#0F9D9A]">
            GyanSetu Notes · National Cross-School Educational Resource Library
          </div>
          <h1 className="text-[30px] sm:text-[36px] font-bold text-[#142B4A] mt-1">
            Study Materials &amp; Open Knowledge Bank
          </h1>
          <p className="text-sm sm:text-base text-[#64748B] mt-1 max-w-2xl">
            Every approved <strong>PUBLIC</strong> resource uploaded by teachers and students is open across all schools nationwide. <strong>SCHOOL PRIVATE</strong> resources stay protected inside their campus.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setUploadOpen(true)}
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors whitespace-nowrap self-start md:self-auto"
        >
          <Plus className="w-4 h-4" />
          Upload Study Resource
        </button>
      </div>

      {toast && (
        <div className="mb-6 p-4 rounded-xl bg-[#16A34A]/10 border border-[#16A34A]/30 text-sm font-medium text-[#16A34A]">
          {toast}
        </div>
      )}

      {/* Visibility Scope Switcher */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        <button
          type="button"
          onClick={() => setScopeTab('public')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
            scopeTab === 'public'
              ? 'bg-[#142B4A] text-white'
              : 'bg-white border border-[#E2E8F0] text-[#172033] hover:bg-[#F5F8FC]'
          }`}
        >
          <Globe className="w-4 h-4" />
          Public National Library ({publicRes.length})
        </button>
        <button
          type="button"
          onClick={() => setScopeTab('school_private')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
            scopeTab === 'school_private'
              ? 'bg-[#142B4A] text-white'
              : 'bg-white border border-[#E2E8F0] text-[#172033] hover:bg-[#F5F8FC]'
          }`}
        >
          <Lock className="w-4 h-4" />
          My School Private ({privateRes.length})
        </button>
        <button
          type="button"
          onClick={() => setScopeTab('my_uploads')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
            scopeTab === 'my_uploads'
              ? 'bg-[#142B4A] text-white'
              : 'bg-white border border-[#E2E8F0] text-[#172033] hover:bg-[#F5F8FC]'
          }`}
        >
          <Upload className="w-4 h-4" />
          My Uploads ({myUploads.length})
        </button>
      </div>

      {/* Filters Grid */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 mb-8 space-y-4">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by title, subject, chapter, contributor, or school..."
            className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[#E2E8F0] text-sm focus:outline-none focus:border-[#2563EB]"
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <select value={board} onChange={(e) => setBoard(e.target.value)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium bg-white">
            <option value="All">All Boards</option>
            {BOARDS.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <select value={session} onChange={(e) => setSession(e.target.value)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium bg-white">
            <option value="All">All Sessions</option>
            {ACADEMIC_SESSIONS.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          <select value={classLevel} onChange={(e) => setClassLevel(e.target.value)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium bg-white">
            <option value="All">All Classes</option>
            {CLASS_LEVELS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={language} onChange={(e) => setLanguage(e.target.value)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium bg-white">
            <option value="All">All Languages</option>
            {SUPPORTED_LANGUAGES.map((l) => <option key={l.code} value={l.name}>{l.name}</option>)}
          </select>
          <select value={resourceType} onChange={(e) => setResourceType(e.target.value)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium bg-white">
            <option value="All">All Types</option>
            {RESOURCE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
          <select value={schoolFilter} onChange={(e) => setSchoolFilter(e.target.value)} className="px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium bg-white">
            {schoolOptions.map((s) => <option key={s} value={s}>{s === 'All' ? 'All Schools' : s}</option>)}
          </select>
        </div>
      </div>

      {/* Resource Cards */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-52 rounded-2xl bg-white border border-[#E2E8F0] animate-pulse p-6" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-10 text-center">
          <p className="text-base font-semibold text-[#142B4A]">
            {scopeTab === 'school_private' && !firebaseUser
              ? 'Sign in with your school account to access school-private resources.'
              : 'No study materials match your selected filters.'}
          </p>
          <p className="text-sm text-[#64748B] mt-1">
            Try widening your filters or contribute an original study resource to help learners across India.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {filtered.map((item) => {
            const avgRating = item.ratingCount ? (Number(item.ratingSum || 0) / item.ratingCount).toFixed(1) : 'New';
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-[#E2E8F0] p-6 flex flex-col justify-between hover:border-[#2563EB]/40 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="text-[#64748B] flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-[#0F9D9A]">{item.resourceType}</span>
                      <span>·</span>
                      <span>{item.board}</span>
                      <span>·</span>
                      <span>{item.classLevel}</span>
                      <span>·</span>
                      <span>{item.language}</span>
                    </div>
                    <span
                      className={`font-semibold whitespace-nowrap ${
                        item.approvalStatus === 'approved'
                          ? 'text-[#16A34A]'
                          : item.approvalStatus === 'rejected'
                            ? 'text-[#DC2626]'
                            : 'text-[#F59E0B]'
                      }`}
                    >
                      {item.approvalStatus === 'approved'
                        ? 'Approved'
                        : item.approvalStatus === 'rejected'
                          ? 'Rejected'
                          : 'Pending Review'}
                    </span>
                  </div>

                  <h2 className="text-[19px] font-bold text-[#142B4A] mt-2.5">{item.title}</h2>
                  <div className="text-xs font-medium text-[#2563EB] mt-1">
                    {item.subject} · {item.chapter}
                  </div>
                  {item.description && (
                    <p className="text-sm text-[#64748B] mt-2 line-clamp-2 leading-relaxed">{item.description}</p>
                  )}

                  <div className="mt-4 text-xs text-[#64748B] space-y-1">
                    <div>
                      Contributor: <strong className="text-[#172033]">{item.contributorName}</strong> · School:{' '}
                      <strong className="text-[#172033]">{item.schoolName}</strong>
                    </div>
                    <div className="flex items-center gap-3 tabular-nums">
                      <span>{item.visibility === 'public' ? 'Public Network' : 'School Private'}</span>
                      <span>·</span>
                      <span>v{item.version || 1}</span>
                      <span>·</span>
                      <span>Rating: {avgRating}</span>
                      <span>·</span>
                      <span>{item.downloadCount || 0} downloads</span>
                    </div>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setPreviewItem(item)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDownload(item)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#F5F8FC] hover:bg-slate-200/70 text-[#142B4A] text-xs font-semibold"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Download
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleBookmark(item)}
                      className="p-2 rounded-lg text-[#64748B] hover:text-[#2563EB] hover:bg-[#F5F8FC]"
                      title="Bookmark"
                      aria-label="Bookmark resource"
                    >
                      <Bookmark className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setReportItem(item)}
                      className="p-2 rounded-lg text-[#64748B] hover:text-[#DC2626] hover:bg-[#F5F8FC]"
                      title="Report resource"
                      aria-label="Report resource"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Preview Modal */}
      {previewItem && (
        <div className="fixed inset-0 z-50 bg-[#142B4A]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="text-xs text-[#0F9D9A] font-semibold">
                  {previewItem.board} · {previewItem.classLevel} · {previewItem.subject} · v{previewItem.version || 1}
                </div>
                <h3 className="text-lg font-bold text-[#142B4A] truncate">{previewItem.title}</h3>
              </div>
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="p-2 rounded-lg text-[#64748B] hover:bg-[#F5F8FC]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4 text-sm text-[#172033] leading-relaxed">
              <div className="text-xs text-[#64748B]">
                Shared by <strong className="text-[#142B4A]">{previewItem.contributorName}</strong> from{' '}
                <strong className="text-[#142B4A]">{previewItem.schoolName}</strong> · Language: {previewItem.language}
              </div>
              <div className="p-5 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] prose prose-sm max-w-none">
                <ReactMarkdown>{previewItem.contentMarkdown || previewItem.description || ''}</ReactMarkdown>
              </div>
              <div className="flex items-center justify-between pt-2">
                <div className="flex items-center gap-1">
                  <span className="text-xs font-semibold text-[#64748B] mr-2">Rate this resource:</span>
                  {[1, 2, 3, 4, 5].map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => handleRate(previewItem, st)}
                      className="p-1 text-[#F59E0B] hover:scale-110 transition-transform"
                      aria-label={`Rate ${st} stars`}
                    >
                      <Star className="w-4 h-4 fill-current" />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => handleDownload(previewItem)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download Notes
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upload Resource Modal (10-Step Workflow) */}
      {uploadOpen && (
        <div className="fixed inset-0 z-50 bg-[#142B4A]/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] max-w-2xl w-full max-h-[90vh] overflow-y-auto shadow-2xl">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between sticky top-0 bg-white z-10">
              <div>
                <h3 className="text-lg font-bold text-[#142B4A]">Upload Study Material to GyanSetu</h3>
                <p className="text-xs text-[#64748B]">Original student &amp; teacher notes, worksheets, or revision sheets</p>
              </div>
              <button type="button" onClick={() => setUploadOpen(false)} className="p-2 rounded-lg hover:bg-[#F5F8FC]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleUploadSubmit} className="p-6 space-y-4">
              {uploadError && (
                <div className="p-3 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/30 text-xs font-medium text-[#DC2626]">
                  {uploadError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#142B4A] mb-1">
                  1. Choose Study File (optional .md / .txt to auto-load)
                </label>
                <input
                  type="file"
                  accept=".md,.txt,.pdf"
                  onChange={handleFilePick}
                  className="w-full text-xs text-[#64748B] file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:bg-[#F5F8FC] file:text-[#142B4A] file:font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#142B4A] mb-1">2. Resource Title *</label>
                <input
                  type="text"
                  required
                  value={uTitle}
                  onChange={(e) => setUTitle(e.target.value)}
                  placeholder="e.g., Chemical Reactions & Equations Mind Map + Solved Formulas"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm"
                />
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#142B4A] mb-1">3. Board *</label>
                  <select value={uBoard} onChange={(e) => setUBoard(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white">
                    {BOARDS.map((b) => <option key={b} value={b}>{b}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#142B4A] mb-1">4. Class *</label>
                  <select value={uClass} onChange={(e) => setUClass(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white">
                    {CLASS_LEVELS.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#142B4A] mb-1">Resource Type *</label>
                  <select value={uType} onChange={(e) => setUType(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white">
                    {RESOURCE_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#142B4A] mb-1">5. Subject *</label>
                  <input
                    type="text"
                    required
                    value={uSubject}
                    onChange={(e) => setUSubject(e.target.value)}
                    placeholder="Science, Mathematics..."
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#142B4A] mb-1">6. Chapter *</label>
                  <input
                    type="text"
                    required
                    value={uChapter}
                    onChange={(e) => setUChapter(e.target.value)}
                    placeholder="Chapter title"
                    className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#142B4A] mb-1">7. Language *</label>
                  <select value={uLanguage} onChange={(e) => setULanguage(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white">
                    {SUPPORTED_LANGUAGES.map((l) => <option key={l.code} value={l.name}>{l.name}</option>)}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#142B4A] mb-1">Short Description</label>
                <input
                  type="text"
                  value={uDesc}
                  onChange={(e) => setUDesc(e.target.value)}
                  placeholder="What topics, formulas, or exam questions does this resource cover?"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#E2E8F0] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#142B4A] mb-1">Study Notes Content (Markdown supported) *</label>
                <textarea
                  rows={5}
                  required
                  value={uContent}
                  onChange={(e) => setUContent(e.target.value)}
                  placeholder="Write or paste your original study notes, formulas, key definitions, or revision points..."
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#142B4A] mb-1.5">8. Visibility Setting *</label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setUVisibility('public')}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      uVisibility === 'public' ? 'border-[#2563EB] bg-[#2563EB]/5' : 'border-[#E2E8F0]'
                    }`}
                  >
                    <div className="text-sm font-bold text-[#142B4A] flex items-center gap-1.5">
                      <Globe className="w-4 h-4 text-[#2563EB]" /> PUBLIC (National Network)
                    </div>
                    <div className="text-xs text-[#64748B] mt-1">
                      Once approved, students from ALL schools across India can study from it.
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => setUVisibility('school_private')}
                    className={`p-3.5 rounded-xl border text-left transition-all ${
                      uVisibility === 'school_private' ? 'border-[#142B4A] bg-[#142B4A]/5' : 'border-[#E2E8F0]'
                    }`}
                  >
                    <div className="text-sm font-bold text-[#142B4A] flex items-center gap-1.5">
                      <Lock className="w-4 h-4 text-[#142B4A]" /> SCHOOL PRIVATE
                    </div>
                    <div className="text-xs text-[#64748B] mt-1">
                      Restricted strictly to verified members of your own school.
                    </div>
                  </button>
                </div>
              </div>

              <label className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={uCopyright}
                  onChange={(e) => setUCopyright(e.target.checked)}
                  className="mt-0.5 rounded"
                />
                <span className="text-xs text-[#172033] leading-relaxed">
                  <strong>9. Copyright Declaration:</strong> I confirm this is my original educational work or properly licensed material and does not reproduce copyrighted commercial textbooks, guidebooks, or NCERT PDFs.
                </span>
              </label>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setUploadOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-[#E2E8F0] text-sm font-semibold text-[#64748B]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] disabled:opacity-50 text-white text-sm font-semibold"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  {submitting ? 'Submitting...' : '10. Submit for Review'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Report Modal */}
      {reportItem && (
        <div className="fixed inset-0 z-50 bg-[#142B4A]/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleReportSubmit}
            className="bg-white rounded-2xl border border-[#E2E8F0] max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#142B4A]">Report Study Resource</h3>
              <button type="button" onClick={() => setReportItem(null)}><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-[#64748B]">Flagging: <strong>{reportItem.title}</strong></p>
            <select
              value={reportReason}
              onChange={(e) => setReportReason(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white"
            >
              <option>Inaccurate academic content</option>
              <option>Copyright concern</option>
              <option>Inappropriate or unsafe material</option>
              <option>Wrong board / class tagging</option>
            </select>
            <textarea
              rows={3}
              value={reportDetails}
              onChange={(e) => setReportDetails(e.target.value)}
              placeholder="Share brief details for our moderation team..."
              className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm"
            />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setReportItem(null)} className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#DC2626] text-white text-xs font-semibold">
                Submit Report
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
