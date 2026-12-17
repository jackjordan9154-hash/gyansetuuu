import React, { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  Languages,
  Layers,
  Sparkles,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  ACADEMIC_SESSIONS,
  CLASS_LEVELS,
  SUPPORTED_LANGUAGES,
  VERIFIED_CHAPTERS,
} from '../data/curriculum.ts';
import { addBookmark } from '../lib/firestoreService.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import type { ChapterData } from '../types/index.ts';

const BOARDS_CURR = ['All', 'NCERT', 'CBSE', 'ICSE', 'ISC'] as const;

export const ClassesCurriculumPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialChapterId = searchParams.get('chapter');
  const initialBand = searchParams.get('band') || 'all';

  const [board, setBoard] = useState<string>('All');
  const [session, setSession] = useState<string>('2026-27');
  const [band, setBand] = useState<string>(initialBand);
  const [classLevel, setClassLevel] = useState<string>('All');
  const [selectedChapter, setSelectedChapter] = useState<ChapterData>(
    VERIFIED_CHAPTERS.find((c) => c.id === initialChapterId) || VERIFIED_CHAPTERS[0],
  );
  const [readerTab, setReaderTab] = useState<'notes' | 'examples' | 'questions' | 'revision'>('notes');
  const [flippedCard, setFlippedCard] = useState<Record<number, boolean>>({});
  const [mcqAnswers, setMcqAnswers] = useState<Record<number, string>>({});
  const [bookmarkMsg, setBookmarkMsg] = useState<string>('');
  const [translating, setTranslating] = useState(false);
  const [translatedSummary, setTranslatedSummary] = useState<string>('');
  const [targetLang, setTargetLang] = useState<string>('Hindi');
  const [speaking, setSpeaking] = useState(false);

  const { firebaseUser } = useAuth();

  const filteredChapters = useMemo(() => {
    return VERIFIED_CHAPTERS.filter((ch) => {
      if (board !== 'All' && ch.board !== board) return false;
      if (classLevel !== 'All' && ch.classLevel !== classLevel) return false;
      if (band !== 'all') {
        const num = parseInt(ch.classLevel.replace(/\D/g, ''), 10);
        if (band === '1-5' && (num < 1 || num > 5)) return false;
        if (band === '6-8' && (num < 6 || num > 8)) return false;
        if (band === '9-10' && (num < 9 || num > 10)) return false;
        if (band === '11-12' && (num < 11 || num > 12)) return false;
      }
      return true;
    });
  }, [board, classLevel, band]);

  const handleBookmark = async () => {
    if (!firebaseUser) {
      setBookmarkMsg('Please sign in to save bookmarks to your Student Dashboard.');
      return;
    }
    try {
      await addBookmark({
        targetId: selectedChapter.id,
        targetType: 'chapter',
        title: selectedChapter.title,
        subject: selectedChapter.subject,
        board: selectedChapter.board,
        classLevel: selectedChapter.classLevel,
      });
      setBookmarkMsg('Chapter bookmarked to your dashboard.');
    } catch {
      setBookmarkMsg('Unable to save bookmark right now.');
    }
  };

  const handleTranslateSummary = async () => {
    setTranslating(true);
    setTranslatedSummary('');
    try {
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: `${selectedChapter.title}\n\n${selectedChapter.introduction}\n\nKey Summary: ${selectedChapter.summary}`,
          targetLanguage: targetLang,
          subject: selectedChapter.subject,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Translation unavailable');
      setTranslatedSummary(data.translatedText);
    } catch (err) {
      setTranslatedSummary(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setTranslating(false);
    }
  };

  const toggleSpeak = () => {
    if (!('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const text = translatedSummary || `${selectedChapter.title}. ${selectedChapter.introduction} ${selectedChapter.summary}`;
    const utter = new SpeechSynthesisUtterance(text);
    const langObj = SUPPORTED_LANGUAGES.find((l) => l.name === (translatedSummary ? targetLang : 'English'));
    utter.lang = langObj?.speechLang || 'en-IN';
    utter.onend = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const isKidsBand = parseInt(selectedChapter.classLevel.replace(/\D/g, ''), 10) <= 5;

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
        <div>
          <div className="text-xs font-semibold text-[#0F9D9A]">
            Board → Academic Session → Class → Subject → Chapter → Topic
          </div>
          <h1 className="text-[30px] sm:text-[36px] font-bold text-[#142B4A] mt-1">
            Classes 1–12 Structured Curriculum
          </h1>
          <p className="text-sm sm:text-base text-[#64748B] mt-1 max-w-2xl">
            Original chapter notes, formulas, solved examples, flashcards, and syllabus verification records kept cleanly separate across NCERT, CBSE, ICSE, and ISC.
          </p>
        </div>
        <Link
          to="/official-resources"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-white border border-[#E2E8F0] hover:border-[#2563EB] text-sm font-semibold text-[#142B4A] whitespace-nowrap self-start md:self-auto"
        >
          Official Textbook Portals
          <ExternalLink className="w-4 h-4 text-[#2563EB]" />
        </Link>
      </div>

      {/* Curriculum Hierarchy Filter Bar */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 mb-8 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="block text-xs font-semibold text-[#64748B] mb-1.5">Board / Curriculum</label>
            <div className="flex flex-wrap gap-1.5">
              {BOARDS_CURR.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBoard(b)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    board === b ? 'bg-[#142B4A] text-white' : 'bg-[#F5F8FC] text-[#172033] hover:bg-slate-200/70'
                  }`}
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label htmlFor="session-select" className="block text-xs font-semibold text-[#64748B] mb-1.5">
              Academic Session
            </label>
            <select
              id="session-select"
              value={session}
              onChange={(e) => setSession(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white text-[#172033]"
            >
              {ACADEMIC_SESSIONS.map((s) => (
                <option key={s} value={s}>
                  {s} {s === '2026-27' ? '(Current Active)' : '(Archive)'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="band-select" className="block text-xs font-semibold text-[#64748B] mb-1.5">
              Learning Stage
            </label>
            <select
              id="band-select"
              value={band}
              onChange={(e) => setBand(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white text-[#172033]"
            >
              <option value="all">All Classes (1–12)</option>
              <option value="1-5">Classes 1–5 · Kids Learning</option>
              <option value="6-8">Classes 6–8 · Explorer Learning</option>
              <option value="9-10">Classes 9–10 · Board Preparation</option>
              <option value="11-12">Classes 11–12 · Advanced Learning</option>
            </select>
          </div>

          <div>
            <label htmlFor="class-select" className="block text-xs font-semibold text-[#64748B] mb-1.5">
              Specific Class
            </label>
            <select
              id="class-select"
              value={classLevel}
              onChange={(e) => setClassLevel(e.target.value)}
              className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white text-[#172033]"
            >
              <option value="All">All Classes</option>
              {CLASS_LEVELS.map((cls) => (
                <option key={cls} value={cls}>{cls}</option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Main Split: Chapter Directory + Full 26-Component Chapter Reader */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Chapter List */}
        <aside className="lg:col-span-4 space-y-3">
          <div className="text-xs font-semibold text-[#64748B] px-1">
            Structured Chapters ({filteredChapters.length} verified entries available · Session {session})
          </div>
          {filteredChapters.length === 0 ? (
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 text-sm text-[#64748B]">
              <p className="font-semibold text-[#142B4A]">Awaiting syllabus verification for this filter</p>
              <p className="mt-1.5 leading-relaxed">
                GyanSetu never invents unverified syllabus chapters. Reset filters to view populated chapters, or open the official board portal directly.
              </p>
              <button
                type="button"
                onClick={() => {
                  setBoard('All');
                  setBand('all');
                  setClassLevel('All');
                }}
                className="mt-4 px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold"
              >
                Show Populated Chapters
              </button>
            </div>
          ) : (
            filteredChapters.map((ch) => {
              const active = ch.id === selectedChapter.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => {
                    setSelectedChapter(ch);
                    setTranslatedSummary('');
                    setFlippedCard({});
                    setMcqAnswers({});
                    setBookmarkMsg('');
                  }}
                  className={`w-full text-left p-4 rounded-2xl border transition-all ${
                    active
                      ? 'bg-[#142B4A] text-white border-[#142B4A] shadow-sm'
                      : 'bg-white text-[#172033] border-[#E2E8F0] hover:border-[#2563EB]/40'
                  }`}
                >
                  <div className={`text-xs flex items-center gap-2 ${active ? 'text-[#60A5FA]' : 'text-[#64748B]'}`}>
                    <span className="font-semibold">{ch.board}</span>
                    <span>·</span>
                    <span>{ch.classLevel}</span>
                    <span>·</span>
                    <span>{ch.subject}</span>
                  </div>
                  <div className="text-sm font-bold mt-1">
                    Ch. {ch.chapterNumber}: {ch.title}
                  </div>
                  <div className={`text-xs mt-2 flex items-center gap-1.5 ${
                    ch.reviewStatus === 'verified'
                      ? active ? 'text-emerald-300' : 'text-[#16A34A]'
                      : active ? 'text-amber-300' : 'text-[#F59E0B]'
                  }`}>
                    {ch.reviewStatus === 'verified' ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Verified Syllabus Content
                      </>
                    ) : (
                      <>
                        <Clock className="w-3.5 h-3.5" />
                        Awaiting verification
                      </>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </aside>

        {/* Right: Structured 26-Component Chapter Reader */}
        <article className={`lg:col-span-8 bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden ${isKidsBand ? 'font-kids' : ''}`}>
          {/* Chapter Header & Verification Metadata */}
          <div className="p-6 sm:p-8 border-b border-[#E2E8F0] bg-[#F5F8FC]/60">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-[#64748B] flex flex-wrap items-center gap-2">
                <span className="font-bold text-[#142B4A]">{selectedChapter.board}</span>
                <span>·</span>
                <span>Session {selectedChapter.session}</span>
                <span>·</span>
                <span>{selectedChapter.classLevel}</span>
                <span>·</span>
                <span>{selectedChapter.subject}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={toggleSpeak}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#142B4A] hover:border-[#0F9D9A]"
                >
                  {speaking ? <VolumeX className="w-3.5 h-3.5 text-[#DC2626]" /> : <Volume2 className="w-3.5 h-3.5 text-[#0F9D9A]" />}
                  {speaking ? 'Stop Audio' : 'Listen'}
                </button>
                <button
                  type="button"
                  onClick={handleBookmark}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-[#E2E8F0] text-xs font-semibold text-[#142B4A] hover:border-[#2563EB]"
                >
                  <Bookmark className="w-3.5 h-3.5 text-[#2563EB]" />
                  Bookmark
                </button>
              </div>
            </div>

            <h2 className="text-2xl sm:text-3xl font-bold text-[#142B4A] mt-3">
              Chapter {selectedChapter.chapterNumber}: {selectedChapter.title}
            </h2>

            <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#64748B]">
              <span>
                Source: <strong className="text-[#172033]">{selectedChapter.officialSource}</strong>
              </span>
              <span>Last verified: {selectedChapter.lastVerifiedDate}</span>
              <a
                href={selectedChapter.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#2563EB] font-semibold hover:underline"
              >
                Official Source <ExternalLink className="w-3 h-3" />
              </a>
            </div>

            {bookmarkMsg && (
              <div className="mt-3 text-xs font-medium text-[#0F9D9A]">{bookmarkMsg}</div>
            )}

            {/* Reader Section Tabs */}
            <div className="mt-6 flex flex-wrap gap-2">
              {[
                { id: 'notes', label: '1. Notes, Formulas & Tables' },
                { id: 'examples', label: '2. Examples & Applications' },
                { id: 'questions', label: '3. Questions & MCQs' },
                { id: 'revision', label: '4. Revision, Flashcards & Translate' },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setReaderTab(t.id as typeof readerTab)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    readerTab === t.id
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-white text-[#142B4A] border border-[#E2E8F0] hover:bg-[#F5F8FC]'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Reader Body */}
          <div className="p-6 sm:p-8 space-y-8">
            {readerTab === 'notes' && (
              <>
                <section>
                  <h3 className="text-lg font-bold text-[#142B4A]">Introduction</h3>
                  <p className="text-sm sm:text-base text-[#172033] mt-2 leading-relaxed">
                    {selectedChapter.introduction}
                  </p>
                </section>

                <section>
                  <h3 className="text-lg font-bold text-[#142B4A]">Learning Objectives</h3>
                  <ul className="mt-2 space-y-2 text-sm text-[#172033] list-disc pl-5">
                    {selectedChapter.learningObjectives.map((obj, idx) => (
                      <li key={idx}>{obj}</li>
                    ))}
                  </ul>
                </section>

                <section>
                  <h3 className="text-lg font-bold text-[#142B4A] mb-3">Complete Topic Coverage</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {selectedChapter.topics.map((tp, i) => (
                      <div key={i} className="p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                        <div className="text-sm font-semibold text-[#142B4A]">{tp.heading}</div>
                        <p className="text-xs text-[#64748B] mt-1 leading-relaxed">{tp.summary}</p>
                      </div>
                    ))}
                  </div>
                </section>

                <section className="prose prose-sm max-w-none text-[#172033]">
                  <h3 className="text-lg font-bold text-[#142B4A] mb-2">Detailed Original Notes</h3>
                  <div className="p-5 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] space-y-3 text-sm leading-relaxed">
                    <ReactMarkdown>{selectedChapter.detailedNotes}</ReactMarkdown>
                  </div>
                </section>

                <section>
                  <h3 className="text-lg font-bold text-[#142B4A] mb-3">Key Definitions &amp; Important Terms</h3>
                  <div className="space-y-2.5">
                    {selectedChapter.definitions.map((d, i) => (
                      <div key={i} className="p-3.5 rounded-xl border border-[#E2E8F0] text-sm">
                        <strong className="text-[#142B4A]">{d.term}:</strong>{' '}
                        <span className="text-[#64748B]">{d.meaning}</span>
                      </div>
                    ))}
                  </div>
                  <p className="mt-3 text-xs text-[#64748B]">
                    <strong className="text-[#142B4A]">Important Terms:</strong>{' '}
                    {selectedChapter.importantTerms.join(' · ')}
                  </p>
                </section>

                {selectedChapter.tableData && (
                  <section>
                    <h3 className="text-lg font-bold text-[#142B4A] mb-3">Reference Table</h3>
                    <div className="overflow-x-auto rounded-xl border border-[#E2E8F0]">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead className="bg-[#142B4A] text-white">
                          <tr>
                            {selectedChapter.tableData.headers.map((h) => (
                              <th key={h} className="px-4 py-3 font-semibold">{h}</th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#E2E8F0]">
                          {selectedChapter.tableData.rows.map((row, idx) => (
                            <tr key={idx} className="hover:bg-[#F5F8FC]">
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="px-4 py-2.5 text-[#172033]">{cell}</td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                )}

                {selectedChapter.formulas.length > 0 && (
                  <section>
                    <h3 className="text-lg font-bold text-[#142B4A] mb-3">Formulas &amp; Units</h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {selectedChapter.formulas.map((f, i) => (
                        <div key={i} className="p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                          <div className="text-xs font-semibold text-[#0F9D9A]">{f.name}</div>
                          <div className="font-mono text-base font-bold text-[#142B4A] mt-1">{f.expression}</div>
                          <div className="text-xs text-[#64748B] mt-1">Units: {f.units}</div>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {selectedChapter.derivations.length > 0 && (
                  <section>
                    <h3 className="text-lg font-bold text-[#142B4A] mb-3">Key Derivations</h3>
                    {selectedChapter.derivations.map((der, i) => (
                      <div key={i} className="p-5 rounded-xl border border-[#E2E8F0] space-y-2">
                        <div className="text-sm font-bold text-[#142B4A]">{der.title}</div>
                        <ol className="list-decimal pl-5 text-sm text-[#172033] space-y-1.5">
                          {der.steps.map((st, sIdx) => (
                            <li key={sIdx}>{st}</li>
                          ))}
                        </ol>
                      </div>
                    ))}
                  </section>
                )}

                <section className="p-4 rounded-xl bg-[#0F9D9A]/5 border border-[#0F9D9A]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-sm text-[#142B4A]">
                    <strong>Visual Diagram &amp; Interactive Model:</strong> {selectedChapter.diagramDescription}
                  </div>
                  <Link
                    to="/activities#labs"
                    className="px-4 py-2 rounded-xl bg-[#0F9D9A] text-white text-xs font-semibold whitespace-nowrap self-start sm:self-auto"
                  >
                    Launch Lab Simulation
                  </Link>
                </section>
              </>
            )}

            {readerTab === 'examples' && (
              <>
                <section>
                  <h3 className="text-lg font-bold text-[#142B4A] mb-3">Solved Examples</h3>
                  <div className="space-y-4">
                    {selectedChapter.solvedExamples.map((ex, i) => (
                      <div key={i} className="p-5 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                        <div className="text-sm font-bold text-[#142B4A]">Example {i + 1}: {ex.problem}</div>
                        <pre className="mt-3 whitespace-pre-wrap font-sans text-sm text-[#172033] bg-white p-4 rounded-xl border border-[#E2E8F0]">
                          {ex.solution}
                        </pre>
                      </div>
                    ))}
                  </div>
                </section>

                <section>
                  <h3 className="text-lg font-bold text-[#142B4A] mb-3">Real-Life Applications</h3>
                  <ul className="space-y-2 text-sm text-[#172033] list-disc pl-5">
                    {selectedChapter.realLifeApplications.map((app, i) => (
                      <li key={i}>{app}</li>
                    ))}
                  </ul>
                </section>
              </>
            )}

            {readerTab === 'questions' && (
              <>
                <section>
                  <h3 className="text-lg font-bold text-[#142B4A] mb-3">Interactive Chapter MCQs</h3>
                  <div className="space-y-4">
                    {selectedChapter.mcqs.map((m, idx) => {
                      const picked = mcqAnswers[idx];
                      return (
                        <div key={idx} className="p-5 rounded-xl border border-[#E2E8F0] space-y-3">
                          <div className="text-sm font-semibold text-[#142B4A]">
                            Q{idx + 1}. {m.question}
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                            {m.options.map((opt) => {
                              const isSelected = picked === opt;
                              const isCorrect = opt === m.answer;
                              return (
                                <button
                                  key={opt}
                                  type="button"
                                  onClick={() => setMcqAnswers((prev) => ({ ...prev, [idx]: opt }))}
                                  className={`text-left px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-medium transition-colors ${
                                    picked
                                      ? isCorrect
                                        ? 'bg-[#16A34A]/10 border-[#16A34A] text-[#16A34A]'
                                        : isSelected
                                          ? 'bg-[#DC2626]/10 border-[#DC2626] text-[#DC2626]'
                                          : 'bg-white border-[#E2E8F0] text-[#64748B]'
                                      : 'bg-[#F5F8FC] border-[#E2E8F0] hover:border-[#2563EB] text-[#172033]'
                                  }`}
                                >
                                  {opt}
                                </button>
                              );
                            })}
                          </div>
                          {picked && (
                            <div className="text-xs text-[#172033] bg-[#F5F8FC] p-3 rounded-lg">
                              <strong>Explanation:</strong> {m.explanation}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </section>

                <section>
                  <h3 className="text-lg font-bold text-[#142B4A] mb-3">Short-Answer, Long-Answer &amp; Application Questions</h3>
                  <div className="space-y-3">
                    {[...selectedChapter.shortQuestions, ...selectedChapter.longQuestions, ...selectedChapter.applicationQuestions].map((qa, i) => (
                      <details key={i} className="group p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0]">
                        <summary className="text-sm font-semibold text-[#142B4A] cursor-pointer">
                          {qa.q}
                        </summary>
                        <p className="mt-2.5 pt-2.5 border-t border-[#E2E8F0] text-sm text-[#172033] leading-relaxed">
                          {qa.a}
                        </p>
                      </details>
                    ))}
                  </div>
                </section>

                <section>
                  <h3 className="text-lg font-bold text-[#142B4A] mb-2">Important Questions &amp; Practice Exercises</h3>
                  <ul className="list-disc pl-5 text-sm text-[#172033] space-y-1.5">
                    {[...selectedChapter.importantQuestions, ...selectedChapter.practiceExercises].map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link
                      to="/quiz"
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8]"
                    >
                      Take Timed Chapter Test
                    </Link>
                    <Link
                      to={`/ai?topic=${encodeURIComponent(selectedChapter.title)}`}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7C3AED] text-white text-xs font-semibold hover:bg-[#6D28D9]"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      Ask GyanSetu AI About This Chapter
                    </Link>
                  </div>
                </section>
              </>
            )}

            {readerTab === 'revision' && (
              <>
                <section>
                  <h3 className="text-lg font-bold text-[#142B4A]">Chapter Summary</h3>
                  <p className="text-sm sm:text-base text-[#172033] mt-2 leading-relaxed">
                    {selectedChapter.summary}
                  </p>
                  <ul className="mt-3 list-disc pl-5 text-sm text-[#172033] space-y-1.5">
                    {selectedChapter.quickRevision.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </section>

                {/* Interactive Flip Flashcards */}
                <section>
                  <h3 className="text-lg font-bold text-[#142B4A] mb-3 flex items-center gap-2">
                    <Layers className="w-5 h-5 text-[#0F9D9A]" />
                    Interactive Revision Flashcards (Click to Flip)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    {selectedChapter.flashcards.map((fc, idx) => {
                      const isFlipped = !!flippedCard[idx];
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setFlippedCard((prev) => ({ ...prev, [idx]: !prev[idx] }))}
                          className={`min-h-[140px] p-5 rounded-2xl border text-left transition-all flex flex-col justify-between ${
                            isFlipped
                              ? 'bg-[#142B4A] text-white border-[#142B4A]'
                              : 'bg-[#F5F8FC] text-[#142B4A] border-[#E2E8F0] hover:border-[#2563EB]'
                          }`}
                        >
                          <div className="text-xs font-semibold opacity-75">
                            {isFlipped ? 'Answer' : `Flashcard ${idx + 1}`}
                          </div>
                          <div className="text-sm font-semibold mt-2 leading-relaxed">
                            {isFlipped ? fc.back : fc.front}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Multilingual AI Translation preserving formulas */}
                <section className="p-5 rounded-2xl bg-[#F5F8FC] border border-[#E2E8F0]">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h3 className="text-base font-bold text-[#142B4A] flex items-center gap-2">
                        <Languages className="w-4 h-4 text-[#0F9D9A]" />
                        Translate Chapter Summary (Preserving Formulas)
                      </h3>
                      <p className="text-xs text-[#64748B] mt-0.5">
                        Available languages: {selectedChapter.availableLanguages.join(', ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <select
                        value={targetLang}
                        onChange={(e) => setTargetLang(e.target.value)}
                        className="px-3 py-2 rounded-xl border border-[#E2E8F0] bg-white text-xs font-medium text-[#172033]"
                      >
                        {SUPPORTED_LANGUAGES.map((l) => (
                          <option key={l.code} value={l.name}>{l.name} ({l.native})</option>
                        ))}
                      </select>
                      <button
                        type="button"
                        disabled={translating}
                        onClick={handleTranslateSummary}
                        className="px-4 py-2 rounded-xl bg-[#0F9D9A] hover:bg-[#0D8A87] disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
                      >
                        {translating ? 'Translating...' : 'Translate'}
                      </button>
                    </div>
                  </div>
                  {translatedSummary && (
                    <div className="mt-4 p-4 rounded-xl bg-white border border-[#E2E8F0] text-sm text-[#172033] whitespace-pre-wrap leading-relaxed">
                      <div className="text-xs font-semibold text-[#7C3AED] mb-2">
                        Machine-translated into {targetLang} by GyanSetu AI (scientific notation preserved)
                      </div>
                      {translatedSummary}
                    </div>
                  )}
                </section>

                {/* Glossary & References */}
                <section className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                  <div>
                    <h3 className="text-base font-bold text-[#142B4A] mb-2">Glossary</h3>
                    <dl className="space-y-2 text-sm">
                      {selectedChapter.glossary.map((g, i) => (
                        <div key={i}>
                          <dt className="font-semibold text-[#142B4A]">{g.word}</dt>
                          <dd className="text-xs text-[#64748B]">{g.definition}</dd>
                        </div>
                      ))}
                    </dl>
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#142B4A] mb-2">Official References</h3>
                    <ul className="space-y-2 text-sm">
                      {selectedChapter.references.map((ref, i) => (
                        <li key={i}>
                          <a
                            href={ref.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-[#2563EB] hover:underline"
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            {ref.label}
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                </section>
              </>
            )}
          </div>
        </article>
      </div>
    </div>
  );
};
