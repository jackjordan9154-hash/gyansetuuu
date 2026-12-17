import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import {
  AlertCircle,
  BookOpen,
  FileUp,
  Send,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { BOARDS, CLASS_LEVELS, SUPPORTED_LANGUAGES } from '../data/curriculum.ts';
import { useAuth } from '../contexts/AuthContext.tsx';

const AI_TOOLS = [
  { id: 'ask', label: 'Ask Anything' },
  { id: 'doubt', label: 'Doubt Solver' },
  { id: 'simple', label: 'Explain Simply' },
  { id: 'detail', label: 'Explain in Detail' },
  { id: 'advanced', label: 'Advanced Explanation' },
  { id: 'notes', label: 'AI Notes Generator' },
  { id: 'summary', label: 'AI Summary' },
  { id: 'flashcards', label: 'AI Flashcards' },
  { id: 'math', label: 'Step-by-Step Math Helper' },
  { id: 'language', label: 'AI Language Assistant' },
  { id: 'textbook', label: 'Ask Your Textbook' },
  { id: 'recommend', label: 'AI Study Recommendations' },
  { id: 'teacher_prep', label: 'Teacher Lesson Prep' },
];

interface Message {
  role: 'user' | 'assistant';
  text: string;
  mode?: string;
  disclaimer?: string;
}

export const AiTutorPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialTopic = searchParams.get('topic') || '';
  const { profile, preferredLanguage } = useAuth();

  const [mode, setMode] = useState<string>('doubt');
  const [board, setBoard] = useState<string>(profile?.board || 'CBSE');
  const [classLevel, setClassLevel] = useState<string>(profile?.classLevel || 'Class 10');
  const [subject, setSubject] = useState<string>('Science');
  const [language, setLanguage] = useState<string>(preferredLanguage || 'English');
  const [prompt, setPrompt] = useState<string>(
    initialTopic ? `Help me understand ${initialTopic} with key concepts and a solved example.` : '',
  );
  const [attachment, setAttachment] = useState<{ name: string; mimeType: string; data: string } | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [speakingIdx, setSpeakingIdx] = useState<number | null>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setError('Attachment must be under 5 MB (PNG, JPG, WEBP, PDF, or TXT).');
      return;
    }
    setError('');
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAttachment({
          name: file.name,
          mimeType: file.type || 'text/plain',
          data: reader.result,
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() || loading) return;
    const userPrompt = prompt.trim();
    setError('');
    setMessages((prev) => [...prev, { role: 'user', text: userPrompt, mode }]);
    setPrompt('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/assist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: userPrompt,
          mode,
          board,
          classLevel,
          subject,
          language,
          fileData: attachment?.data,
          mimeType: attachment?.mimeType,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI request failed.');
      setMessages((prev) => [
        ...prev,
        {
          role: 'assistant',
          text: data.answer,
          mode,
          disclaimer: data.disclaimer,
        },
      ]);
      setAttachment(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach GyanSetu AI.');
    } finally {
      setLoading(false);
    }
  };

  const toggleSpeech = (idx: number, text: string) => {
    if (!('speechSynthesis' in window)) return;
    if (speakingIdx === idx) {
      window.speechSynthesis.cancel();
      setSpeakingIdx(null);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text.replace(/[#*`]/g, ''));
    const langObj = SUPPORTED_LANGUAGES.find((l) => l.name === language);
    utter.lang = langObj?.speechLang || 'en-IN';
    utter.onend = () => setSpeakingIdx(null);
    setSpeakingIdx(idx);
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <div className="text-xs font-semibold text-[#7C3AED] flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5" />
          GyanSetu AI · Syllabus-Aligned Learning Assistant
        </div>
        <h1 className="text-[30px] sm:text-[36px] font-bold text-[#142B4A] mt-1">
          Ask Doubts, Solve Math &amp; Generate Revision Notes
        </h1>
        <p className="text-sm sm:text-base text-[#64748B] mt-1 max-w-2xl">
          Choose your learning mode, class, board, and Indian language. Upload a question image or study document for multimodal step-by-step guidance.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Control Rail */}
        <aside className="lg:col-span-4 space-y-5">
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 space-y-3.5">
            <h2 className="text-sm font-bold text-[#142B4A]">Curriculum Context</h2>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-[#64748B] mb-1">Board</label>
                <select value={board} onChange={(e) => setBoard(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium bg-white">
                  {BOARDS.map((b) => <option key={b} value={b}>{b}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#64748B] mb-1">Class</label>
                <select value={classLevel} onChange={(e) => setClassLevel(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium bg-white">
                  {CLASS_LEVELS.map((c) => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#64748B] mb-1">Subject</label>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium"
                placeholder="Physics, Mathematics, History..."
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#64748B] mb-1">Response Language</label>
              <select value={language} onChange={(e) => setLanguage(e.target.value)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-xs font-medium bg-white">
                {SUPPORTED_LANGUAGES.map((l) => (
                  <option key={l.code} value={l.name}>{l.name} ({l.native})</option>
                ))}
              </select>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5">
            <h2 className="text-sm font-bold text-[#142B4A] mb-3">13 AI Learning Modes</h2>
            <div className="grid grid-cols-1 gap-1.5">
              {AI_TOOLS.map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setMode(tool.id)}
                  className={`text-left px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    mode === tool.id
                      ? 'bg-[#7C3AED] text-white'
                      : 'text-[#172033] hover:bg-[#F5F8FC]'
                  }`}
                >
                  {tool.label}
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Right Interactive AI Workspace */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-[#E2E8F0] flex flex-col min-h-[600px] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E2E8F0] bg-[#F5F8FC]/60 flex items-center justify-between">
            <div className="text-xs text-[#64748B]">
              Active Mode: <strong className="text-[#7C3AED]">{AI_TOOLS.find((t) => t.id === mode)?.label}</strong> · {board} · {classLevel} · {language}
            </div>
            <span className="text-xs font-medium text-[#64748B]">AI-Assisted Study</span>
          </div>

          {/* Conversation Output */}
          <div className="flex-1 p-6 space-y-5 overflow-y-auto max-h-[540px]">
            {messages.length === 0 ? (
              <div className="py-10 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-[#7C3AED]/10 text-[#7C3AED] flex items-center justify-center mx-auto">
                  <Sparkles className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#142B4A]">Ready to Help You Learn</h3>
                  <p className="text-sm text-[#64748B] mt-1 max-w-md mx-auto">
                    Ask a syllabus doubt, paste a math equation, upload a question photo, or request revision flashcards in any of 13 Indian languages.
                  </p>
                </div>
                <div className="flex flex-wrap justify-center gap-2 pt-2">
                  {[
                    'Explain Ohm’s Law with an everyday Indian home circuit example',
                    'Solve 2x² - 7x + 3 = 0 step by step',
                    'Create 6 revision flashcards on Photosynthesis for Class 7',
                    'Explain Newton’s Third Law in Hindi preserving formulas',
                  ].map((sample) => (
                    <button
                      key={sample}
                      type="button"
                      onClick={() => setPrompt(sample)}
                      className="text-xs px-3.5 py-2 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] hover:border-[#7C3AED] text-[#142B4A] transition-colors"
                    >
                      {sample}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg, idx) => (
                <div key={idx} className={msg.role === 'user' ? 'flex justify-end' : 'flex justify-start'}>
                  <div
                    className={`max-w-[90%] rounded-2xl p-4 sm:p-5 ${
                      msg.role === 'user'
                        ? 'bg-[#2563EB] text-white text-sm'
                        : 'bg-[#F5F8FC] border border-[#E2E8F0] text-[#172033] text-sm'
                    }`}
                  >
                    {msg.role === 'assistant' && (
                      <div className="flex items-center justify-between gap-3 mb-2 pb-2 border-b border-[#E2E8F0]">
                        <span className="text-xs font-bold text-[#7C3AED] flex items-center gap-1">
                          <Sparkles className="w-3.5 h-3.5" />
                          GyanSetu AI Explanation
                        </span>
                        <button
                          type="button"
                          onClick={() => toggleSpeech(idx, msg.text)}
                          className="inline-flex items-center gap-1 text-xs font-semibold text-[#0F9D9A] hover:underline"
                        >
                          {speakingIdx === idx ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                          {speakingIdx === idx ? 'Stop' : 'Read Aloud'}
                        </button>
                      </div>
                    )}
                    <div className="prose prose-sm max-w-none leading-relaxed">
                      {msg.role === 'assistant' ? <ReactMarkdown>{msg.text}</ReactMarkdown> : msg.text}
                    </div>
                    {msg.disclaimer && (
                      <div className="mt-3 pt-2.5 border-t border-[#E2E8F0] text-[11px] text-[#64748B] flex items-start gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 shrink-0 mt-0.5 text-[#0F9D9A]" />
                        <span>{msg.disclaimer}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}

            {loading && (
              <div className="p-4 rounded-2xl bg-[#F5F8FC] border border-[#E2E8F0] text-xs font-medium text-[#7C3AED] animate-pulse">
                GyanSetu AI is preparing your step-by-step explanation...
              </div>
            )}

            {error && (
              <div className="p-4 rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/30 text-xs font-medium text-[#DC2626] flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Input Composer */}
          <form onSubmit={handleAsk} className="p-4 border-t border-[#E2E8F0] bg-white space-y-3">
            {attachment && (
              <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#7C3AED]/10 text-xs font-medium text-[#7C3AED]">
                <span className="truncate">Attached: {attachment.name}</span>
                <button type="button" onClick={() => setAttachment(null)}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div className="flex items-end gap-2.5">
              <label
                className="p-3 rounded-xl border border-[#E2E8F0] text-[#64748B] hover:text-[#7C3AED] hover:border-[#7C3AED] cursor-pointer transition-colors shrink-0"
                title="Attach question image or PDF/TXT document"
              >
                <FileUp className="w-4 h-4" />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,application/pdf,text/plain"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>

              <textarea
                rows={2}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Ask a question, paste a problem, or request notes/flashcards..."
                className="flex-1 px-4 py-2.5 rounded-xl border border-[#E2E8F0] text-sm focus:outline-none focus:border-[#7C3AED] resize-none"
              />

              <button
                type="submit"
                disabled={loading || !prompt.trim()}
                className="inline-flex items-center gap-1.5 px-5 py-3 rounded-xl bg-[#7C3AED] hover:bg-[#6D28D9] disabled:opacity-50 text-white text-sm font-semibold transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
                Ask AI
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
