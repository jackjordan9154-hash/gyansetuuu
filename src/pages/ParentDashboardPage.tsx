import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  ShieldCheck,
  CalendarDays,
  Bell,
  Plus,
  Trash2,
  CheckCircle2,
  Clock,
  ArrowRight,
  BookOpen,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext.tsx';
import { signInWithGoogle } from '../lib/firebase.ts';
import { GoogleSignInButton } from '../components/GoogleSignInButton.tsx';
import {
  fetchMyParentLinks,
  createParentLinkRequest,
  deleteParentLink,
  fetchAnnouncements,
} from '../lib/firestoreService.ts';
import type { ParentStudentLink, Announcement } from '../types/index.ts';

export const ParentDashboardPage: React.FC = () => {
  const { firebaseUser, profile, authReady } = useAuth();
  const [links, setLinks] = useState<ParentStudentLink[]>([]);
  const [announcements, setAnnouncements] = useState<Announcement[]>([]);
  const [studentName, setStudentName] = useState('');
  const [studentEmail, setStudentEmail] = useState('');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadParentData = async () => {
    if (!firebaseUser) return;
    const [linkList, annList] = await Promise.all([
      fetchMyParentLinks().catch(() => []),
      fetchAnnouncements().catch(() => []),
    ]);
    setLinks(linkList);
    setAnnouncements(annList);
  };

  useEffect(() => {
    if (authReady) loadParentData();
  }, [authReady, firebaseUser?.uid]);

  const handleRequestLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (studentName.trim().length < 2 || !studentEmail.includes('@')) return;
    setSaving(true);
    setStatusMsg(null);
    try {
      await createParentLinkRequest({
        studentName: studentName.trim(),
        studentEmail: studentEmail.trim(),
      });
      setStudentName('');
      setStudentEmail('');
      setStatusMsg('Authorized parent-student link request submitted. Child academic metrics unlock once verified.');
      await loadParentData();
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : 'Unable to submit link request.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveLink = async (id: string) => {
    try {
      await deleteParentLink(id);
      setLinks((prev) => prev.filter((l) => l.id !== id));
    } catch {
      loadParentData();
    }
  };

  if (!authReady) {
    return <div className="min-h-[60vh] flex items-center justify-center bg-[#F5F8FC] text-sm text-[#475569]">Loading Parent Portal...</div>;
  }

  if (!firebaseUser) {
    return (
      <div className="min-h-[70vh] bg-[#F5F8FC] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white rounded-2xl border border-[#E2E8F0] p-8 text-center">
          <Users className="w-10 h-10 text-[#2563EB] mx-auto mb-3" />
          <h1 className="text-2xl font-bold text-[#142B4A] font-heading">Parent & Guardian Dashboard</h1>
          <p className="text-sm text-[#475569] mt-2">
            Sign in to link your child’s account securely, view verified learning milestones, and stay informed on board exam dates and school announcements.
          </p>
          <div className="mt-6 space-y-3">
            <GoogleSignInButton onClick={() => signInWithGoogle().catch(() => {})} fullWidth />
            <Link to="/login/parent" className="w-full py-2.5 px-4 rounded-xl border border-[#CBD5E1] hover:bg-[#F8FAFC] text-[#142B4A] font-semibold text-sm inline-flex items-center justify-center gap-2">
              Parent Email Login <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const verifiedLinks = links.filter((l) => l.status === 'verified');

  return (
    <div className="min-h-screen bg-[#F5F8FC] py-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="bg-[#142B4A] text-white rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#93C5FD]">
              Parent & Guardian Workspace · Privacy-First
            </p>
            <h1 className="text-2xl font-bold font-heading mt-1">
              Welcome, {profile?.fullName || firebaseUser.displayName || 'Parent'}
            </h1>
            <p className="text-sm text-[#CBD5E1] mt-1">
              Authorized child links require verification before detailed progress is displayed—protecting student privacy under DPDP Act 2023 principles.
            </p>
          </div>
          <Link to="/official-resources" className="px-4 py-2.5 rounded-xl bg-[#2563EB] text-white text-sm font-semibold self-start">
            Official Board Portals
          </Link>
        </div>

        {statusMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm text-emerald-900 flex items-center justify-between">
            <span>{statusMsg}</span>
            <button type="button" onClick={() => setStatusMsg(null)} className="text-xs font-semibold underline">Dismiss</button>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Request Authorized Link */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-[#E2E8F0] p-6">
            <h2 className="text-base font-bold text-[#142B4A] flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-[#0F9D9A]" /> Link Your Child’s Account
            </h2>
            <p className="text-xs text-[#475569] mt-1">
              Submit your child’s name and registered GyanSetu email. Links remain pending until verified by the student or platform governance.
            </p>
            <form onSubmit={handleRequestLink} className="mt-4 space-y-3">
              <input
                type="text"
                required
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Child’s full name *"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
              />
              <input
                type="email"
                required
                value={studentEmail}
                onChange={(e) => setStudentEmail(e.target.value)}
                placeholder="Child’s registered email *"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#CBD5E1] text-sm"
              />
              <button
                type="submit"
                disabled={saving}
                className="w-full py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <Plus className="w-4 h-4" />
                {saving ? 'Submitting...' : 'Request Authorized Link'}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[#E2E8F0]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-[#64748B] mb-3">
                Linked Students ({links.length})
              </h3>
              {links.length === 0 ? (
                <p className="text-xs text-[#64748B]">No child accounts linked yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {links.map((l) => (
                    <div key={l.id} className="p-3 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] flex items-center justify-between gap-2">
                      <div>
                        <p className="text-sm font-bold text-[#0F172A]">{l.studentName}</p>
                        <p className="text-xs text-[#64748B]">{l.studentEmail}</p>
                        <p className={`text-xs font-semibold mt-1 inline-flex items-center gap-1 ${l.status === 'verified' ? 'text-[#0F9D9A]' : 'text-amber-700'}`}>
                          {l.status === 'verified' ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                          {l.status === 'verified' ? 'Verified Link' : 'Pending Verification'}
                        </p>
                      </div>
                      <button type="button" onClick={() => handleRemoveLink(l.id)} aria-label="Remove link" className="p-1.5 text-[#64748B] hover:text-red-600">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Verified Child Overview & Academic Calendar */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
              <h2 className="text-base font-bold text-[#142B4A] flex items-center gap-2 mb-3">
                <BookOpen className="w-5 h-5 text-[#2563EB]" /> Child Learning Overview
              </h2>
              {verifiedLinks.length === 0 ? (
                <div className="p-5 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] text-sm text-[#475569]">
                  Once your parent-student link is verified, your child’s subject mastery summary, study consistency, and revision focus areas will appear here privately.
                </div>
              ) : (
                <div className="space-y-3">
                  {verifiedLinks.map((vl) => (
                    <div key={vl.id} className="p-4 rounded-xl bg-[#F5F8FC] border border-[#0F9D9A]/30">
                      <p className="text-xs font-semibold text-[#0F9D9A]">Authorized & Verified</p>
                      <p className="text-base font-bold text-[#0F172A] mt-0.5">{vl.studentName}</p>
                      <p className="text-xs text-[#475569] mt-1">
                        Encourage steady daily revision using GyanSetu Study Planner and official NCERT/CBSE chapter quizzes. No public peer rankings are ever displayed.
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
              <h2 className="text-base font-bold text-[#142B4A] flex items-center gap-2 mb-3">
                <CalendarDays className="w-5 h-5 text-[#7C3AED]" /> Academic Session Milestones (2026–27)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                  <p className="font-bold text-[#142B4A]">Term 1 Periodic Assessments</p>
                  <p className="text-[#475569] mt-1">July – September · Focus on NCERT conceptual fundamentals and daily revision.</p>
                </div>
                <div className="p-3.5 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                  <p className="font-bold text-[#142B4A]">Pre-Board & Practical Prep</p>
                  <p className="text-[#475569] mt-1">December – January · Interactive Virtual Labs and timed sample paper practice.</p>
                </div>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
              <h2 className="text-base font-bold text-[#142B4A] flex items-center gap-2 mb-3">
                <Bell className="w-5 h-5 text-[#2563EB]" /> Network Announcements
              </h2>
              {announcements.length === 0 ? (
                <p className="text-sm text-[#64748B]">No new announcements right now.</p>
              ) : (
                <div className="space-y-3">
                  {announcements.slice(0, 4).map((a) => (
                    <div key={a.id} className="p-3.5 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                      <p className="text-sm font-bold text-[#0F172A]">{a.title}</p>
                      <p className="text-xs text-[#475569] mt-1">{a.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
