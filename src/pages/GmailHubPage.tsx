import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Mail,
  Inbox,
  Star,
  Send,
  FileEdit,
  Trash2,
  Search,
  RefreshCw,
  Archive,
  MailOpen,
  Reply,
  Plus,
  Tag,
  AlertTriangle,
  CheckCircle2,
  X,
  LogOut,
  Sparkles,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { GoogleSignInButton } from '../components/GoogleSignInButton.tsx';
import {
  initGmailAuth,
  signInWithGmail,
  disconnectGmailSession,
  clearGmailAccessToken,
  fetchGmailProfile,
  fetchGmailLabels,
  listGmailMessages,
  sendGmailMessage,
  createGmailDraft,
  modifyGmailMessageLabels,
  trashGmailMessage,
  untrashGmailMessage,
  deleteGmailMessagePermanently,
  createGmailLabel,
  deleteGmailLabel,
  GmailAuthError,
  type GmailLabel,
  type GmailMessageSummary,
  type GmailProfile,
} from '../lib/gmailService.ts';

interface PendingConfirmation {
  title: string;
  description: string;
  details?: string[];
  confirmLabel: string;
  destructive?: boolean;
  onConfirm: () => Promise<void>;
}

const SYSTEM_FOLDERS = [
  { id: 'INBOX', label: 'Inbox', icon: Inbox },
  { id: 'STARRED', label: 'Starred', icon: Star },
  { id: 'SENT', label: 'Sent', icon: Send },
  { id: 'DRAFT', label: 'Drafts', icon: FileEdit },
  { id: 'TRASH', label: 'Trash', icon: Trash2 },
] as const;

const ACADEMIC_TEMPLATES = [
  {
    label: 'Ask Teacher a Doubt',
    subject: 'Question Regarding Chapter Concept',
    body: 'Respected Teacher,\n\nI was revising our recent chapter on GyanSetu and had a quick doubt regarding:\n[Describe topic/question here]\n\nCould you please guide me during class or reply when convenient?\n\nThank you,\n',
  },
  {
    label: 'School Partnership Inquiry',
    subject: 'Inter-School Academic Collaboration via GyanSetu',
    body: 'Dear Principal / Coordinator,\n\nWe connected with your school on the GyanSetu Education Network and would like to propose a joint Science Exhibition / Quiz collaboration for Classes 8–12.\n\nPlease let us know a convenient time to discuss.\n\nWarm regards,\n',
  },
  {
    label: 'Parent-Teacher Follow-up',
    subject: 'Academic Progress Check-in',
    body: 'Dear Sir/Madam,\n\nI am writing to check in on upcoming exam dates and recommended revision topics for this term.\n\nThank you for your guidance and support.\n\nBest regards,\n',
  },
];

function formatShortDate(dateHeader: string, internalDate: string): string {
  const ts = internalDate ? Number(internalDate) : Date.parse(dateHeader);
  if (!ts || Number.isNaN(ts)) return '';
  const d = new Date(ts);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  }
  return d.toLocaleDateString([], { month: 'short', day: 'numeric' });
}

function parseSenderName(from: string): string {
  const match = from.match(/^"?([^"<]+)"?\s*</);
  if (match && match[1].trim()) return match[1].trim();
  return from.replace(/[<>]/g, '').trim();
}

function extractEmailAddress(from: string): string {
  const match = from.match(/<([^>]+)>/);
  return match ? match[1].trim() : from.trim();
}

