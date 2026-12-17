import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  FileCheck,
  Megaphone,
  Handshake,
  Settings,
  CheckCircle2,
  XCircle,
  Clock,
  ArrowRight,
  Lock,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { useAuth } from '../contexts/AuthContext.tsx';
import { signInWithGoogle } from '../lib/firebase.ts';
import { GoogleSignInButton } from '../components/GoogleSignInButton.tsx';
import {
  fetchSchoolById,
  updateSchoolProfile,
  fetchAllResourcesForModeration,
  moderateResource,
  fetchAnnouncements,
  createAnnouncement,
  fetchSchoolConnections,
  respondSchoolConnection,
  writeAuditLog,
} from '../lib/firestoreService.ts';
import type { School, LearningResource, Announcement, SchoolConnection } from '../types/index.ts';

type SchoolTab = 'overview' | 'approvals' | 'announcements' | 'connections' | 'profile';

export const SchoolAdminDashboardPage: React.FC = () => {
  const { firebaseUser, profile, authReady, isSuperAdmin } = useAuth();
  const [activeTab, setActiveTab] = useState<SchoolTab>('overview');
  const [school, setSchool] = useState<School | null>(null);
  const [resources, setResources] = useState<LearningResource[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [connections, setConnections] = useState<SchoolConnection[]>([]);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Announcement form
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [savingAnn, setSavingAnn] = useState(false);

  // School profile edit
  const [editAddress, setEditAddress] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editStudents, setEditStudents] = useState('500');

  const schoolId = profile?.schoolId || '';

  const loadSchoolData = async () => {
    if (!firebaseUser || !schoolId) return;
    const [sch, resList, annList, connList] = await Promise.all([
      fetchSchoolById(schoolId).catch(() => null),
      fetchAllResourcesForModeration(schoolId).catch(() => []),
      fetchAnnouncements(schoolId).catch(() => []),
      fetchSchoolConnections(schoolId).catch(() => []),
    ]);
    setSchool(sch);
    if (sch) {
      setEditAddress(sch.address || '');
      setEditPhone(sch.contactPhone || '');
      setEditEmail(sch.officialEmail || '');
      setEditDesc(sch.description || '');
      setEditStudents(String(sch.studentCount ?? 500));
    }
    setResources(resList);
    setAnnouncements(annList.filter((a) => a.schoolId === schoolId));
    setConnections(connList);
  };

  useEffect(() => {
    if (authReady && schoolId) {
      loadSchoolData();
    }
  }, [authReady, firebaseUser?.uid, schoolId]);

  const analyticsData = useMemo(() => {
    const publicApproved = resources.filter((r) => r.visibility === 'public' && r.approvalStatus === 'approved').length;
    const privateApproved = resources.filter((r) => r.visibility === 'school_private' && r.approvalStatus === 'approved').length;
    const pendingCount = resources.filter((r) => r.approvalStatus === 'pending').length;
    return [
      { category: 'Public Shared', count: publicApproved },
      { category: 'School Private', count: privateApproved },
      { category: 'Pending Review', count: pendingCount },
      { category: 'Partnerships', count: connections.filter((c) => c.status === 'accepted').length },
    ];
  }, [resources, connections]);

  const handleModerate = async (res: LearningResource, status: 'approved' | 'rejected') => {
    try {
      await moderateResource(res.id, status);
      await writeAuditLog(
        `school_resource_${status}`,
        'learning_resource',
        res.id,
        `School admin ${status} resource "${res.title}"`,
      );
      setStatusMsg(`Resource "${res.title}" marked as ${status}.`);
      await loadSchoolData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to moderate resource.');
    }
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !schoolId || annTitle.trim().length < 3) return;
    setSavingAnn(true);
    try {
      await createAnnouncement({
        title: annTitle.trim(),
        body: annBody.trim(),
        scope: 'school',
        schoolId,
        authorName: profile.fullName,
      });
      setAnnTitle('');
      setAnnBody('');
      setStatusMsg('School announcement published.');
      await loadSchoolData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to post announcement.');
    } finally {
      setSavingAnn(false);
    }
  };

  const handleRespondConnection = async (connId: string, status: 'accepted' | 'declined') => {
    try {
      await respondSchoolConnection(connId, status);
      setStatusMsg(`Partnership request ${status}.`);
      await loadSchoolData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to update connection request.');
    }
  };

  const handleUpdateSchoolProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!schoolId) return;
    try {
      await updateSchoolProfile(schoolId, {
        address: editAddress.trim(),
        contactPhone: editPhone.trim(),
        officialEmail: editEmail.trim(),
        description: editDesc.trim(),
        studentCount: Number(editStudents) || 500,
      });
      setStatusMsg('School institutional profile updated.');
      await loadSchoolData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to update school profile.');
    }
  };

  if (!authReady) {
    return <div className="min-h-[60vh] flex items-center justify-center bg-[#F5F8FC] text-sm text-[#475569]">Loading School Dashboard...</div>;
  }

  if (!firebaseUser) {
    return (
      <div className="min-h-[70vh] bg-[#F5F8FC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center">
          <Building2 className="w-10 h-10 text-[#2563EB] mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-[#142B4A] font-heading">School Admin Dashboard</h1>
          <p className="text-sm text-[#475569] mt-2">
            Sign in with your School Admin account to manage your institution’s private library, approve shared notes, and collaborate with schools across India.
          </p>
          <div className="mt-6 space-y-3">
            <GoogleSignInButton onClick={() => signInWithGoogle().catch(() => {})} fullWidth />
            <Link to="/login/school" className="w-full py-2.5 px-4 rounded-xl border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#142B4A] font-semibold text-sm inline-flex items-center justify-center gap-2">
              School Email Login <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!profile || (profile.role !== 'school_admin' && !isSuperAdmin)) {
    return (
      <div className="min-h-[70vh] bg-[#F5F8FC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center">
          <Lock className="w-10 h-10 text-[#142B4A] mx-auto mb-3" />
          <h1 className="text-xl font-bold text-[#142B4A] font-heading">School Administrator Access Only</h1>
          <p className="text-sm text-[#475569] mt-2">
            This portal is isolated to registered School Administrators managing their own institution.
          </p>
          <Link to="/register?role=school_admin" className="mt-5 inline-flex px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold">
            Register Your School
          </Link>
        </div>
      </div>
    );
  }

  const pendingApprovals = resources.filter((r) => r.approvalStatus === 'pending');

  return (
    <div className="min-h-screen bg-[#F5F8FC] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto space-y-6">
        <div className="bg-[#142B4A] text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
              Isolated School Administration · {school?.board || profile.board || 'CBSE'}
            </p>
            <h1 className="text-2xl font-bold font-heading mt-1">{school?.name || profile.schoolName || 'My School'}</h1>
            <p className="text-sm text-[#CBD5E1] mt-1">
              {school ? `${school.city}, ${school.state}` : profile.state} · Verification:{' '}
              <span className="font-semibold text-white uppercase">{school?.verificationStatus || profile.verificationStatus}</span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/schools" className="px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold">
              Explore School Network
            </Link>
            <Link to="/activities" className="px-4 py-2.5 rounded-xl bg-white/10 text-white text-sm font-semibold">
              Host Inter-School Event
            </Link>
            <Link to="/mail" className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm font-semibold">
              School Gmail
            </Link>
          </div>
        </div>

        {(school?.verificationStatus === 'pending' || profile.verificationStatus === 'pending') && (
          <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-sm text-amber-900 flex items-center gap-2.5">
            <Clock className="w-4 h-4 text-amber-700 shrink-0" />
            <span>
              Your school registration is pending verification by the GyanSetu Super Admin. Once verified, your school appears in the National Verified Schools Directory.
            </span>
          </div>
        )}

        {statusMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center justify-between">
            <span>{statusMsg}</span>
            <button type="button" onClick={() => setStatusMsg(null)} className="text-xs font-semibold underline">Dismiss</button>
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'overview', label: 'Overview', icon: Building2 },
              { id: 'approvals', label: `Resource Approvals (${pendingApprovals.length})`, icon: FileCheck },
              { id: 'announcements', label: 'Announcements', icon: Megaphone },
              { id: 'connections', label: `Connections (${connections.length})`, icon: Handshake },
              { id: 'profile', label: 'School Profile', icon: Settings },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`px-4 py-2 rounded-xl text-sm font-semibold inline-flex items-center gap-2 ${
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
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                <p className="text-xs font-semibold text-[#64748B]">School Resources</p>
                <p className="text-2xl font-bold text-[#142B4A] mt-1 tabular-nums">{resources.length}</p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                <p className="text-xs font-semibold text-[#64748B]">Pending Approvals</p>
                <p className="text-2xl font-bold text-[#2563EB] mt-1 tabular-nums">{pendingApprovals.length}</p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                <p className="text-xs font-semibold text-[#64748B]">Partner Schools</p>
                <p className="text-2xl font-bold text-[#0F9D9A] mt-1 tabular-nums">
                  {connections.filter((c) => c.status === 'accepted').length}
                </p>
              </div>
              <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
                <p className="text-xs font-semibold text-[#64748B]">Announcements</p>
                <p className="text-2xl font-bold text-[#7C3AED] mt-1 tabular-nums">{announcements.length}</p>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
              <h2 className="text-base font-bold text-[#142B4A] mb-4">School Knowledge & Network Activity</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={analyticsData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="category" tick={{ fontSize: 12, fill: '#475569' }} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                    <Tooltip />
                    <Bar dataKey="count" fill="#0F9D9A" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'approvals' && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
            <h2 className="text-lg font-bold text-[#142B4A] font-heading mb-2">School Resource Approvals</h2>
            <p className="text-sm text-[#475569] mb-4">
              Review study materials uploaded by students and teachers from your school before they appear in PUBLIC or SCHOOL_PRIVATE libraries.
            </p>
            {resources.length === 0 ? (
              <p className="text-sm text-[#64748B]">No resources uploaded from your school yet.</p>
            ) : (
              <div className="space-y-3">
                {resources.map((r) => (
                  <div key={r.id} className="p-4 rounded-xl border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-[#2563EB]">
                        {r.visibility === 'public' ? 'PUBLIC NATIONAL' : 'SCHOOL PRIVATE'} · {r.classLevel} · {r.subject} · Status: {r.approvalStatus}
                      </p>
                      <p className="text-sm font-bold text-[#0F172A] mt-0.5">{r.title}</p>
                      <p className="text-xs text-[#64748B]">Uploaded by {r.contributorName}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleModerate(r, 'approved')}
                        className="px-3.5 py-2 rounded-xl bg-[#0F9D9A] text-white text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                      </button>
                      <button
                        type="button"
                        onClick={() => handleModerate(r, 'rejected')}
                        className="px-3.5 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <XCircle className="w-3.5 h-3.5" /> Reject
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'announcements' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] p-6">
              <h2 className="text-lg font-bold text-[#142B4A] font-heading">Post School Announcement</h2>
              <form onSubmit={handlePostAnnouncement} className="mt-4 space-y-3">
                <input
                  type="text"
                  required
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  placeholder="Notice headline *"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
                />
                <textarea
                  rows={4}
                  required
                  value={annBody}
                  onChange={(e) => setAnnBody(e.target.value)}
                  placeholder="Circular details, exam dates, or parent meeting timings..."
                  className="w-full p-3.5 rounded-xl border border-[#CBD5E1] text-sm"
                />
                <button type="submit" disabled={savingAnn} className="w-full py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold">
                  {savingAnn ? 'Publishing...' : 'Publish to School Members'}
                </button>
              </form>
            </div>
            <div className="lg:col-span-7 bg-white rounded-2xl border border-[#E2E8F0] p-6">
              <h2 className="text-lg font-bold text-[#142B4A] font-heading mb-4">Published Notices ({announcements.length})</h2>
              {announcements.length === 0 ? (
                <p className="text-sm text-[#64748B]">No school notices posted yet.</p>
              ) : (
                <div className="space-y-3">
                  {announcements.map((a) => (
                    <div key={a.id} className="p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                      <p className="text-sm font-bold text-[#0F172A]">{a.title}</p>
                      <p className="text-xs text-[#475569] mt-1">{a.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'connections' && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-[#142B4A] font-heading">Inter-School Partnerships</h2>
              <Link to="/schools" className="text-xs font-semibold text-[#2563EB] hover:underline">
                Find Partner Schools
              </Link>
            </div>
            {connections.length === 0 ? (
              <p className="text-sm text-[#64748B]">No partnership requests yet. Visit the Schools Network directory to connect with verified schools across India.</p>
            ) : (
              <div className="space-y-3">
                {connections.map((c) => (
                  <div key={c.id} className="p-4 rounded-xl border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-[#0F172A]">
                        {c.fromSchoolName} ↔ {c.toSchoolName}
                      </p>
                      <p className="text-xs text-[#475569] mt-1">Purpose: {c.purpose}</p>
                      <p className="text-xs font-semibold text-[#0F9D9A] uppercase mt-1">Status: {c.status}</p>
                    </div>
                    {c.status === 'pending' && c.toSchoolId === schoolId && (
                      <div className="flex gap-2">
                        <button type="button" onClick={() => handleRespondConnection(c.id, 'accepted')} className="px-3.5 py-2 rounded-xl bg-[#0F9D9A] text-white text-xs font-semibold">
                          Accept Partnership
                        </button>
                        <button type="button" onClick={() => handleRespondConnection(c.id, 'declined')} className="px-3.5 py-2 rounded-xl border border-[#CBD5E1] text-xs font-semibold text-[#475569]">
                          Decline
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === 'profile' && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
            <h2 className="text-lg font-bold text-[#142B4A] font-heading mb-4">Institutional Profile</h2>
            <form onSubmit={handleUpdateSchoolProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-3xl">
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Official Email</label>
                <input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Contact Phone</label>
                <input type="text" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Address</label>
                <input type="text" value={editAddress} onChange={(e) => setEditAddress(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#334155] mb-1">Student Enrollment</label>
                <input type="number" value={editStudents} onChange={(e) => setEditStudents(e.target.value)} className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm" />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[#334155] mb-1">Description</label>
                <textarea rows={3} value={editDesc} onChange={(e) => setEditDesc(e.target.value)} className="w-full p-3.5 rounded-xl border border-[#CBD5E1] text-sm" />
              </div>
              <div className="sm:col-span-2">
                <button type="submit" className="px-6 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold">
                  Save School Profile
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
