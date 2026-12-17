import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  FileText,
  FlaskConical,
  Globe,
  Languages,
  Network,
  Sparkles,
  Users,
} from 'lucide-react';
import {
  SEED_PROJECTS,
  SEED_PUBLIC_RESOURCES,
  SEED_SCHOOLS,
  SUPPORTED_LANGUAGES,
} from '../data/curriculum.ts';
import { fetchPublicApprovedResources, fetchVerifiedSchools } from '../lib/firestoreService.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import type { LearningResource, School } from '../types/index.ts';

const HERO_IMG = '/src/assets/images/hero_indian_students_1797341996510.jpg';
const TEACHER_IMG = '/src/assets/images/feature_teacher_classroom_1797342044936.jpg';
const NETWORK_IMG = '/src/assets/images/feature_school_network_1797342039836.jpg';
const LAB_IMG = '/src/assets/images/feature_science_lab_1797342038290.jpg';

const QUICK_ACCESS = [
  { title: 'Find Study Notes', desc: 'Open public notes shared by schools across India', to: '/notes', icon: FileText, color: 'text-[#2563EB] bg-[#2563EB]/10' },
  { title: 'Choose Your Class', desc: 'Classes 1–12 structured for NCERT, CBSE, ICSE & ISC', to: '/classes', icon: BookOpen, color: 'text-[#0F9D9A] bg-[#0F9D9A]/10' },
  { title: 'Ask AI Tutor', desc: 'Step-by-step doubt solving, summaries & math help', to: '/ai', icon: Sparkles, color: 'text-[#7C3AED] bg-[#7C3AED]/10' },
  { title: 'Take a Smart Quiz', desc: 'Timed chapter tests, board drills & topic insights', to: '/quiz', icon: ClipboardCheck, color: 'text-[#2563EB] bg-[#2563EB]/10' },
  { title: 'Explore Schools', desc: 'Discover verified campuses and academic exchanges', to: '/schools', icon: Building2, color: 'text-[#142B4A] bg-[#142B4A]/10' },
  { title: 'Learn in Your Language', desc: '13 Indian languages with audio & notation support', to: '/language', icon: Languages, color: 'text-[#0F9D9A] bg-[#0F9D9A]/10' },
];

const CLASS_BANDS = [
  {
    band: 'Classes 1–5',
    title: 'Kids Learning',
    subtitle: 'Foundational literacy, numeracy, EVS & joyful curiosity',
    to: '/classes?band=1-5',
    accent: 'text-[#0F9D9A]',
    kidsFont: true,
  },
  {
    band: 'Classes 6–8',
    title: 'Explorer Learning',
    subtitle: 'Core Science, Mathematics, Social Science & coding basics',
    to: '/classes?band=6-8',
    accent: 'text-[#2563EB]',
    kidsFont: false,
  },
  {
    band: 'Classes 9–10',
    title: 'Board Preparation',
    subtitle: 'CBSE & ICSE syllabus mastery, solved numericals & mock exams',
    to: '/classes?band=9-10',
    accent: 'text-[#142B4A]',
    kidsFont: false,
  },
  {
    band: 'Classes 11–12',
    title: 'Advanced Learning',
    subtitle: 'Senior secondary CBSE & ISC streams, derivations & labs',
    to: '/classes?band=11-12',
    accent: 'text-[#7C3AED]',
    kidsFont: false,
  },
];