export const GmailHubPage: React.FC = () => {
  // Strict auth gating state
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Live Gmail data state (never pre-populated with fake data)
  const [gmailProfile, setGmailProfile] = useState<GmailProfile | null>(null);
  const [labels, setLabels] = useState<GmailLabel[]>([]);
  const [messages, setMessages] = useState<GmailMessageSummary[]>([]);
  const [activeFolder, setActiveFolder] = useState<string>('INBOX');
  const [searchInput, setSearchInput] = useState('');
  const [activeQuery, setActiveQuery] = useState('');
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<string[]>([]);

  // UI feedback & loading states
  const [loadingList, setLoadingList] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Confirmation modal state (mandatory before any mutating/destructive Gmail call)
  const [pendingConfirmation, setPendingConfirmation] = useState<PendingConfirmation | null>(null);

  // Compose / Reply modal state
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTo, setComposeTo] = useState('');
  const [composeCc, setComposeCc] = useState('');
  const [composeSubject, setComposeSubject] = useState('');
  const [composeBody, setComposeBody] = useState('');
  const [composeThreadId, setComposeThreadId] = useState<string | undefined>(undefined);

  // Custom label creation
  const [newLabelName, setNewLabelName] = useState('');
  const [showNewLabelInput, setShowNewLabelInput] = useState(false);

  // Optional AI Summary for selected email
  const [aiSummary, setAiSummary] = useState<string | null>(null);
  const [aiSummarizing, setAiSummarizing] = useState(false);

  const selectedMessage = useMemo(
    () => messages.find((m) => m.id === selectedMessageId) || null,
    [messages, selectedMessageId],
  );

  const userLabels = useMemo(
    () => labels.filter((l) => l.type === 'user'),
    [labels],
  );

  const handleApiError = useCallback((err: unknown) => {
    if (err instanceof GmailAuthError && err.status === 401) {
      clearGmailAccessToken();
      setToken(null);
      setNeedsAuth(true);
      setAuthNotice(err.message);
      return;
    }
    setErrorBanner(err instanceof Error ? err.message : 'Unable to complete Gmail request.');
  }, []);

  const loadMailbox = useCallback(
    async (accessToken: string, folder: string, query: string) => {
      setLoadingList(true);
      setErrorBanner(null);
      setCheckedIds([]);
      try {
        const [prof, lbls, msgs] = await Promise.all([
          fetchGmailProfile(accessToken),
          fetchGmailLabels(accessToken),
          listGmailMessages(accessToken, {
            labelId: query.trim() ? undefined : folder,
            query,
            maxResults: 20,
          }),
        ]);
        setGmailProfile(prof);
        setLabels(lbls);
        setMessages(msgs);
        setSelectedMessageId((prev) => (prev && msgs.some((m) => m.id === prev) ? prev : msgs[0]?.id || null));
      } catch (err) {
        handleApiError(err);
      } finally {
        setLoadingList(false);
      }
    },
    [handleApiError],
  );

  useEffect(() => {
    const unsubscribe = initGmailAuth(
      (signedInUser, accessToken) => {
        setUser(signedInUser);
        setToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      () => {
        setUser(null);
        setToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      },
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!needsAuth && token) {
      loadMailbox(token, activeFolder, activeQuery);
    }
  }, [needsAuth, token, activeFolder, activeQuery, loadMailbox]);

  useEffect(() => {
    setAiSummary(null);
  }, [selectedMessageId]);

  const handleConnectGmail = async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    setErrorBanner(null);
    try {
      const result = await signInWithGmail();
      setUser(result.user);
      setToken(result.accessToken);
      setNeedsAuth(false);
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setAuthNotice('Sign-in was cancelled before completing authorization.');
      } else if (code === 'auth/popup-blocked') {
        setAuthNotice('Pop-up was blocked by your browser. Please allow pop-ups and try again.');
      } else {
        setAuthNotice(err instanceof Error ? err.message : 'Unable to connect to Gmail. Please try again.');
      }
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleDisconnect = async () => {
    await disconnectGmailSession();
    setToken(null);
    setUser(null);
    setGmailProfile(null);
    setMessages([]);
    setLabels([]);
    setNeedsAuth(true);
    setSuccessBanner(null);
  };

  const executeConfirmedAction = async () => {
    if (!pendingConfirmation) return;
    setActionBusy(true);
    setErrorBanner(null);
    try {
      await pendingConfirmation.onConfirm();
      setPendingConfirmation(null);
    } catch (err) {
      setPendingConfirmation(null);
      handleApiError(err);
    } finally {
      setActionBusy(false);
    }
  };

  // --- Mutating Actions (All Gated Behind Explicit Confirmation Modal) ---
  const requestSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !composeTo.trim() || !composeSubject.trim()) {
      setErrorBanner('Please enter both a recipient email address and a subject.');
      return;
    }
    const preview = composeBody.trim().slice(0, 160) + (composeBody.trim().length > 160 ? '…' : '');
    setPendingConfirmation({
      title: 'Send this email via Gmail?',
      description: 'This will immediately send an email from your connected Gmail account.',
      details: [
        `To: ${composeTo.trim()}`,
        ...(composeCc.trim() ? [`Cc: ${composeCc.trim()}`] : []),
        `Subject: ${composeSubject.trim()}`,
        `Preview: ${preview || '(Empty body)'}`,
      ],
      confirmLabel: 'Confirm & Send Email',
      onConfirm: async () => {
        await sendGmailMessage(token, {
          to: composeTo,
          cc: composeCc,
          subject: composeSubject,
          body: composeBody,
          threadId: composeThreadId,
        });
        setComposeOpen(false);
        setComposeTo('');
        setComposeCc('');
        setComposeSubject('');
        setComposeBody('');
        setComposeThreadId(undefined);
        setSuccessBanner('Email sent via Gmail.');
        await loadMailbox(token, activeFolder, activeQuery);
      },
    });
  };

  const requestSaveDraft = () => {
    if (!token) return;
    setPendingConfirmation({
      title: 'Save email as a Gmail Draft?',
      description: 'A new draft will be created in your Gmail Drafts folder.',
      details: [
        `To: ${composeTo.trim() || '(Not set)'}`,
        `Subject: ${composeSubject.trim() || '(No Subject)'}`,
      ],
      confirmLabel: 'Save Draft',
      onConfirm: async () => {
        await createGmailDraft(token, {
          to: composeTo,
          cc: composeCc,
          subject: composeSubject || '(No Subject)',
          body: composeBody,
        });
        setComposeOpen(false);
        setSuccessBanner('Draft saved to your Gmail account.');
        await loadMailbox(token, activeFolder, activeQuery);
      },
    });
  };

  const requestToggleRead = (msg: GmailMessageSummary) => {
    if (!token) return;
    const markAsRead = msg.isUnread;
    setPendingConfirmation({
      title: markAsRead ? 'Mark message as read?' : 'Mark message as unread?',
      description: `This updates the read status of "${msg.subject}" in your Gmail mailbox.`,
      confirmLabel: markAsRead ? 'Mark as Read' : 'Mark as Unread',
      onConfirm: async () => {
        await modifyGmailMessageLabels(
          token,
          msg.id,
          markAsRead ? [] : ['UNREAD'],
          markAsRead ? ['UNREAD'] : [],
        );
        setSuccessBanner(markAsRead ? 'Marked as read.' : 'Marked as unread.');
        await loadMailbox(token, activeFolder, activeQuery);
      },
    });
  };

  const requestToggleStar = (msg: GmailMessageSummary) => {
    if (!token) return;
    const willStar = !msg.isStarred;
    setPendingConfirmation({
      title: willStar ? 'Star this email in Gmail?' : 'Remove star from this email?',
      description: `This updates the STARRED label on "${msg.subject}".`,
      confirmLabel: willStar ? 'Add Star' : 'Remove Star',
      onConfirm: async () => {
        await modifyGmailMessageLabels(
          token,
          msg.id,
          willStar ? ['STARRED'] : [],
          willStar ? [] : ['STARRED'],
        );
        setSuccessBanner(willStar ? 'Email starred.' : 'Star removed.');
        await loadMailbox(token, activeFolder, activeQuery);
      },
    });
  };

  const requestArchiveMessage = (msg: GmailMessageSummary) => {
    if (!token) return;
    setPendingConfirmation({
      title: 'Archive this email?',
      description: `This removes "${msg.subject}" from your Gmail Inbox (it remains accessible under All Mail).`,
      confirmLabel: 'Archive Email',
      onConfirm: async () => {
        await modifyGmailMessageLabels(token, msg.id, [], ['INBOX']);
        setSuccessBanner('Email archived.');
        await loadMailbox(token, activeFolder, activeQuery);
      },
    });
  };

  const requestTrashMessages = (targetMessages: GmailMessageSummary[]) => {
    if (!token || targetMessages.length === 0) return;
    setPendingConfirmation({
      title: `Move ${targetMessages.length} email${targetMessages.length > 1 ? 's' : ''} to Gmail Trash?`,
      description: 'Selected message(s) will be moved to your Gmail Trash folder.',
      details: targetMessages.slice(0, 5).map((m) => `• ${m.subject} (${parseSenderName(m.from)})`),
      confirmLabel: 'Move to Trash',
      destructive: true,
      onConfirm: async () => {
        for (const m of targetMessages) {
          await trashGmailMessage(token, m.id);
        }
        setSuccessBanner(`Moved ${targetMessages.length} message(s) to Trash.`);
        await loadMailbox(token, activeFolder, activeQuery);
      },
    });
  };

  const requestRestoreFromTrash = (msg: GmailMessageSummary) => {
    if (!token) return;
    setPendingConfirmation({
      title: 'Restore email from Trash?',
      description: `This restores "${msg.subject}" back out of Gmail Trash.`,
      confirmLabel: 'Restore Email',
      onConfirm: async () => {
        await untrashGmailMessage(token, msg.id);
        setSuccessBanner('Email restored from Trash.');
        await loadMailbox(token, activeFolder, activeQuery);
      },
    });
  };

  const requestPermanentDelete = (msg: GmailMessageSummary) => {
    if (!token) return;
    setPendingConfirmation({
      title: 'Permanently delete this email?',
      description: `Are you sure you want to permanently delete "${msg.subject}"? This action cannot be undone and cannot be recovered from Gmail Trash.`,
      confirmLabel: 'Permanently Delete',
      destructive: true,
      onConfirm: async () => {
        await deleteGmailMessagePermanently(token, msg.id);
        setSuccessBanner('Email permanently deleted.');
        await loadMailbox(token, activeFolder, activeQuery);
      },
    });
  };

  const requestCreateLabel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || newLabelName.trim().length < 2) return;
    const name = newLabelName.trim();
    setPendingConfirmation({
      title: `Create Gmail label "${name}"?`,
      description: 'This creates a new custom label in your connected Gmail account.',
      confirmLabel: 'Create Label',
      onConfirm: async () => {
        await createGmailLabel(token, name);
        setNewLabelName('');
        setShowNewLabelInput(false);
        setSuccessBanner(`Created label "${name}".`);
        await loadMailbox(token, activeFolder, activeQuery);
      },
    });
  };

  const requestDeleteLabel = (lbl: GmailLabel) => {
    if (!token) return;
    setPendingConfirmation({
      title: `Delete Gmail label "${lbl.name}"?`,
      description: 'Deleting this custom label removes the label from your Gmail account (emails themselves are not deleted).',
      confirmLabel: 'Delete Label',
      destructive: true,
      onConfirm: async () => {
        await deleteGmailLabel(token, lbl.id);
        if (activeFolder === lbl.id) setActiveFolder('INBOX');
        setSuccessBanner(`Deleted label "${lbl.name}".`);
        await loadMailbox(token, activeFolder === lbl.id ? 'INBOX' : activeFolder, activeQuery);
      },
    });
  };

  const openReply = (msg: GmailMessageSummary) => {
    setComposeTo(extractEmailAddress(msg.from));
    setComposeCc('');
    setComposeSubject(msg.subject.toLowerCase().startsWith('re:') ? msg.subject : `Re: ${msg.subject}`);
    setComposeBody(`\n\n--- On ${msg.date || 'earlier'}, ${parseSenderName(msg.from)} wrote ---\n${msg.snippet}`);
    setComposeThreadId(msg.threadId);
    setComposeOpen(true);
  };

  const handleSummarizeWithAI = async (msg: GmailMessageSummary) => {
    setAiSummarizing(true);
    setAiSummary(null);
    try {
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'summary',
          prompt: `Summarize this school/academic email into 3 concise bullet points and list any deadlines or action items:\n\nSubject: ${msg.subject}\nFrom: ${msg.from}\n\n${msg.bodyText.slice(0, 4000)}`,
          board: 'CBSE',
          classLevel: 'General',
          subject: 'Communication',
          language: 'English',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not summarize email.');
      setAiSummary(data.answer);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'AI summary unavailable right now.');
    } finally {
      setAiSummarizing(false);
    }
  };

  const toggleChecked = (id: string) => {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  // --- Auth Loading Gate ---
  if (isCheckingAuth) {
    return (
      <div className="min-h-[70vh] bg-[#F5F8FC] flex items-center justify-center p-6">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-8 flex items-center gap-3 text-sm font-medium text-[#475569]">
          <RefreshCw className="w-5 h-5 text-[#2563EB] animate-spin" />
          Checking your Gmail connection status...
        </div>
      </div>
    );
  }

  // --- Signed-Out Connect Screen (Zero Mock/Seed Data) ---
  if (needsAuth || !token) {
    return (
      <div className="min-h-[calc(100vh-4rem)] bg-[#F5F8FC] py-14 px-4 sm:px-6 lg:px-8 flex items-center justify-center">
        <div className="max-w-3xl w-full bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden shadow-sm">
          <div className="bg-[#142B4A] text-white p-8 sm:p-10">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-11 h-11 rounded-xl bg-white/10 flex items-center justify-center">
                <Mail className="w-6 h-6 text-[#60A5FA]" />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
                  GyanSetu · Gmail Workspace
                </p>
                <h1 className="text-2xl sm:text-3xl font-bold font-heading">
                  Connect Your Gmail Account
                </h1>
              </div>
            </div>
            <p className="text-sm sm:text-base text-[#CBD5E1] leading-relaxed max-w-2xl">
              Sign in with Google to access your real Gmail inbox inside GyanSetu. Read school circulars, reply to teachers or partner schools, organize messages with labels, and summarize long notices—with explicit confirmation before any email is sent, modified, or deleted.
            </p>
          </div>

          <div className="p-8 sm:p-10 space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                <Inbox className="w-5 h-5 text-[#2563EB] mb-2" />
                <p className="text-sm font-bold text-[#142B4A]">Read & Search Gmail</p>
                <p className="text-xs text-[#475569] mt-1">
                  Browse Inbox, Starred, Sent, Drafts, Trash, and custom labels with live Gmail search.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                <Send className="w-5 h-5 text-[#0F9D9A] mb-2" />
                <p className="text-sm font-bold text-[#142B4A]">Compose & Reply Safely</p>
                <p className="text-xs text-[#475569] mt-1">
                  Draft and send school emails with academic templates and mandatory review confirmation.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                <ShieldCheck className="w-5 h-5 text-[#7C3AED] mb-2" />
                <p className="text-sm font-bold text-[#142B4A]">In-Memory Privacy</p>
                <p className="text-xs text-[#475569] mt-1">
                  Your Gmail access token stays strictly in memory for this session and clears when you sign out.
                </p>
              </div>
            </div>

            {authNotice && (
              <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
                <span>{authNotice}</span>
              </div>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pt-2 border-t border-[#E2E8F0]">
              <GoogleSignInButton
                onClick={handleConnectGmail}
                disabled={isLoggingIn}
                label={isLoggingIn ? 'Connecting to Gmail...' : 'Sign in with Google'}
              />
              <p className="text-xs text-[#64748B]">
                Connects directly to Google Workspace Gmail API with your permission.
              </p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // --- Authenticated Live Gmail Workspace ---
  return (
    <div className="min-h-[calc(100vh-4rem)] bg-[#F5F8FC] py-6 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-4">
        {/* Top Bar */}
        <div className="bg-[#142B4A] text-white rounded-2xl p-5 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
              GyanSetu Mail · Connected to Gmail
            </p>
            <h1 className="text-xl sm:text-2xl font-bold font-heading mt-0.5">
              {gmailProfile?.emailAddress || user?.email || 'Your Gmail Mailbox'}
            </h1>
            {gmailProfile && (
              <p className="text-xs text-[#CBD5E1] mt-1 tabular-nums">
                {gmailProfile.messagesTotal.toLocaleString()} messages · {gmailProfile.threadsTotal.toLocaleString()} threads
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setComposeTo('');
                setComposeCc('');
                setComposeSubject('');
                setComposeBody('');
                setComposeThreadId(undefined);
                setComposeOpen(true);
              }}
              className="px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              Compose Email
            </button>
            <button
              type="button"
              onClick={() => loadMailbox(token, activeFolder, activeQuery)}
              disabled={loadingList}
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <RefreshCw className={`w-4 h-4 ${loadingList ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button
              type="button"
              onClick={handleDisconnect}
              className="px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-red-600/80 text-white text-sm font-semibold inline-flex items-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              Disconnect
            </button>
          </div>
        </div>

        {errorBanner && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-sm text-red-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              <span>{errorBanner}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => loadMailbox(token, activeFolder, activeQuery)}
                className="text-xs font-semibold underline"
              >
                Retry
              </button>
              <button type="button" onClick={() => setErrorBanner(null)} className="text-xs font-semibold">
                Dismiss
              </button>
            </div>
          </div>
        )}

        {successBanner && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successBanner}</span>
            </div>
            <button type="button" onClick={() => setSuccessBanner(null)} className="text-xs font-semibold underline">
              Dismiss
            </button>
          </div>
        )}

        {/* Search Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            setActiveQuery(searchInput);
          }}
          className="bg-white rounded-2xl border border-[#E2E8F0] p-3 flex flex-col sm:flex-row gap-2"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search Gmail (e.g., from:principal@school.edu.in, subject:exam, is:unread)"
              className="w-full pl-10 pr-4 py-2 rounded-xl border border-[#CBD5E1] text-sm focus:outline-none focus:ring-2 focus:ring-[#2563EB]/25 focus:border-[#2563EB]"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-[#142B4A] hover:bg-[#1E3A5F] text-white text-sm font-semibold"
            >
              Search
            </button>
            {activeQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setActiveQuery('');
                }}
                className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#475569]"
              >
                Clear
              </button>
            )}
          </div>
        </form>

        {/* Main 3-Column Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Folders & Labels Sidebar */}
          <aside className="lg:col-span-3 bg-white rounded-2xl border border-[#E2E8F0] p-4 space-y-5 h-fit">
            <div>
              <p className="px-2 text-xs font-bold uppercase tracking-wider text-[#64748B] mb-2">
                Folders
              </p>
              <nav className="space-y-1">
                {SYSTEM_FOLDERS.map((f) => {
                  const Icon = f.icon;
                  const active = activeFolder === f.id && !activeQuery;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setActiveQuery('');
                        setSearchInput('');
                        setActiveFolder(f.id);
                      }}
                      className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm font-semibold transition-colors ${
                        active ? 'bg-[#142B4A] text-white' : 'text-[#334155] hover:bg-[#F1F5F9]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Icon className="w-4 h-4" />
                        {f.label}
                      </span>
                    </button>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t border-[#E2E8F0]">
              <div className="flex items-center justify-between px-2 mb-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#64748B]">
                  Labels ({userLabels.length})
                </p>
                <button
                  type="button"
                  onClick={() => setShowNewLabelInput((v) => !v)}
                  className="text-xs font-semibold text-[#2563EB] hover:underline"
                >
                  + New
                </button>
              </div>

              {showNewLabelInput && (
                <form onSubmit={requestCreateLabel} className="mb-3 flex gap-1.5">
                  <input
                    type="text"
                    value={newLabelName}
                    onChange={(e) => setNewLabelName(e.target.value)}
                    placeholder="Label name"
                    className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-xs"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1.5 rounded-lg bg-[#2563EB] text-white text-xs font-semibold"
                  >
                    Add
                  </button>
                </form>
              )}

              {userLabels.length === 0 ? (
                <p className="px-2 text-xs text-[#94A3B8]">No custom labels yet.</p>
              ) : (
                <div className="space-y-1 max-h-56 overflow-y-auto">
                  {userLabels.map((lbl) => {
                    const active = activeFolder === lbl.id && !activeQuery;
                    return (
                      <div
                        key={lbl.id}
                        className={`flex items-center justify-between gap-1 px-2.5 py-1.5 rounded-xl text-xs font-semibold ${
                          active ? 'bg-[#2563EB] text-white' : 'text-[#334155] hover:bg-[#F1F5F9]'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActiveQuery('');
                            setSearchInput('');
                            setActiveFolder(lbl.id);
                          }}
                          className="flex items-center gap-2 truncate flex-1 text-left"
                        >
                          <Tag className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{lbl.name}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => requestDeleteLabel(lbl)}
                          aria-label={`Delete label ${lbl.name}`}
                          className={`p-1 rounded hover:bg-black/10 ${active ? 'text-white' : 'text-[#94A3B8] hover:text-red-600'}`}
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </aside>

          {/* Message List */}
          <section className="lg:col-span-4 bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden flex flex-col">
            <div className="px-4 py-3 border-b border-[#E2E8F0] flex items-center justify-between gap-2 bg-[#F8FAFC]">
              <p className="text-xs font-bold uppercase tracking-wider text-[#142B4A] truncate">
                {activeQuery ? `Search: ${activeQuery}` : activeFolder}
              </p>
              {checkedIds.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    requestTrashMessages(messages.filter((m) => checkedIds.includes(m.id)))
                  }
                  className="px-2.5 py-1 rounded-lg bg-red-50 text-red-700 border border-red-200 text-xs font-semibold inline-flex items-center gap-1"
                >
                  <Trash2 className="w-3 h-3" />
                  Trash ({checkedIds.length})
                </button>
              )}
            </div>

            <div className="divide-y divide-[#E2E8F0] max-h-[620px] overflow-y-auto flex-1">
              {loadingList ? (
                <div className="p-4 space-y-3">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <div key={n} className="animate-pulse space-y-2 p-2">
                      <div className="h-3.5 bg-[#E2E8F0] rounded w-1/2" />
                      <div className="h-3 bg-[#E2E8F0] rounded w-3/4" />
                      <div className="h-3 bg-[#F1F5F9] rounded w-full" />
                    </div>
                  ))}
                </div>
              ) : messages.length === 0 ? (
                <div className="p-10 text-center">
                  <Inbox className="w-8 h-8 text-[#94A3B8] mx-auto mb-2" />
                  <p className="text-sm font-semibold text-[#142B4A]">No emails found</p>
                  <p className="text-xs text-[#64748B] mt-1">
                    {activeQuery
                      ? 'Try a different search keyword or clear your search filter.'
                      : 'This folder currently has no messages.'}
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const selected = msg.id === selectedMessageId;
                  return (
                    <div
                      key={msg.id}
                      className={`p-3.5 flex items-start gap-2.5 cursor-pointer transition-colors ${
                        selected ? 'bg-[#EFF6FF]' : 'hover:bg-[#F8FAFC]'
                      }`}
                      onClick={() => setSelectedMessageId(msg.id)}
                    >
                      <input
                        type="checkbox"
                        checked={checkedIds.includes(msg.id)}
                        onClick={(e) => e.stopPropagation()}
                        onChange={() => toggleChecked(msg.id)}
                        aria-label={`Select ${msg.subject}`}
                        className="mt-1 rounded border-[#94A3B8]"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className={`text-xs truncate ${msg.isUnread ? 'font-bold text-[#0F172A]' : 'font-medium text-[#475569]'}`}>
                            {parseSenderName(msg.from)}
                          </p>
                          <span className="text-[11px] text-[#64748B] shrink-0 tabular-nums">
                            {formatShortDate(msg.date, msg.internalDate)}
                          </span>
                        </div>
                        <p className={`text-sm truncate mt-0.5 ${msg.isUnread ? 'font-bold text-[#142B4A]' : 'font-semibold text-[#1E293B]'}`}>
                          {msg.subject}
                        </p>
                        <p className="text-xs text-[#64748B] line-clamp-2 mt-0.5">{msg.snippet}</p>
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          requestToggleStar(msg);
                        }}
                        aria-label={msg.isStarred ? 'Unstar message' : 'Star message'}
                        className="p-1 text-[#94A3B8] hover:text-amber-500 shrink-0"
                      >
                        <Star className={`w-4 h-4 ${msg.isStarred ? 'fill-amber-400 text-amber-500' : ''}`} />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </section>

          {/* Reading Pane */}
          <section className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] p-5 flex flex-col min-h-[420px]">
            {!selectedMessage ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8">
                <Mail className="w-10 h-10 text-[#CBD5E1] mb-3" />
                <p className="text-sm font-semibold text-[#142B4A]">Select a message to read</p>
                <p className="text-xs text-[#64748B] mt-1">
                  Click any email in your list to inspect its contents, reply, summarize with AI, or manage labels.
                </p>
              </div>
            ) : (
              <>
                <div className="pb-4 border-b border-[#E2E8F0]">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        onClick={() => openReply(selectedMessage)}
                        className="px-3 py-1.5 rounded-lg bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <Reply className="w-3.5 h-3.5" /> Reply
                      </button>
                      <button
                        type="button"
                        onClick={() => requestToggleRead(selectedMessage)}
                        className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC] text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <MailOpen className="w-3.5 h-3.5" />
                        {selectedMessage.isUnread ? 'Mark Read' : 'Mark Unread'}
                      </button>
                      {selectedMessage.labelIds.includes('INBOX') && (
                        <button
                          type="button"
                          onClick={() => requestArchiveMessage(selectedMessage)}
                          className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC] text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Archive className="w-3.5 h-3.5" /> Archive
                        </button>
                      )}
                      {activeFolder === 'TRASH' || selectedMessage.labelIds.includes('TRASH') ? (
                        <>
                          <button
                            type="button"
                            onClick={() => requestRestoreFromTrash(selectedMessage)}
                            className="px-2.5 py-1.5 rounded-lg border border-[#CBD5E1] text-[#0F9D9A] hover:bg-[#F8FAFC] text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <RotateCcw className="w-3.5 h-3.5" /> Restore
                          </button>
                          <button
                            type="button"
                            onClick={() => requestPermanentDelete(selectedMessage)}
                            className="px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete Forever
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => requestTrashMessages([selectedMessage])}
                          className="px-2.5 py-1.5 rounded-lg border border-red-200 text-red-700 hover:bg-red-50 text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" /> Trash
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSummarizeWithAI(selectedMessage)}
                      disabled={aiSummarizing}
                      className="px-3 py-1.5 rounded-lg bg-[#7C3AED]/10 text-[#7C3AED] hover:bg-[#7C3AED]/15 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      {aiSummarizing ? 'Summarizing...' : 'AI Summary'}
                    </button>
                  </div>

                  <h2 className="text-lg font-bold text-[#142B4A] font-heading">{selectedMessage.subject}</h2>
                  <div className="mt-2 space-y-0.5 text-xs text-[#475569]">
                    <p><strong className="text-[#142B4A]">From:</strong> {selectedMessage.from}</p>
                    {selectedMessage.to && <p><strong className="text-[#142B4A]">To:</strong> {selectedMessage.to}</p>}
                    {selectedMessage.cc && <p><strong className="text-[#142B4A]">Cc:</strong> {selectedMessage.cc}</p>}
                    {selectedMessage.date && <p><strong className="text-[#142B4A]">Date:</strong> {selectedMessage.date}</p>}
                  </div>
                </div>

                {aiSummary && (
                  <div className="mt-4 p-4 rounded-xl bg-[#F5F8FC] border border-[#7C3AED]/25 text-xs text-[#1E293B]">
                    <p className="font-bold text-[#7C3AED] mb-1.5 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5" /> GyanSetu AI Email Summary
                    </p>
                    <p className="whitespace-pre-wrap leading-relaxed">{aiSummary}</p>
                  </div>
                )}

                <div className="mt-4 flex-1 overflow-y-auto max-h-[420px] text-sm text-[#1E293B] whitespace-pre-wrap leading-relaxed break-words">
                  {selectedMessage.bodyText || selectedMessage.snippet || '(This email has no text body.)'}
                </div>
              </>
            )}
          </section>
        </div>
      </div>

      {/* Compose / Reply Modal */}
      {composeOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] max-w-2xl w-full shadow-xl overflow-hidden">
            <div className="bg-[#142B4A] text-white px-6 py-4 flex items-center justify-between">
              <h2 className="text-base font-bold font-heading">
                {composeThreadId ? 'Reply via Gmail' : 'Compose New Email'}
              </h2>
              <button
                type="button"
                onClick={() => setComposeOpen(false)}
                aria-label="Close composer"
                className="p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={requestSendEmail} className="p-6 space-y-4">
              {!composeThreadId && (
                <div>
                  <p className="text-xs font-semibold text-[#64748B] mb-2">Quick Academic Templates</p>
                  <div className="flex flex-wrap gap-2">
                    {ACADEMIC_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => {
                          setComposeSubject(tpl.subject);
                          setComposeBody(tpl.body);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#F5F8FC] border border-[#E2E8F0] hover:border-[#2563EB] text-xs font-semibold text-[#142B4A]"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">To *</label>
                  <input
                    type="email"
                    required
                    value={composeTo}
                    onChange={(e) => setComposeTo(e.target.value)}
                    placeholder="recipient@school.edu.in"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#334155] mb-1">Cc (Optional)</label>
                  <input
                    type="text"
                    value={composeCc}
                    onChange={(e) => setComposeCc(e.target.value)}
                    placeholder="coordinator@school.edu.in"
                    className="w-full px-3.5 py-2 rounded-xl border border-[#CBD5E1] text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Subject *</label>
                <input
                  type="text"
                  required
                  value={composeSubject}
                  onChange={(e) => setComposeSubject(e.target.value)}
                  placeholder="Email subject"
                  className="w-full px-3.5 py-2 rounded-xl border border-[#CBD5E1] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Message</label>
                <textarea
                  rows={7}
                  value={composeBody}
                  onChange={(e) => setComposeBody(e.target.value)}
                  placeholder="Write your message..."
                  className="w-full p-3.5 rounded-xl border border-[#CBD5E1] text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E2E8F0]">
                <button
                  type="button"
                  onClick={requestSaveDraft}
                  className="px-4 py-2 rounded-xl border border-[#CBD5E1] text-[#334155] hover:bg-[#F8FAFC] text-sm font-semibold"
                >
                  Save as Draft
                </button>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setComposeOpen(false)}
                    className="px-4 py-2 rounded-xl border border-[#CBD5E1] text-[#475569] text-sm font-semibold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center gap-2"
                  >
                    <Send className="w-4 h-4" />
                    Review & Send
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Mandatory Confirmation Dialog for ALL Mutating / Destructive Gmail Operations */}
      {pendingConfirmation && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] max-w-md w-full p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                  pendingConfirmation.destructive
                    ? 'bg-red-100 text-red-700'
                    : 'bg-[#2563EB]/10 text-[#2563EB]'
                }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#142B4A] font-heading">
                  {pendingConfirmation.title}
                </h3>
                <p className="text-sm text-[#475569] mt-1 leading-relaxed">
                  {pendingConfirmation.description}
                </p>
              </div>
            </div>

            {pendingConfirmation.details && pendingConfirmation.details.length > 0 && (
              <div className="p-3.5 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] space-y-1 text-xs text-[#334155]">
                {pendingConfirmation.details.map((line, i) => (
                  <p key={i} className="break-words">{line}</p>
                ))}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setPendingConfirmation(null)}
                className="px-4 py-2 rounded-xl border border-[#CBD5E1] text-sm font-semibold text-[#334155] hover:bg-[#F8FAFC]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={executeConfirmedAction}
                className={`px-4 py-2 rounded-xl text-sm font-semibold text-white disabled:opacity-60 ${
                  pendingConfirmation.destructive
                    ? 'bg-red-600 hover:bg-red-700'
                    : 'bg-[#2563EB] hover:bg-[#1D4ED8]'
                }`}
              >
                {actionBusy ? 'Processing...' : pendingConfirmation.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
