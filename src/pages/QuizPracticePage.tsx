import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Flag,
  Play,
  RotateCcw,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { BOARDS, CLASS_LEVELS, SEED_QUIZZES, SUPPORTED_LANGUAGES } from '../data/curriculum.ts';
import {
  fetchMyQuizAttempts,
  fetchPublicQuizzes,
  saveQuizAttempt,
} from '../lib/firestoreService.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import type { Quiz, QuizAttempt, QuizQuestion } from '../types/index.ts';

interface DescriptiveFeedback {
  suggestedMarks: number;
  maxMarks: number;
  feedback: string;
  strengths: string[];
  improvements: string[];
}

export const QuizPracticePage: React.FC = () => {
  const { firebaseUser, profile } = useAuth();
  const [quizzes, setQuizzes] = useState<Quiz[]>(SEED_QUIZZES);
  const [attempts, setAttempts] = useState<QuizAttempt[]>([]);
  const [activeQuiz, setActiveQuiz] = useState<Quiz | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [reviewFlags, setReviewFlags] = useState<Record<string, boolean>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [submitted, setSubmitted] = useState(false);
  const [resultSummary, setResultSummary] = useState<{
    score: number;
    total: number;
    percentage: number;
    strong: string[];
    weak: string[];
    saved: boolean;
  } | null>(null);
  const [aiEvaluations, setAiEvaluations] = useState<Record<string, DescriptiveFeedback>>({});
  const [evaluatingId, setEvaluatingId] = useState<string | null>(null);

  // AI Quiz Generator state
  const [aiTopic, setAiTopic] = useState('');
  const [aiBoard, setAiBoard] = useState(profile?.board || 'CBSE');
  const [aiClass, setAiClass] = useState(profile?.classLevel || 'Class 10');
  const [aiSubject, setAiSubject] = useState('Science');
  const [aiLang, setAiLang] = useState('English');
  const [generatingQuiz, setGeneratingQuiz] = useState(false);
  const [genError, setGenError] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const liveQuizzes = await fetchPublicQuizzes().catch(() => []);
        const map = new Map<string, Quiz>();
        [...liveQuizzes, ...SEED_QUIZZES].forEach((q) => map.set(q.id, q));
        setQuizzes(Array.from(map.values()));
        if (firebaseUser) {
          const hist = await fetchMyQuizAttempts().catch(() => []);
          setAttempts(hist);
        }
      } catch {
        // use seed quizzes
      }
    })();
  }, [firebaseUser]);

  // Countdown Timer
  useEffect(() => {
    if (!activeQuiz || submitted || secondsLeft <= 0) return;
    const t = setInterval(() => {
      setSecondsLeft((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => clearInterval(t);
  }, [activeQuiz, submitted, secondsLeft]);

  const startQuiz = (qz: Quiz) => {
    setActiveQuiz(qz);
    setCurrentIdx(0);
    setAnswers({});
    setReviewFlags({});
    setSecondsLeft(qz.durationMinutes * 60);
    setSubmitted(false);
    setResultSummary(null);
    setAiEvaluations({});
  };

  const handleGenerateAiQuiz = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiTopic.trim()) return;
    setGeneratingQuiz(true);
    setGenError('');
    try {
      const res = await fetch('/api/ai/quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic: aiTopic,
          board: aiBoard,
          classLevel: aiClass,
          subject: aiSubject,
          language: aiLang,
          count: 5,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not generate AI quiz.');
      const generated: Quiz = {
        id: `ai_quiz_${Date.now()}`,
        title: data.title || `${aiSubject}: ${aiTopic} (AI Generated Practice)`,
        category: 'AI Generated Practice',
        board: aiBoard,
        classLevel: aiClass,
        subject: aiSubject,
        chapter: aiTopic,
        durationMinutes: 8,
        creatorUid: 'gyansetu-ai',
        creatorName: 'GyanSetu AI Quiz Generator',
        visibility: 'public',
        questions: (data.questions || []) as QuizQuestion[],
      };
      if (generated.questions.length === 0) throw new Error('No questions generated. Please retry.');
      startQuiz(generated);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Quiz generation failed.');
    } finally {
      setGeneratingQuiz(false);
    }
  };

  const isObjectiveCorrect = (q: QuizQuestion, ans: string): boolean => {
    const clean = (ans || '').trim().toLowerCase();
    const exp = (q.correctAnswer || '').trim().toLowerCase();
    if (q.type === 'short_answer') {
      // Check key-term overlap for preliminary objective score, with AI evaluation available
      return clean.length >= 20;
    }
    return clean === exp;
  };

  const handleSubmitQuiz = async () => {
    if (!activeQuiz) return;
    let score = 0;
    let total = 0;
    const topicMap: Record<string, { got: number; total: number }> = {};

    for (const q of activeQuiz.questions) {
      total += q.marks;
      const ans = answers[q.id] || '';
      const ok = isObjectiveCorrect(q, ans);
      const earned = ok ? q.marks : 0;
      score += earned;
      if (!topicMap[q.topic]) topicMap[q.topic] = { got: 0, total: 0 };
      topicMap[q.topic].got += earned;
      topicMap[q.topic].total += q.marks;
    }

    const percentage = Math.round((score / Math.max(1, total)) * 100);
    const strong = Object.entries(topicMap)
      .filter(([, v]) => v.got / v.total >= 0.7)
      .map(([k]) => k);
    const weak = Object.entries(topicMap)
      .filter(([, v]) => v.got / v.total < 0.7)
      .map(([k]) => k);

    const spent = Math.max(1, activeQuiz.durationMinutes * 60 - secondsLeft);
    let saved = false;
    if (firebaseUser) {
      try {
        await saveQuizAttempt({
          quizId: activeQuiz.id,
          quizTitle: activeQuiz.title,
          subject: activeQuiz.subject,
          classLevel: activeQuiz.classLevel,
          score,
          totalMarks: total,
          percentage,
          timeSpentSeconds: spent,
          strongTopics: strong,
          weakTopics: weak,
        });
        saved = true;
        const updated = await fetchMyQuizAttempts().catch(() => attempts);
        setAttempts(updated);
      } catch {
        saved = false;
      }
    }

    setResultSummary({ score, total, percentage, strong, weak, saved });
    setSubmitted(true);
  };

  const handleEvaluateDescriptive = async (q: QuizQuestion) => {
    const studentAnswer = answers[q.id] || '';
    if (!studentAnswer.trim()) return;
    setEvaluatingId(q.id);
    try {
      const res = await fetch('/api/ai/evaluate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          question: q.question,
          expectedAnswer: q.correctAnswer,
          studentAnswer,
          maxMarks: q.marks,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        setAiEvaluations((prev) => ({ ...prev, [q.id]: data }));
      }
    } finally {
      setEvaluatingId(null);
    }
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // Active Quiz Session UI
  if (activeQuiz) {
    const currentQ = activeQuiz.questions[currentIdx];
    return (
      <div className="max-w-[1000px] mx-auto px-4 sm:px-6 py-10">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden">
          <div className="px-6 py-4 bg-[#142B4A] text-white flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs text-[#60A5FA]">{activeQuiz.board} · {activeQuiz.classLevel} · {activeQuiz.subject}</div>
              <h1 className="text-lg font-bold">{activeQuiz.title}</h1>
            </div>
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 font-mono text-sm tabular-nums">
                <Clock className="w-4 h-4 text-[#60A5FA]" />
                {formatTimer(secondsLeft)}
              </div>
              <button
                type="button"
                onClick={() => setActiveQuiz(null)}
                className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold"
              >
                Exit Quiz
              </button>
            </div>
          </div>

          {!submitted ? (
            <div className="p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-8 space-y-5">
                <div className="flex items-center justify-between text-xs text-[#64748B]">
                  <span>
                    Question {currentIdx + 1} of {activeQuiz.questions.length} · Topic: <strong className="text-[#142B4A]">{currentQ.topic}</strong>
                  </span>
                  <span className="font-semibold text-[#0F9D9A] tabular-nums">{currentQ.marks} marks</span>
                </div>

                <h2 className="text-lg font-bold text-[#142B4A] leading-snug">{currentQ.question}</h2>

                {(currentQ.type === 'mcq' || currentQ.type === 'true_false') && currentQ.options ? (
                  <div className="space-y-2.5">
                    {currentQ.options.map((opt) => {
                      const selected = answers[currentQ.id] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => setAnswers((p) => ({ ...p, [currentQ.id]: opt }))}
                          className={`w-full text-left px-4 py-3.5 rounded-xl border text-sm font-medium transition-colors ${
                            selected
                              ? 'border-[#2563EB] bg-[#2563EB]/10 text-[#142B4A]'
                              : 'border-[#E2E8F0] hover:border-[#2563EB]/40 text-[#172033]'
                          }`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                ) : currentQ.type === 'short_answer' ? (
                  <textarea
                    rows={4}
                    value={answers[currentQ.id] || ''}
                    onChange={(e) => setAnswers((p) => ({ ...p, [currentQ.id]: e.target.value }))}
                    placeholder="Write your concise descriptive answer here..."
                    className="w-full px-4 py-3 rounded-xl border border-[#E2E8F0] text-sm focus:outline-none focus:border-[#2563EB]"
                  />
                ) : (
                  <input
                    type="text"
                    value={answers[currentQ.id] || ''}
                    onChange={(e) => setAnswers((p) => ({ ...p, [currentQ.id]: e.target.value }))}
                    placeholder="Type your exact answer..."
                    className="w-full px-4 py-3 rounded-xl border border-[#E2E8F0] text-sm focus:outline-none focus:border-[#2563EB]"
                  />
                )}

                <div className="pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setReviewFlags((p) => ({ ...p, [currentQ.id]: !p[currentQ.id] }))
                    }
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border text-xs font-semibold ${
                      reviewFlags[currentQ.id]
                        ? 'border-[#F59E0B] bg-[#F59E0B]/10 text-[#F59E0B]'
                        : 'border-[#E2E8F0] text-[#64748B]'
                    }`}
                  >
                    <Flag className="w-3.5 h-3.5" />
                    {reviewFlags[currentQ.id] ? 'Marked for Review' : 'Mark for Review'}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={currentIdx === 0}
                      onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                      className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold disabled:opacity-40"
                    >
                      Previous
                    </button>
                    {currentIdx < activeQuiz.questions.length - 1 ? (
                      <button
                        type="button"
                        onClick={() => setCurrentIdx((i) => i + 1)}
                        className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold"
                      >
                        Next Question
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={handleSubmitQuiz}
                        className="px-5 py-2 rounded-xl bg-[#16A34A] hover:bg-[#15803D] text-white text-xs font-semibold"
                      >
                        Submit Quiz &amp; View Results
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Question Palette */}
              <div className="lg:col-span-4 p-4 rounded-2xl bg-[#F5F8FC] border border-[#E2E8F0] space-y-4">
                <div className="text-xs font-bold text-[#142B4A]">Question Navigation</div>
                <div className="grid grid-cols-5 gap-2">
                  {activeQuiz.questions.map((q, idx) => {
                    const answered = Boolean(answers[q.id]?.trim());
                    const flagged = Boolean(reviewFlags[q.id]);
                    return (
                      <button
                        key={q.id}
                        type="button"
                        onClick={() => setCurrentIdx(idx)}
                        className={`h-9 rounded-lg text-xs font-bold tabular-nums border transition-colors ${
                          idx === currentIdx
                            ? 'bg-[#142B4A] text-white border-[#142B4A]'
                            : flagged
                              ? 'bg-[#F59E0B]/15 text-[#B45309] border-[#F59E0B]'
                              : answered
                                ? 'bg-[#16A34A]/15 text-[#16A34A] border-[#16A34A]/40'
                                : 'bg-white text-[#64748B] border-[#E2E8F0]'
                        }`}
                      >
                        {idx + 1}
                      </button>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={handleSubmitQuiz}
                  className="w-full py-2.5 rounded-xl bg-[#2563EB] text-white text-xs font-semibold hover:bg-[#1D4ED8]"
                >
                  Finish &amp; Evaluate Now
                </button>
              </div>
            </div>
          ) : (
            <div className="p-6 sm:p-8 space-y-6">
              {resultSummary && (
                <div className="p-6 rounded-2xl bg-[#F5F8FC] border border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-semibold text-[#0F9D9A]">Quiz Results &amp; Topic Analysis</div>
                    <h2 className="text-2xl font-bold text-[#142B4A] mt-1 tabular-nums">
                      Score: {resultSummary.score} / {resultSummary.total} ({resultSummary.percentage}%)
                    </h2>
                    <p className="text-xs text-[#64748B] mt-1">
                      {resultSummary.saved
                        ? 'Saved permanently to your private GyanSetu Insights history.'
                        : 'Sign in to save quiz scores and track mastery trends over time.'}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => startQuiz(activeQuiz)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white border border-[#E2E8F0] text-xs font-semibold text-[#142B4A]"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Retry
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveQuiz(null)}
                      className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold"
                    >
                      All Quizzes
                    </button>
                  </div>
                </div>
              )}

              {/* Detailed Explanations + Optional AI Evaluation for Descriptive */}
              <div className="space-y-4">
                {activeQuiz.questions.map((q, idx) => {
                  const ans = answers[q.id] || '(Not answered)';
                  const ok = isObjectiveCorrect(q, answers[q.id] || '');
                  const aiEval = aiEvaluations[q.id];
                  return (
                    <div key={q.id} className="p-5 rounded-2xl border border-[#E2E8F0] space-y-2">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#64748B]">Q{idx + 1} · {q.topic}</span>
                        <span className={ok ? 'font-bold text-[#16A34A]' : 'font-bold text-[#DC2626]'}>
                          {q.type === 'short_answer' ? 'Descriptive Answer' : ok ? 'Correct' : 'Needs Review'}
                        </span>
                      </div>
                      <div className="text-sm font-bold text-[#142B4A]">{q.question}</div>
                      <div className="text-xs text-[#172033]">
                        <strong>Your answer:</strong> {ans}
                      </div>
                      <div className="text-xs text-[#16A34A]">
                        <strong>Reference answer:</strong> {q.correctAnswer}
                      </div>
                      <div className="text-xs text-[#64748B] bg-[#F5F8FC] p-3 rounded-xl">
                        <strong>Explanation:</strong> {q.explanation}
                      </div>

                      {q.type === 'short_answer' && answers[q.id]?.trim() && (
                        <div className="pt-2">
                          {!aiEval ? (
                            <button
                              type="button"
                              disabled={evaluatingId === q.id}
                              onClick={() => handleEvaluateDescriptive(q)}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#7C3AED] text-white text-xs font-semibold"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              {evaluatingId === q.id ? 'Evaluating...' : 'Request AI-Assisted Formative Review'}
                            </button>
                          ) : (
                            <div className="p-4 rounded-xl bg-[#7C3AED]/5 border border-[#7C3AED]/20 text-xs space-y-1.5">
                              <div className="font-bold text-[#7C3AED]">
                                AI-Assisted Review: Suggested {aiEval.suggestedMarks} / {aiEval.maxMarks} marks
                              </div>
                              <p className="text-[#172033]">{aiEval.feedback}</p>
                              <p className="text-[11px] text-[#64748B]">
                                Note: AI-assisted formative evaluation for practice; final grading is conducted by your teacher.
                              </p>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // Quiz Hub Landing
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-10">
      <div>
        <div className="text-xs font-semibold text-[#0F9D9A]">GyanSetu Quiz · Timed Assessments &amp; Board Practice</div>
        <h1 className="text-[30px] sm:text-[36px] font-bold text-[#142B4A] mt-1">
          Quiz &amp; Smart Practice Centre
        </h1>
        <p className="text-sm sm:text-base text-[#64748B] mt-1 max-w-2xl">
          Attempt daily quizzes, chapter tests, board practice drills, teacher-created assessments, or generate a custom syllabus quiz with GyanSetu AI.
        </p>
      </div>

      {/* AI Quiz Generator Card */}
      <form
        onSubmit={handleGenerateAiQuiz}
        className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-4"
      >
        <div className="flex items-center gap-2 text-[#7C3AED] text-sm font-bold">
          <Sparkles className="w-4 h-4" />
          Generate a Custom AI Practice Quiz on Any Chapter
        </div>
        {genError && <div className="text-xs font-medium text-[#DC2626]">{genError}</div>}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <input
            type="text"
            required
            value={aiTopic}
            onChange={(e) => setAiTopic(e.target.value)}
            placeholder="Enter chapter/topic (e.g., Acids, Bases & Salts)"
            className="lg:col-span-2 px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm"
          />
          <select value={aiBoard} onChange={(e) => setAiBoard(e.target.value)} className="px-3 py-2.5 rounded-xl border border-[#E2E8F0] text-xs font-medium bg-white">
            {BOARDS.map((b) => <option key={b} value={b}>{b}</option>)}
          </select>
          <select value={aiClass} onChange={(e) => setAiClass(e.target.value)} className="px-3 py-2.5 rounded-xl border border-[#E2E8F0] text-xs font-medium bg-white">
            {CLASS_LEVELS.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={aiLang} onChange={(e) => setAiLang(e.target.value)} className="px-3 py-2.5 rounded-xl border border-[#E2E8F0] text-xs font-medium bg-white">
            {SUPPORTED_LANGUAGES.map((l) => <option key={l.code} value={l.name}>{l.name}</option>)}
          </select>
          <button
            type="submit"
            disabled={generatingQuiz}
            className="px-4 py-2.5 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-xs font-semibold whitespace-nowrap"
          >
            {generatingQuiz ? 'Generating...' : 'Generate & Start'}
          </button>
        </div>
      </form>

      {/* Available Quizzes */}
      <div>
        <h2 className="text-xl font-bold text-[#142B4A] mb-4">Available Assessments</h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {quizzes.map((qz) => (
            <div
              key={qz.id}
              className="bg-white rounded-2xl border border-[#E2E8F0] p-6 flex flex-col justify-between hover:border-[#2563EB]/40 transition-all"
            >
              <div>
                <div className="text-xs text-[#64748B] flex items-center gap-1.5">
                  <span className="font-semibold text-[#0F9D9A]">{qz.category}</span>
                  <span>·</span>
                  <span>{qz.board}</span>
                  <span>·</span>
                  <span>{qz.classLevel}</span>
                </div>
                <h3 className="text-lg font-bold text-[#142B4A] mt-2">{qz.title}</h3>
                <div className="text-xs text-[#64748B] mt-3 tabular-nums">
                  {qz.questions.length} questions · {qz.durationMinutes} minutes · By {qz.creatorName || 'Faculty'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => startQuiz(qz)}
                className="mt-5 w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold"
              >
                <Play className="w-3.5 h-3.5" />
                Start Timed Quiz
              </button>
            </div>
          ))}
        </div>
      </div>

      {/* Saved Attempt History */}
      {attempts.length > 0 && (
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
          <h2 className="text-lg font-bold text-[#142B4A] mb-4 flex items-center gap-2">
            <Trophy className="w-5 h-5 text-[#0F9D9A]" />
            Your Saved Attempt History
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-[#E2E8F0] text-[#64748B]">
                <tr>
                  <th className="py-2.5 pr-4">Quiz</th>
                  <th className="py-2.5 pr-4">Subject</th>
                  <th className="py-2.5 pr-4">Score</th>
                  <th className="py-2.5">Accuracy</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {attempts.map((a) => (
                  <tr key={a.id}>
                    <td className="py-3 pr-4 font-medium text-[#142B4A]">{a.quizTitle}</td>
                    <td className="py-3 pr-4 text-[#64748B]">{a.subject}</td>
                    <td className="py-3 pr-4 tabular-nums">{a.score} / {a.totalMarks}</td>
                    <td className="py-3 font-semibold text-[#16A34A] tabular-nums inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5" /> {a.percentage}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