const PLATFORM_FEATURES = [
  { name: 'GyanSetu AI', desc: '13-mode syllabus-aware doubt solver, notes & flashcards generator.', to: '/ai', icon: Sparkles, accent: 'text-[#7C3AED]' },
  { name: 'GyanSetu Notes', desc: 'Nationwide approved public library plus protected school-private notes.', to: '/notes', icon: FileText, accent: 'text-[#2563EB]' },
  { name: 'GyanSetu Quiz', desc: 'Timed chapter tests, board mocks, auto-scoring & topic analysis.', to: '/quiz', icon: ClipboardCheck, accent: 'text-[#2563EB]' },
  { name: 'GyanSetu Insights', desc: 'Private student progress charts, study streaks & revision alerts.', to: '/student/dashboard', icon: BarChart3, accent: 'text-[#0F9D9A]' },
  { name: 'GyanSetu Connect', desc: 'Moderated school partnerships, exhibitions & inter-school projects.', to: '/network', icon: Network, accent: 'text-[#142B4A]' },
  { name: 'GyanSetu Labs', desc: 'Interactive Physics, Math, Chemistry & Coding visualizations.', to: '/activities#labs', icon: FlaskConical, accent: 'text-[#0F9D9A]' },
  { name: 'GyanSetu Planner', desc: 'Daily & weekly timetables, exam countdowns & saved study tasks.', to: '/student/dashboard?tab=planner', icon: CalendarDays, accent: 'text-[#2563EB]' },
  { name: 'GyanSetu Achieve', desc: 'Encouraging completion milestones, badges & learning streaks.', to: '/student/dashboard?tab=achieve', icon: Award, accent: 'text-[#0F9D9A]' },
];

