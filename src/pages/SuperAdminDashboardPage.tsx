import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Building2,
  Users,
  FileCheck,
  Flag,
  Megaphone,
  ScrollText,
  CheckCircle2,
  XCircle,
  Lock,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { signInWithGoogle } from '../lib/firebase.ts';
import { GoogleSignInButton } from '../components/GoogleSignInButton.tsx';
import {
  fetchAllSchoolsAdmin,
  updateSchoolVerification,
  fetchAdminUsers,
  updateUserVerificationAdmin,
  fetchAllResourcesForModeration,
  moderateResource,
  fetchAdminReports,
  resolveReportAdmin,
  fetchAnnouncements,
  createAnnouncement,
  fetchAuditLogsAdmin,
  writeAuditLog,
  fetchAllParentLinksAdmin,
  verifyParentLinkAdmin,
} from '../lib/firestoreService.ts';
import { VERIFIED_CHAPTERS } from '../data/curriculum.ts';
import type {
  School,
  UserProfile,
  LearningResource,
  ResourceReport,
  Announcement,
  AuditLog,
  ParentStudentLink,
} from '../types/index.ts';

type AdminTab =
  | 'overview'
  | 'schools'
  | 'users'
  | 'resources'
  | 'reports'
  | 'announcements'
  | 'audit';

