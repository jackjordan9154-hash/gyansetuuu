import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BookOpen, Building2, FileText, Search, Trophy, X } from 'lucide-react';
import {
  SEED_PROJECTS,
  SEED_PUBLIC_RESOURCES,
  SEED_QUIZZES,
  SEED_SCHOOLS,
  VERIFIED_CHAPTERS,
} from '../data/curriculum.ts';
import {
  fetchPublicApprovedResources,
  fetchSchoolPrivateResources,
  fetchVerifiedSchools,
} from '../lib/firestoreService.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import type { LearningResource, School } from '../types/index.ts';

interface Props {
  open: boolean;
  onClose: () => void;
}

export const GlobalSearchModal: React.FC<Props> = ({ open, onClose }) => {
  const [queryText, setQueryText] = useState('');
  const [liveResources, setLiveResources] = useState<LearningResource[]>([]);
  const [liveSchools, setLiveSchools] = useState<School[]>([]);
  const { profile } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (!open) return;
    let active = true;
    (async () => {
      try {
        const [pubRes, schools] = await Promise.all([
          fetchPublicApprovedResources().catch(() => []),
          fetchVerifiedSchools().catch(() => []),
        ]);
        let privRes: LearningResource[] = [];
        if (profile?.schoolId) {
          privRes = await fetchSchoolPrivateResources(profile.schoolId).catch(() => []);
        }
        if (active) {
          setLiveResources([...pubRes, ...privRes]);
          setLiveSchools(schools);
        }
      } catch {
        // gracefully rely on seed items if offline
      }
    })();
    return () => {
      active = false;
    };
  }, [open, profile?.schoolId]);

  const allResources = useMemo(() => {
    const map = new Map<string, LearningResource>();
    [...SEED_PUBLIC_RESOURCES, ...liveResources].forEach((r) => map.set(r.id, r));
    return Array.from(map.values());
  }, [liveResources]);

  const allSchools = useMemo(() => {
    const map = new Map<string, School>();
    [...SEED_SCHOOLS, ...liveSchools].forEach((s) => map.set(s.id, s));
    return Array.from(map.values());
  }, [liveSchools]);

  const q = queryText.trim().toLowerCase();

  const matches = useMemo(() => {
    if (!q) return { chapters: VERIFIED_CHAPTERS.slice(0, 3), resources: allResources.slice(0, 3), schools: allSchools.slice(0, 3), quizzes: SEED_QUIZZES.slice(0, 2), projects: SEED_PROJECTS.slice(0, 2) };
    return {
      chapters: VERIFIED_CHAPTERS.filter(
        (c) =>
          c.title.toLowerCase().includes(q) ||
          c.subject.toLowerCase().includes(q) ||
          c.board.toLowerCase().includes(q) ||
          c.classLevel.toLowerCase().includes(q),
      ),
      resources: allResources.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.subject.toLowerCase().includes(q) ||
          r.chapter.toLowerCase().includes(q) ||
          r.schoolName.toLowerCase().includes(q) ||
          r.language.toLowerCase().includes(q),
      ),
      schools: allSchools.filter(
        (s) =>
          s.name.toLowerCase().includes(q) ||
          s.city.toLowerCase().includes(q) ||
          s.state.toLowerCase().includes(q) ||
          s.board.toLowerCase().includes(q),
      ),
      quizzes: SEED_QUIZZES.filter(
        (qz) => qz.title.toLowerCase().includes(q) || qz.subject.toLowerCase().includes(q),
      ),
      projects: SEED_PROJECTS.filter(
        (p) => p.title.toLowerCase().includes(q) || p.category.toLowerCase().includes(q),
      ),
    };
  }, [q, allResources, allSchools]);

  if (!open) return null;

  const go = (to: string) => {
    onClose();
    navigate(to);
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#142B4A]/50 backdrop-blur-xs flex items-start justify-center pt-16 px-4">
      <div className="w-full max-w-2xl bg-white rounded-2xl border border-[#E2E8F0] shadow-2xl overflow-hidden">
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-[#E2E8F0]">
          <Search className="w-5 h-5 text-[#64748B]" />
          <input
            type="text"
            autoFocus
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder="Search chapters, notes, schools, quizzes, languages, or activities..."
            className="flex-1 text-sm text-[#172033] placeholder-[#64748B] focus:outline-none"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#64748B] hover:text-[#172033] hover:bg-[#F5F8FC]"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[68vh] overflow-y-auto p-4 space-y-5">
          {matches.chapters.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-[#64748B] mb-2">Curriculum Chapters</div>
              <div className="space-y-1">
                {matches.chapters.map((ch) => (
                  <button
                    key={ch.id}
                    type="button"
                    onClick={() => go(`/classes?chapter=${ch.id}`)}
                    className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#F5F8FC] transition-colors"
                  >
                    <BookOpen className="w-4 h-4 text-[#0F9D9A] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#142B4A] truncate">{ch.title}</div>
                      <div className="text-xs text-[#64748B]">
                        {ch.board} · {ch.classLevel} · {ch.subject}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matches.resources.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-[#64748B] mb-2">
                Study Materials (Respecting Public &amp; School-Private Access)
              </div>
              <div className="space-y-1">
                {matches.resources.map((res) => (
                  <button
                    key={res.id}
                    type="button"
                    onClick={() => go('/notes')}
                    className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#F5F8FC] transition-colors"
                  >
                    <FileText className="w-4 h-4 text-[#2563EB] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#142B4A] truncate">{res.title}</div>
                      <div className="text-xs text-[#64748B]">
                        {res.schoolName} · {res.classLevel} · {res.language} · {res.visibility === 'public' ? 'Public Network' : 'School Private'}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matches.schools.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-[#64748B] mb-2">Verified Schools</div>
              <div className="space-y-1">
                {matches.schools.map((sch) => (
                  <button
                    key={sch.id}
                    type="button"
                    onClick={() => go('/schools')}
                    className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#F5F8FC] transition-colors"
                  >
                    <Building2 className="w-4 h-4 text-[#142B4A] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#142B4A] truncate">{sch.name}</div>
                      <div className="text-xs text-[#64748B]">
                        {sch.board} · {sch.city}, {sch.state}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matches.quizzes.length > 0 && (
            <div>
              <div className="text-xs font-semibold text-[#64748B] mb-2">Quizzes &amp; Practice</div>
              <div className="space-y-1">
                {matches.quizzes.map((qz) => (
                  <button
                    key={qz.id}
                    type="button"
                    onClick={() => go('/quiz')}
                    className="w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-[#F5F8FC] transition-colors"
                  >
                    <Trophy className="w-4 h-4 text-[#7C3AED] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#142B4A] truncate">{qz.title}</div>
                      <div className="text-xs text-[#64748B]">
                        {qz.board} · {qz.classLevel} · {qz.durationMinutes} min
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {matches.chapters.length === 0 &&
            matches.resources.length === 0 &&
            matches.schools.length === 0 &&
            matches.quizzes.length === 0 && (
              <div className="py-10 text-center text-sm text-[#64748B]">
                No results matched “{queryText}”. Try searching for Physics, Quadratic, CBSE, Hindi, or Bengaluru.
              </div>
            )}
        </div>
      </div>
    </div>
  );
};