export const HomePage: React.FC = () => {
  const [recentResources, setRecentResources] = useState<LearningResource[]>(SEED_PUBLIC_RESOURCES);
  const [schools, setSchools] = useState<School[]>(SEED_SCHOOLS);
  const { setPreferredLanguage } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [liveRes, liveSch] = await Promise.all([
          fetchPublicApprovedResources().catch(() => []),
          fetchVerifiedSchools().catch(() => []),
        ]);
        if (!active) return;
        if (liveRes.length > 0) {
          const map = new Map<string, LearningResource>();
          [...liveRes, ...SEED_PUBLIC_RESOURCES].forEach((r) => map.set(r.id, r));
          setRecentResources(Array.from(map.values()).slice(0, 4));
        }
        if (liveSch.length > 0) {
          const map = new Map<string, School>();
          [...liveSch, ...SEED_SCHOOLS].forEach((s) => map.set(s.id, s));
          setSchools(Array.from(map.values()).slice(0, 4));
        }
      } catch {
        // graceful fallback to curated seed list
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div className="bg-[#F5F8FC]">
      {/* 1. HERO SECTION */}
      <section className="bg-white border-b border-[#E2E8F0]">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="text-xs font-semibold text-[#0F9D9A] tracking-wide">
                GyanSetu Education Network · Classes 1–12 · NCERT · CBSE · ICSE · ISC
              </div>

              <h1
                className="text-[36px] sm:text-[46px] lg:text-[54px] font-bold text-[#142B4A] leading-[1.1] tracking-tight"
                style={{ textWrap: 'balance' }}
              >
                Learning Has No Boundaries.
              </h1>

              <p className="text-[16px] sm:text-[17px] text-[#64748B] leading-relaxed max-w-xl">
                Discover study materials, learn in your preferred language, connect with schools and explore a world of knowledge through GyanSetu.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <Link
                  to="/classes"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors shadow-xs"
                >
                  START LEARNING
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/schools"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white hover:bg-[#F5F8FC] text-[#2563EB] border border-[#2563EB] text-sm font-semibold transition-colors"
                >
                  EXPLORE SCHOOLS
                </Link>
                <Link
                  to="/ai"
                  className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] text-white text-sm font-semibold transition-colors"
                >
                  <Sparkles className="w-4 h-4" />
                  Ask AI Tutor
                </Link>
              </div>

              <div className="pt-4 border-t border-[#E2E8F0] grid grid-cols-3 gap-4 text-left">
                <div>
                  <div className="text-xl font-bold text-[#142B4A] tabular-nums">Classes 1–12</div>
                  <div className="text-xs text-[#64748B] mt-0.5">NCERT, CBSE, ICSE &amp; ISC</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-[#0F9D9A] tabular-nums">13 Languages</div>
                  <div className="text-xs text-[#64748B] mt-0.5">Multilingual notes &amp; audio</div>
                </div>
                <div>
                  <div className="text-xl font-bold text-[#2563EB] tabular-nums">Open Sharing</div>
                  <div className="text-xs text-[#64748B] mt-0.5">Cross-school public library</div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[300px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-[#E2E8F0] bg-[#142B4A]">
                <img
                  src={HERO_IMG}
                  alt="Diverse Indian school students collaborating around notebooks and a laptop in a bright school library"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#142B4A]/90 via-[#142B4A]/45 to-transparent p-6 text-white">
                  <div className="text-sm font-semibold">One Nation. Many Schools. One Learning Network.</div>
                  <div className="text-xs text-slate-200 mt-1">
                    Approved public notes from any registered Indian school are open to every learner.
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. QUICK ACCESS */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-[28px] sm:text-[32px] font-bold text-[#142B4A]">Quick Access</h2>
            <p className="text-sm sm:text-base text-[#64748B] mt-1">
              Jump directly to study materials, structured chapters, AI help, or school discovery.
            </p>
          </div>
          <Link
            to="/official-resources"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
          >
            Official NCERT, CBSE &amp; CISCE Links
            <ExternalLink className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {QUICK_ACCESS.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.title}
                to={item.to}
                className="group bg-white rounded-2xl border border-[#E2E8F0] p-6 hover:border-[#2563EB]/40 hover:shadow-md transition-all flex items-start gap-4"
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${item.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-[18px] font-semibold text-[#142B4A] group-hover:text-[#2563EB] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-sm text-[#64748B] mt-1 leading-relaxed">{item.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. CLASS SELECTION */}
      <section className="bg-white border-y border-[#E2E8F0] py-14">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div className="mb-8">
            <h2 className="text-[28px] sm:text-[34px] font-bold text-[#142B4A]">
              Structured Learning for Classes 1–12
            </h2>
            <p className="text-sm sm:text-base text-[#64748B] mt-1.5 max-w-2xl">
              Clear progression across NCERT foundational resources, CBSE 2026–27 curricula, and CISCE (ICSE &amp; ISC) syllabi.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {CLASS_BANDS.map((card) => (
              <Link
                key={card.band}
                to={card.to}
                className="group bg-[#F5F8FC] hover:bg-white rounded-2xl border border-[#E2E8F0] p-6 hover:border-[#2563EB]/40 hover:shadow-sm transition-all flex flex-col justify-between"
              >
                <div>
                  <div className={`text-xs font-bold ${card.accent}`}>{card.band}</div>
                  <h3 className={`text-[20px] font-bold text-[#142B4A] mt-2 ${card.kidsFont ? 'font-kids' : ''}`}>
                    {card.title}
                  </h3>
                  <p className="text-sm text-[#64748B] mt-2 leading-relaxed">{card.subtitle}</p>
                </div>
                <div className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB]">
                  Explore Curriculum
                  <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 4. FEATURED FEATURES (8 MODULES) */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14">
        <div className="mb-8">
          <h2 className="text-[28px] sm:text-[34px] font-bold text-[#142B4A]">
            The GyanSetu Learning Ecosystem
          </h2>
          <p className="text-sm sm:text-base text-[#64748B] mt-1.5 max-w-2xl">
            Eight integrated tools designed for Indian classrooms, independent revision, teacher workflows, and school collaboration.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {PLATFORM_FEATURES.map((feat) => {
            const Icon = feat.icon;
            return (
              <Link
                key={feat.name}
                to={feat.to}
                className="bg-white rounded-2xl border border-[#E2E8F0] p-6 hover:border-[#2563EB]/40 hover:shadow-sm transition-all flex flex-col justify-between"
              >
                <div>
                  <Icon className={`w-6 h-6 ${feat.accent} mb-3.5`} />
                  <h3 className="text-[18px] font-semibold text-[#142B4A]">{feat.name}</h3>
                  <p className="text-sm text-[#64748B] mt-2 leading-relaxed">{feat.desc}</p>
                </div>
                <span className="mt-4 text-xs font-semibold text-[#2563EB]">Open Module →</span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 5. SCHOOL NETWORK */}
      <section className="bg-white border-y border-[#E2E8F0] py-14">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
            <div className="lg:col-span-5">
              <div className="h-full min-h-[280px] rounded-2xl overflow-hidden border border-[#E2E8F0] bg-[#142B4A]">
                <img
                  src={NETWORK_IMG}
                  alt="Indian students from connected schools collaborating outdoors on tablets and science displays"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-7 flex flex-col justify-center">
              <div className="text-xs font-semibold text-[#0F9D9A]">GyanSetu Connect · Nationwide School Network</div>
              <h2 className="text-[28px] sm:text-[34px] font-bold text-[#142B4A] mt-2">
                Connected Schools Sharing Knowledge Across India
              </h2>
              <p className="text-sm sm:text-base text-[#64748B] mt-3 leading-relaxed">
                A student in Bengaluru, Jaipur, Kolkata, Pune, or Chennai can discover verified public notes created by teachers and peers across other Indian schools — while every school’s private internal records remain strictly isolated.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-6">
                {schools.slice(0, 4).map((sch) => (
                  <div
                    key={sch.id}
                    className="p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#142B4A] truncate">{sch.name}</span>
                      <CheckCircle2 className="w-4 h-4 text-[#16A34A] shrink-0" aria-label="Verified school" />
                    </div>
                    <div className="text-xs text-[#64748B] mt-1">
                      {sch.board} · {sch.city}, {sch.state}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  to="/schools"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors"
                >
                  Explore Verified Schools
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  to="/register?role=school_admin"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-[#F5F8FC] text-[#142B4A] border border-[#E2E8F0] text-sm font-semibold transition-colors"
                >
                  Register Your School
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 6. NATIONAL KNOWLEDGE LIBRARY */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="text-[28px] sm:text-[34px] font-bold text-[#142B4A]">
              National Knowledge Library
            </h2>
            <p className="text-sm sm:text-base text-[#64748B] mt-1">
              Recently approved public learning resources — open to students from every school nationwide.
            </p>
          </div>
          <Link
            to="/notes"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2563EB] hover:underline whitespace-nowrap"
          >
            Browse All Study Materials
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {recentResources.map((res) => (
            <Link
              key={res.id}
              to="/notes"
              className="bg-white rounded-2xl border border-[#E2E8F0] p-6 hover:border-[#2563EB]/40 hover:shadow-sm transition-all flex flex-col justify-between"
            >
              <div>
                <div className="text-xs text-[#64748B] flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold text-[#0F9D9A]">{res.resourceType}</span>
                  <span aria-hidden="true">·</span>
                  <span>{res.board}</span>
                  <span aria-hidden="true">·</span>
                  <span>{res.classLevel}</span>
                  <span aria-hidden="true">·</span>
                  <span>{res.language}</span>
                </div>
                <h3 className="text-[19px] font-semibold text-[#142B4A] mt-2">{res.title}</h3>
                <p className="text-sm text-[#64748B] mt-2 line-clamp-2 leading-relaxed">
                  {res.description}
                </p>
              </div>
              <div className="mt-4 pt-4 border-t border-[#E2E8F0] flex items-center justify-between text-xs text-[#64748B]">
                <span>
                  Shared by <strong className="text-[#142B4A]">{res.schoolName}</strong>
                </span>
                <span className="text-[#16A34A] font-semibold">Approved Public</span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* 7. MULTILINGUAL LEARNING */}
      <section className="bg-white border-y border-[#E2E8F0] py-14">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
            <div>
              <div className="text-xs font-semibold text-[#0F9D9A]">GyanSetu Language Hub</div>
              <h2 className="text-[28px] sm:text-[34px] font-bold text-[#142B4A] mt-1">
                Learn in Your Preferred Indian Language
              </h2>
              <p className="text-sm sm:text-base text-[#64748B] mt-1.5 max-w-2xl">
                Translate notes, ask the multilingual AI tutor, and listen with audio read-aloud across 13 Indian languages while keeping mathematical and scientific notation intact.
              </p>
            </div>
            <Link
              to="/language"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0F9D9A] hover:bg-[#0D8A87] text-white text-sm font-semibold transition-colors whitespace-nowrap self-start md:self-auto"
            >
              <Globe className="w-4 h-4" />
              Open Language Hub
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
            {SUPPORTED_LANGUAGES.map((lang) => (
              <button
                key={lang.code}
                type="button"
                onClick={() => {
                  setPreferredLanguage(lang.name);
                  navigate(`/language?lang=${encodeURIComponent(lang.name)}`);
                }}
                className="text-left p-4 rounded-xl bg-[#F5F8FC] hover:bg-white border border-[#E2E8F0] hover:border-[#0F9D9A] transition-all"
              >
                <div className="text-lg font-bold text-[#142B4A]">{lang.native}</div>
                <div className="text-xs text-[#64748B] mt-0.5">{lang.name}</div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 8. LEARNING ACTIVITIES & LABS */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 space-y-5">
            <div>
              <h2 className="text-[28px] sm:text-[34px] font-bold text-[#142B4A]">
                Learning Activities, Exhibitions &amp; Interactive Labs
              </h2>
              <p className="text-sm sm:text-base text-[#64748B] mt-1.5">
                Participate in moderated inter-school science exhibitions, coding challenges, quiz bowls, and interactive STEM simulations.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {SEED_PROJECTS.slice(0, 4).map((proj) => (
                <Link
                  key={proj.id}
                  to="/activities"
                  className="bg-white rounded-2xl border border-[#E2E8F0] p-5 hover:border-[#2563EB]/40 transition-all"
                >
                  <div className="text-xs font-semibold text-[#0F9D9A]">
                    {proj.category} · {proj.targetClasses}
                  </div>
                  <h3 className="text-base font-semibold text-[#142B4A] mt-1.5">{proj.title}</h3>
                  <div className="text-xs text-[#64748B] mt-2 flex items-center gap-2">
                    <Users className="w-3.5 h-3.5" />
                    <span className="tabular-nums">{proj.participantsCount} student participants</span>
                  </div>
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 grid grid-cols-1 gap-4">
            <div className="rounded-2xl overflow-hidden border border-[#E2E8F0] bg-white">
              <img
                src={LAB_IMG}
                alt="Senior secondary students running optics prism and chemistry lab experiments"
                referrerPolicy="no-referrer"
                className="w-full h-48 object-cover"
              />
              <div className="p-5 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-[#142B4A]">GyanSetu Interactive Labs</h3>
                  <p className="text-xs text-[#64748B] mt-0.5">Physics optics, Quadratic grapher, pH chemistry &amp; Coding sandbox</p>
                </div>
                <Link
                  to="/activities#labs"
                  className="px-4 py-2 rounded-xl bg-[#0F9D9A] text-white text-xs font-semibold whitespace-nowrap hover:bg-[#0D8A87]"
                >
                  Open Labs
                </Link>
              </div>
            </div>

            <div className="rounded-2xl overflow-hidden border border-[#E2E8F0] bg-white">
              <img
                src={TEACHER_IMG}
                alt="Indian school teacher explaining geometry diagrams to students in a bright classroom"
                referrerPolicy="no-referrer"
                className="w-full h-44 object-cover"
              />
              <div className="p-5 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-base font-semibold text-[#142B4A]">Built for Teachers &amp; Schools</h3>
                  <p className="text-xs text-[#64748B] mt-0.5">Create classrooms, assignments, quizzes &amp; verified note libraries</p>
                </div>
                <Link
                  to="/login/teacher"
                  className="px-4 py-2 rounded-xl bg-[#142B4A] text-white text-xs font-semibold whitespace-nowrap hover:bg-[#1E3D66]"
                >
                  Teacher Portal
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 9. FINAL CALL TO ACTION */}
      <section className="max-w-[1280px] mx-auto px-4 sm:px-6 pb-8">
        <div className="bg-[#142B4A] rounded-2xl px-6 py-12 sm:px-12 sm:py-14 text-white flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
          <div className="max-w-2xl">
            <h2 className="text-[30px] sm:text-[38px] font-bold leading-tight">
              Your Learning Journey Starts Here.
            </h2>
            <p className="text-sm sm:text-base text-slate-300 mt-3 leading-relaxed">
              Join students, teachers, parents, and schools across India sharing verified public knowledge on one safe educational network.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              to="/register"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-sm font-semibold transition-colors"
            >
              Join GyanSetu.
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/login/student"
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-sm font-semibold transition-colors"
            >
              Sign In
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
};