export const SuperAdminDashboardPage: React.FC = () => {
  const { firebaseUser, profile, authReady, isSuperAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState<AdminTab>('overview');
  const [schools, setSchools] = useState<School[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [resources, setResources] = useState<LearningResource[]>([]);
  const [reports, setReports] = useState<ResourceReport[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [parentLinks, setParentLinks] = useState<ParentStudentLink[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [savingAnn, setSavingAnn] = useState(false);

  const loadAllAdminData = async () => {
    if (!firebaseUser || !isSuperAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const [sch, usr, res, rep, ann, aud, plinks] = await Promise.all([
        fetchAllSchoolsAdmin().catch(() => []),
        fetchAdminUsers().catch(() => []),
        fetchAllResourcesForModeration().catch(() => []),
        fetchAdminReports().catch(() => []),
        fetchAnnouncements().catch(() => []),
        fetchAuditLogsAdmin().catch(() => []),
        fetchAllParentLinksAdmin().catch(() => []),
      ]);
      setSchools(sch);
      setUsers(usr);
      setResources(res);
      setReports(rep);
      setAnnouncements(ann);
      setAuditLogs(aud);
      setParentLinks(plinks);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authReady) loadAllAdminData();
  }, [authReady, firebaseUser?.uid, isSuperAdmin]);

  const handleSchoolStatus = async (s: School, status: 'verified' | 'rejected') => {
    try {
      await updateSchoolVerification(s.id, status);
      await writeAuditLog(`school_${status}`, 'school', s.id, `Super Admin marked school "${s.name}" as ${status}`);
      setStatusMsg(`School "${s.name}" marked as ${status}.`);
      await loadAllAdminData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to update school status.');
    }
  };

  const handleUserVerification = async (u: UserProfile, status: 'verified' | 'rejected') => {
    try {
      await updateUserVerificationAdmin(u.uid, status);
      await writeAuditLog(`user_${status}`, 'user', u.uid, `Super Admin marked user "${u.fullName}" (${u.role}) as ${status}`);
      setStatusMsg(`User "${u.fullName}" updated to ${status}.`);
      await loadAllAdminData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to update user status.');
    }
  };

  const handleResourceModeration = async (r: LearningResource, status: 'approved' | 'rejected') => {
    try {
      await moderateResource(r.id, status);
      await writeAuditLog(`resource_${status}`, 'learning_resource', r.id, `Super Admin ${status} resource "${r.title}"`);
      setStatusMsg(`Resource "${r.title}" marked as ${status}.`);
      await loadAllAdminData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to moderate resource.');
    }
  };

  const handleResolveReport = async (rep: ResourceReport) => {
    try {
      await resolveReportAdmin(rep.id);
      await writeAuditLog('report_resolved', 'resource_report', rep.id, `Resolved report on "${rep.resourceTitle}"`);
      setStatusMsg(`Report on "${rep.resourceTitle}" resolved.`);
      await loadAllAdminData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to resolve report.');
    }
  };

  const handleVerifyParentLink = async (link: ParentStudentLink, status: 'verified' | 'pending') => {
    try {
      await verifyParentLinkAdmin(link.id, status);
      await writeAuditLog('parent_link_updated', 'parent_student_link', link.id, `Set link for ${link.studentName} to ${status}`);
      setStatusMsg(`Parent link for ${link.studentName} marked as ${status}.`);
      await loadAllAdminData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to update parent link.');
    }
  };

  const handlePlatformAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (annTitle.trim().length < 3 || annBody.trim().length < 5) return;
    setSavingAnn(true);
    try {
      const id = await createAnnouncement({
        title: annTitle.trim(),
        body: annBody.trim(),
        scope: 'platform',
        authorName: profile?.fullName || 'GyanSetu Super Admin',
      });
      await writeAuditLog('platform_announcement', 'announcement', id, `Published platform announcement "${annTitle.trim()}"`);
      setAnnTitle('');
      setAnnBody('');
      setStatusMsg('Platform-wide announcement published.');
      await loadAllAdminData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to publish announcement.');
    } finally {
      setSavingAnn(false);
    }
  };

  if (!authReady) {
    return <div className="min-h-[60vh] flex items-center justify-center bg-[#F5F8FC] text-sm text-[#475569]">Verifying Super Admin Credentials...</div>;
  }

  if (!firebaseUser || !isSuperAdmin) {
    return (
      <div className="min-h-[70vh] bg-[#F5F8FC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center">
          <Lock className="w-10 h-10 text-red-600 mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-[#142B4A] font-heading">Restricted Governance Console</h1>
          <p className="text-sm text-[#475569] mt-2">
            Super Admin access is restricted to verified GyanSetu platform administrators only. Unauthorized accounts cannot access moderation, verification, or audit controls.
          </p>
          <div className="mt-6 space-y-3">
            {!firebaseUser && (
              <GoogleSignInButton onClick={() => signInWithGoogle().catch(() => {})} fullWidth />
            )}
            <Link
              to="/login/admin"
              className="w-full py-2.5 px-4 rounded-xl bg-[#142B4A] text-white font-semibold text-sm inline-flex items-center justify-center gap-2"
            >
              Go to Super Admin Login <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const pendingSchools = schools.filter((s) => s.verificationStatus === 'pending');
  const pendingResources = resources.filter((r) => r.approvalStatus === 'pending');
  const openReports = reports.filter((r) => r.status === 'open');

  return (
    <div className="min-h-screen bg-[#F5F8FC] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-[#142B4A] text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
              GyanSetu National Governance · Verified Super Admin
            </p>
            <h1 className="text-2xl font-bold font-heading mt-1">Super Admin Console</h1>
            <p className="text-sm text-[#CBD5E1] mt-1">
              Signed in as {firebaseUser.email} · Full platform moderation, school verification, and immutable audit controls.
            </p>
          </div>
          <button
            type="button"
            onClick={() => loadAllAdminData()}
            className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold inline-flex items-center gap-2 self-start"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh Data
          </button>
        </div>

        {statusMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center justify-between">
            <span>{statusMsg}</span>
            <button type="button" onClick={() => setStatusMsg(null)} className="text-xs font-semibold underline">Dismiss</button>
          </div>
        )}

        {/* Admin Tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'overview', label: 'Overview', icon: ShieldCheck },
              { id: 'schools', label: `Schools (${pendingSchools.length} pending)`, icon: Building2 },
              { id: 'users', label: `Users & Links (${users.length})`, icon: Users },
              { id: 'resources', label: `Notes Queue (${pendingResources.length})`, icon: FileCheck },
              { id: 'reports', label: `Reports (${openReports.length})`, icon: Flag },
              { id: 'announcements', label: 'Announcements', icon: Megaphone },
              { id: 'audit', label: `Audit Logs (${auditLogs.length})`, icon: ScrollText },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold inline-flex items-center gap-2 ${
                  activeTab === t.id ? 'bg-[#142B4A] text-white' : 'bg-white text-[#334155] border border-[#E2E8F0]'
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
            <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                <p className="text-xs font-semibold text-[#64748B]">Registered Schools</p>
                <p className="text-2xl font-bold text-[#142B4A] mt-1 tabular-nums">{schools.length}</p>
                <p className="text-xs text-amber-700 mt-1">{pendingSchools.length} pending review</p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                <p className="text-xs font-semibold text-[#64748B]">Active Users</p>
                <p className="text-2xl font-bold text-[#2563EB] mt-1 tabular-nums">{users.length}</p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                <p className="text-xs font-semibold text-[#64748B]">Study Resources</p>
                <p className="text-2xl font-bold text-[#0F9D9A] mt-1 tabular-nums">{resources.length}</p>
                <p className="text-xs text-amber-700 mt-1">{pendingResources.length} pending review</p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                <p className="text-xs font-semibold text-[#64748B]">Open Reports</p>
                <p className="text-2xl font-bold text-red-600 mt-1 tabular-nums">{openReports.length}</p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                <p className="text-xs font-semibold text-[#64748B]">Verified Chapters</p>
                <p className="text-2xl font-bold text-[#7C3AED] mt-1 tabular-nums">{VERIFIED_CHAPTERS.length}</p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
              <h2 className="text-base font-bold text-[#142B4A] mb-3">Syllabus Verification Status</h2>
              <p className="text-sm text-[#475569]">
                All NCERT, CBSE (2026–27), ICSE, and ISC curriculum chapters are mapped to official board URLs (`ncert.nic.in`, `cbseacademic.nic.in`, `cisce.org`, `diksha.gov.in`, `epathshala.nic.in`) with visible verification dates and non-affiliation disclaimers.
              </p>
            </div>
          </div>
        )}

        {activeTab === 'schools' && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
            <h2 className="text-lg font-bold text-[#142B4A] font-heading mb-4">School Verification Queue ({schools.length})</h2>
            {schools.length === 0 ? (
              <p className="text-sm text-[#64748B]">No live school registrations submitted yet.</p>
            ) : (
              <div className="space-y-3">
                {schools.map((s) => (
                  <div key={s.id} className="p-4 rounded-xl border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#2563EB] uppercase">
                        {s.board} · {s.city}, {s.state} · Status: {s.verificationStatus}
                      </p>
                      <p className="text-sm font-bold text-[#0F172A] mt-0.5">{s.name}</p>
                      <p className="text-xs text-[#64748B]">Admin: {s.adminName || s.adminUid} · {s.officialEmail}</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => handleSchoolStatus(s, 'verified')} className="px-3.5 py-2 rounded-xl bg-[#0F9D9A] text-white text-xs font-semibold inline-flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Verify
                      </button>
                      <button type="button" onClick={() => handleSchoolStatus(s, 'rejected')} className="px-3.5 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-semibold inline-flex items-center gap-1">
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'users' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
              <h2 className="text-lg font-bold text-[#142B4A] font-heading mb-4">Registered Users & Teacher Verification ({users.length})</h2>
              <div className="space-y-3">
                {users.map((u) => (
                  <div key={u.uid} className="p-4 rounded-xl border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase text-[#2563EB]">
                        {u.role.replace('_', ' ')} · Status: {u.verificationStatus}
                      </p>
                      <p className="text-sm font-bold text-[#0F172A] mt-0.5">{u.fullName}</p>
                      <p className="text-xs text-[#64748B]">{u.email} · {u.schoolName || 'Independent'}</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => handleUserVerification(u, 'verified')} className="px-3 py-1.5 rounded-lg bg-[#0F9D9A] text-white text-xs font-semibold">
                        Verify
                      </button>
                      <button type="button" onClick={() => handleUserVerification(u, 'rejected')} className="px-3 py-1.5 rounded-lg border border-red-200 text-red-700 text-xs font-semibold">
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
              <h2 className="text-lg font-bold text-[#142B4A] font-heading mb-4">Parent-Student Link Verifications ({parentLinks.length})</h2>
              {parentLinks.length === 0 ? (
                <p className="text-sm text-[#64748B]">No parent link requests submitted yet.</p>
              ) : (
                <div className="space-y-3">
                  {parentLinks.map((pl) => (
                    <div key={pl.id} className="p-4 rounded-xl border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold text-[#0F172A]">
                          Parent: {pl.parentEmail} → Child: {pl.studentName} ({pl.studentEmail})
                        </p>
                        <p className="text-xs text-[#64748B] uppercase">Status: {pl.status}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleVerifyParentLink(pl, pl.status === 'verified' ? 'pending' : 'verified')}
                        className="px-3.5 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold"
                      >
                        {pl.status === 'verified' ? 'Revert to Pending' : 'Verify Link'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'resources' && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
            <h2 className="text-lg font-bold text-[#142B4A] font-heading mb-4">National Resource Moderation ({resources.length})</h2>
            {resources.length === 0 ? (
              <p className="text-sm text-[#64748B]">No user-uploaded resources in Firestore yet.</p>
            ) : (
              <div className="space-y-3">
                {resources.map((r) => (
                  <div key={r.id} className="p-4 rounded-xl border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase text-[#2563EB]">
                        {r.visibility} · {r.board} · {r.classLevel} · {r.subject} · {r.approvalStatus}
                      </p>
                      <p className="text-sm font-bold text-[#0F172A] mt-0.5">{r.title}</p>
                      <p className="text-xs text-[#64748B]">By {r.contributorName} ({r.schoolName})</p>
                    </div>
                    <div className="flex gap-2">
                      <button type="button" onClick={() => handleResourceModeration(r, 'approved')} className="px-3.5 py-2 rounded-xl bg-[#0F9D9A] text-white text-xs font-semibold">
                        Approve
                      </button>
                      <button type="button" onClick={() => handleResourceModeration(r, 'rejected')} className="px-3.5 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-semibold">
                        Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'reports' && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
            <h2 className="text-lg font-bold text-[#142B4A] font-heading mb-4">Moderation & Copyright Reports ({reports.length})</h2>
            {reports.length === 0 ? (
              <p className="text-sm text-[#64748B]">No moderation reports submitted.</p>
            ) : (
              <div className="space-y-3">
                {reports.map((rep) => (
                  <div key={rep.id} className="p-4 rounded-xl border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold uppercase text-red-700">
                        {rep.reason} · Status: {rep.status}
                      </p>
                      <p className="text-sm font-bold text-[#0F172A] mt-0.5">{rep.resourceTitle}</p>
                      {rep.details && <p className="text-xs text-[#475569] mt-1">{rep.details}</p>}
                    </div>
                    {rep.status === 'open' && (
                      <button type="button" onClick={() => handleResolveReport(rep)} className="px-3.5 py-2 rounded-xl bg-[#142B4A] text-white text-xs font-semibold">
                        Mark Resolved
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'announcements' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] p-6">
              <h2 className="text-lg font-bold text-[#142B4A] font-heading">Publish National Announcement</h2>
              <form onSubmit={handlePlatformAnnouncement} className="mt-4 space-y-3">
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Headline *"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                />
                <textarea
                  rows={4}
                  required
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="Platform update, CBSE/NCERT syllabus alert, or inter-school event..."
                  className="w-full p-3.5 rounded-xl border border-[#CBD5E1] text-sm"
                />
                <button type="submit" disabled={savingAnn} className="w-full py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold">
                  {savingAnn ? 'Publishing...' : 'Publish Platform Announcement'}
                </button>
              </form>
            </div>
            <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] p-6">
              <h2 className="text-lg font-bold text-[#142B4A] font-heading mb-4">Active Announcements ({announcements.length})</h2>
              <div className="space-y-3">
                {announcements.map((a) => (
                  <div key={a.id} className="p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                    <p className="text-xs font-semibold uppercase text-[#2563EB]">{a.scope} · {a.authorName}</p>
                    <p className="text-sm font-bold text-[#0F172A] mt-0.5">{a.title}</p>
                    <p className="text-xs text-[#475569] mt-1">{a.body}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {activeTab === 'audit' && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
            <h2 className="text-lg font-bold text-[#142B4A] font-heading mb-4">Immutable Governance Audit Trail ({auditLogs.length})</h2>
            {auditLogs.length === 0 ? (
              <p className="text-sm text-[#64748B]">Governance actions such as school approvals and content moderation are logged here automatically.</p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {auditLogs.map((log) => (
                  <div key={log.id} className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1">
                    <div>
                      <p className="text-sm font-semibold text-[#0F172A]">{log.summary}</p>
                      <p className="text-xs text-[#64748B]">
                        Action: {log.action} · Target: {log.targetType}/{log.targetId}
                      </p>
                    </div>
                    <p className="text-xs font-mono text-[#475569]">{log.actorEmail || log.actorUid}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
