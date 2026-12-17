import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Building2,
  CheckCircle2,
  FileText,
  Handshake,
  MapPin,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  BOARDS,
  INDIAN_STATES,
  SEED_PROJECTS,
  SEED_PUBLIC_RESOURCES,
  SEED_SCHOOLS,
} from '../data/curriculum.ts';
import {
  fetchPublicApprovedResources,
  fetchVerifiedSchools,
  requestSchoolConnection,
  writeAuditLog,
} from '../lib/firestoreService.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import type { LearningResource, School } from '../types/index.ts';

export const SchoolsNetworkPage: React.FC = () => {
  const { firebaseUser, profile } = useAuth();
  const [schools, setSchools] = useState<School[]>(SEED_SCHOOLS);
  const [publicRes, setPublicRes] = useState<LearningResource[]>(SEED_PUBLIC_RESOURCES);

  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('All');
  const [cityFilter, setCityFilter] = useState('');
  const [boardFilter, setBoardFilter] = useState('All');

  const [selectedSchool, setSelectedSchool] = useState<School | null>(null);
  const [connectTarget, setConnectTarget] = useState<School | null>(null);
  const [connectPurpose, setConnectPurpose] = useState('');
  const [connectStatus, setConnectStatus] = useState('');

  useEffect(() => {
    (async () => {
      const [liveSchools, liveRes] = await Promise.all([
        fetchVerifiedSchools().catch(() => []),
        fetchPublicApprovedResources().catch(() => []),
      ]);
      const sMap = new Map<string, School>();
      [...liveSchools, ...SEED_SCHOOLS].forEach((s) => sMap.set(s.id, s));
      setSchools(Array.from(sMap.values()));

      const rMap = new Map<string, LearningResource>();
      [...liveRes, ...SEED_PUBLIC_RESOURCES].forEach((r) => rMap.set(r.id, r));
      setPublicRes(Array.from(rMap.values()));
    })();
  }, []);

  const filteredSchools = useMemo(() => {
    const q = search.trim().toLowerCase();
    const cityQ = cityFilter.trim().toLowerCase();
    return schools.filter((s) => {
      if (stateFilter !== 'All' && s.state !== stateFilter) return false;
      if (boardFilter !== 'All' && s.board !== boardFilter) return false;
      if (cityQ && !`${s.city} ${s.district || ''}`.toLowerCase().includes(cityQ)) return false;
      if (q && !`${s.name} ${s.city} ${s.state} ${s.board} ${s.description || ''}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [schools, search, stateFilter, cityFilter, boardFilter]);

  const handleRequestConnection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!connectTarget || !firebaseUser) {
      setConnectStatus('Please sign in with a Teacher or School Admin account to request a school partnership.');
      return;
    }
    try {
      const id = await requestSchoolConnection({
        fromSchoolId: profile?.schoolId || `school_${firebaseUser.uid.slice(0, 8)}`,
        fromSchoolName: profile?.schoolName || `${profile?.fullName || 'Partner'} School`,
        toSchoolId: connectTarget.id,
        toSchoolName: connectTarget.name,
        purpose: connectPurpose || 'Joint inter-school STEM exhibition and shared public revision notes',
      });
      await writeAuditLog('SCHOOL_CONNECTION_REQUEST', 'school_connection', id, `Requested connection with ${connectTarget.name}`);
      setConnectStatus(`Moderated partnership request sent to ${connectTarget.name}.`);
      setConnectPurpose('');
      setTimeout(() => {
        setConnectTarget(null);
        setConnectStatus('');
      }, 2000);
    } catch (err) {
      setConnectStatus(err instanceof Error ? err.message : 'Unable to send connection request.');
    }
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <div className="text-xs font-semibold text-[#0F9D9A]">GyanSetu Connect · Nationwide Verified School Discovery</div>
          <h1 className="text-[30px] sm:text-[36px] font-bold text-[#142B4A] mt-1">
            Explore Connected Indian Schools
          </h1>
          <p className="text-sm sm:text-base text-[#64748B] mt-1 max-w-2xl">
            Discover verified schools across India, explore their approved public study resources and exhibitions, and initiate moderated school-to-school partnerships. Student personal contact information is never exposed publicly.
          </p>
        </div>
        <Link
          to="/register?role=school_admin"
          className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold whitespace-nowrap self-start md:self-auto"
        >
          <Building2 className="w-4 h-4" />
          Register Your School
        </Link>
      </div>

      {/* Discovery Filter Bar */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="relative">
          <Search className="w-4 h-4 text-[#64748B] absolute left-3.5 top-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search school name..."
            className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-[#E2E8F0] text-sm"
          />
        </div>
        <select
          value={stateFilter}
          onChange={(e) => setStateFilter(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-[#E2E8F0] text-sm bg-white"
        >
          <option value="All">All States</option>
          {INDIAN_STATES.map((st) => <option key={st} value={st}>{st}</option>)}
        </select>
        <input
          type="text"
          value={cityFilter}
          onChange={(e) => setCityFilter(e.target.value)}
          placeholder="Filter by city or district..."
          className="px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm"
        />
        <select
          value={boardFilter}
          onChange={(e) => setBoardFilter(e.target.value)}
          className="px-3 py-2.5 rounded-xl border border-[#E2E8F0] text-sm bg-white"
        >
          <option value="All">All Boards</option>
          {BOARDS.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
      </div>

      {/* School Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {filteredSchools.map((sch) => {
          const schoolResources = publicRes.filter((r) => r.schoolId === sch.id || r.schoolName === sch.name);
          return (
            <div
              key={sch.id}
              className="bg-white rounded-2xl border border-[#E2E8F0] p-6 flex flex-col justify-between hover:border-[#2563EB]/40 transition-all"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="w-11 h-11 rounded-xl bg-[#142B4A] text-white font-bold text-sm flex items-center justify-center shrink-0">
                    {sch.name.slice(0, 2).toUpperCase()}
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#16A34A]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Verified Campus
                  </span>
                </div>

                <h2 className="text-lg font-bold text-[#142B4A] mt-4">{sch.name}</h2>
                <div className="text-xs text-[#64748B] mt-1 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 shrink-0 text-[#0F9D9A]" />
                  <span>{sch.city}, {sch.state} · {sch.board}</span>
                </div>

                <p className="text-sm text-[#64748B] mt-3 leading-relaxed line-clamp-3">
                  {sch.description || 'Verified school contributing public notes and inter-school academic events.'}
                </p>

                <div className="mt-4 pt-3 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B] tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5 text-[#2563EB]" />
                    {schoolResources.length} public resources
                  </span>
                  {sch.studentCount ? (
                    <span className="inline-flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-[#0F9D9A]" />
                      {sch.studentCount.toLocaleString()} students
                    </span>
                  ) : null}
                </div>
              </div>

              <div className="mt-5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedSchool(sch)}
                  className="flex-1 py-2.5 rounded-xl bg-[#F5F8FC] hover:bg-slate-200/70 text-[#142B4A] text-xs font-semibold"
                >
                  View School Profile
                </button>
                <button
                  type="button"
                  onClick={() => setConnectTarget(sch)}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold"
                >
                  <Handshake className="w-3.5 h-3.5" />
                  Connect
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* School Profile Modal */}
      {selectedSchool && (
        <div className="fixed inset-0 z-50 bg-[#142B4A]/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] max-w-2xl w-full max-h-[85vh] overflow-y-auto p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="text-xs font-semibold text-[#16A34A] flex items-center gap-1">
                  <ShieldCheck className="w-3.5 h-3.5" /> Verified School Profile · {selectedSchool.board}
                </div>
                <h3 className="text-2xl font-bold text-[#142B4A] mt-1">{selectedSchool.name}</h3>
                <div className="text-xs text-[#64748B] mt-1">
                  {selectedSchool.address ? `${selectedSchool.address}, ` : ''}{selectedSchool.city}, {selectedSchool.state}
                </div>
              </div>
              <button type="button" onClick={() => setSelectedSchool(null)} className="p-2 rounded-lg hover:bg-[#F5F8FC]">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-[#172033] leading-relaxed">{selectedSchool.description}</p>

            <div>
              <h4 className="text-sm font-bold text-[#142B4A] mb-2">Public Resources Shared Nationwide</h4>
              <div className="space-y-2">
                {publicRes.filter((r) => r.schoolId === selectedSchool.id || r.schoolName === selectedSchool.name).map((r) => (
                  <div key={r.id} className="p-3.5 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] flex items-center justify-between">
                    <div>
                      <div className="text-sm font-semibold text-[#142B4A]">{r.title}</div>
                      <div className="text-xs text-[#64748B]">{r.classLevel} · {r.subject} · {r.language}</div>
                    </div>
                    <Link to="/notes" className="text-xs font-semibold text-[#2563EB] hover:underline">
                      Open Note
                    </Link>
                  </div>
                ))}
                {publicRes.filter((r) => r.schoolId === selectedSchool.id || r.schoolName === selectedSchool.name).length === 0 && (
                  <p className="text-xs text-[#64748B]">No public study materials published by this campus yet.</p>
                )}
              </div>
            </div>

            <div>
              <h4 className="text-sm font-bold text-[#142B4A] mb-2">Hosted Inter-School Activities</h4>
              <div className="space-y-2">
                {SEED_PROJECTS.filter((p) => p.hostSchoolId === selectedSchool.id).map((p) => (
                  <div key={p.id} className="p-3.5 rounded-xl border border-[#E2E8F0]">
                    <div className="text-sm font-semibold text-[#142B4A]">{p.title}</div>
                    <div className="text-xs text-[#64748B] mt-0.5">{p.category} · Event Date: {p.eventDate}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[#F5F8FC] text-xs text-[#64748B]">
              Child Safety Policy: Student directories and personal contact details are never exposed publicly. All inter-school collaboration is moderated through verified school administrators.
            </div>
          </div>
        </div>
      )}

      {/* Connection Request Modal */}
      {connectTarget && (
        <div className="fixed inset-0 z-50 bg-[#142B4A]/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleRequestConnection}
            className="bg-white rounded-2xl border border-[#E2E8F0] max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#142B4A]">Request Moderated School Partnership</h3>
              <button type="button" onClick={() => setConnectTarget(null)}><X className="w-4 h-4" /></button>
            </div>
            <p className="text-xs text-[#64748B]">
              Connecting with: <strong className="text-[#142B4A]">{connectTarget.name}</strong> ({connectTarget.city}, {connectTarget.state})
            </p>
            <textarea
              rows={4}
              required
              value={connectPurpose}
              onChange={(e) => setConnectPurpose(e.target.value)}
              placeholder="Describe the proposed inter-school collaboration (e.g., joint Science Exhibition, Class 10 Quiz Exchange, teacher curriculum workshop)..."
              className="w-full p-3 rounded-xl border border-[#E2E8F0] text-sm"
            />
            {connectStatus && (
              <div className="text-xs font-medium text-[#0F9D9A]">{connectStatus}</div>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setConnectTarget(null)} className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold">
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold">
                Send Partnership Request
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
