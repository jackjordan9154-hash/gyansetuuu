import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Globe, Languages, Sparkles, Volume2, VolumeX } from 'lucide-react';
import { SUPPORTED_LANGUAGES } from '../data/curriculum.ts';
import { useAuth } from '../contexts/AuthContext.tsx';

const DESK_IMG = '/src/assets/images/feature_language_library_1797342049611.jpg';

const SAMPLE_SNIPPETS = [
  {
    label: 'Physics — Ohm’s Law',
    subject: 'Physics',
    text: 'Ohm’s Law states that at constant temperature, the electric current I flowing through a metallic conductor is directly proportional to the potential difference V across its ends: V = I × R, where R is resistance measured in Ohms (Ω).',
  },
  {
    label: 'Chemistry — Neutralisation',
    subject: 'Chemistry',
    text: 'When an acid reacts with a base, salt and water are formed in a neutralisation reaction. Example: HCl + NaOH → NaCl + H₂O.',
  },
  {
    label: 'Mathematics — Quadratic Roots',
    subject: 'Mathematics',
    text: 'For any quadratic equation ax² + bx + c = 0 (a ≠ 0), the discriminant D = b² - 4ac determines whether the equation has two distinct real roots (D > 0), two equal real roots (D = 0), or no real roots (D < 0).',
  },
];

export const LanguageHubPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { preferredLanguage, setPreferredLanguage } = useAuth();
  const [selectedLang, setSelectedLang] = useState(
    searchParams.get('lang') || preferredLanguage || 'Hindi',
  );
  const [sourceText, setSourceText] = useState(SAMPLE_SNIPPETS[0].text);
  const [subject, setSubject] = useState('Physics');
  const [translated, setTranslated] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [speaking, setSpeaking] = useState(false);

  const handleSelectLanguage = (langName: string) => {
    setSelectedLang(langName);
    setPreferredLanguage(langName);
  };

  const handleTranslate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sourceText.trim()) return;
    setLoading(true);
    setError('');
    try {
      const res = await fetch('/api/ai/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: sourceText,
          targetLanguage: selectedLang,
          subject,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Translation failed.');
      setTranslated(data.translatedText);
      setNotice(data.notice || 'Machine-translated by GyanSetu AI.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to translate right now.');
    } finally {
      setLoading(false);
    }
  };

  const toggleSpeak = () => {
    if (!('speechSynthesis' in window)) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const textToRead = translated || sourceText;
    const utter = new SpeechSynthesisUtterance(textToRead);
    const meta = SUPPORTED_LANGUAGES.find((l) => l.name === (translated ? selectedLang : 'English'));
    utter.lang = meta?.speechLang || 'en-IN';
    utter.onend = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-10">
      {/* Header Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 flex flex-col justify-center">
          <div className="text-xs font-semibold text-[#0F9D9A]">GyanSetu Language Hub · 13 Indian Languages</div>
          <h1 className="text-[30px] sm:text-[38px] font-bold text-[#142B4A] mt-1">
            Learn Concepts in Your Mother Tongue
          </h1>
          <p className="text-sm sm:text-base text-[#64748B] mt-2 leading-relaxed">
            Translate study notes and explanations across 13 Indian languages while preserving mathematical equations, chemical formulas, and SI units. Listen with built-in audio learning and captions.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link
              to="/ai"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7C3AED] text-white text-xs font-semibold hover:bg-[#6D28D9]"
            >
              <Sparkles className="w-4 h-4" />
              Open Multilingual AI Tutor
            </Link>
            <Link
              to="/notes"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white border border-[#E2E8F0] text-[#142B4A] text-xs font-semibold hover:border-[#2563EB]"
            >
              <Globe className="w-4 h-4 text-[#2563EB]" />
              Filter Notes by Language
            </Link>
          </div>
        </div>
        <div className="lg:col-span-5">
          <div className="h-full min-h-[220px] rounded-2xl overflow-hidden border border-[#E2E8F0] bg-[#142B4A]">
            <img
              src={DESK_IMG}
              alt="Sunlit Indian student study desk with open notebooks, fountain pen, and study tablet"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      </div>

      {/* 13 Languages Grid */}
      <section>
        <h2 className="text-xl font-bold text-[#142B4A] mb-3">
          Select Your Preferred Learning Language (Current: {selectedLang})
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3">
          {SUPPORTED_LANGUAGES.map((lang) => {
            const active = selectedLang === lang.name;
            return (
              <button
                key={lang.code}
                type="button"
                onClick={() => handleSelectLanguage(lang.name)}
                className={`p-4 rounded-2xl border text-left transition-all ${
                  active
                    ? 'bg-[#142B4A] text-white border-[#142B4A]'
                    : 'bg-white text-[#142B4A] border-[#E2E8F0] hover:border-[#0F9D9A]'
                }`}
              >
                <div className="text-lg font-bold">{lang.native}</div>
                <div className={`text-xs mt-0.5 ${active ? 'text-[#60A5FA]' : 'text-[#64748B]'}`}>
                  {lang.name} · {lang.region}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Notation-Preserving Academic Translator + Audio Captions */}
      <section className="bg-white rounded-2xl border border-[#E2E8F0] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-[#142B4A] flex items-center gap-2">
              <Languages className="w-5 h-5 text-[#0F9D9A]" />
              Academic Notes Translator &amp; Audio Reader
            </h2>
            <p className="text-xs text-[#64748B] mt-1">
              Preserves mathematical formulas, chemical symbols, and SI units while translating prose clearly.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {SAMPLE_SNIPPETS.map((s) => (
              <button
                key={s.label}
                type="button"
                onClick={() => {
                  setSourceText(s.text);
                  setSubject(s.subject);
                  setTranslated('');
                }}
                className="px-3 py-1.5 rounded-lg bg-[#F5F8FC] border border-[#E2E8F0] text-xs font-medium text-[#142B4A] hover:border-[#0F9D9A]"
              >
                {s.label}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleTranslate} className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-3">
            <label className="block text-xs font-semibold text-[#64748B]">
              Source Study Note / Concept (English or Indian language)
            </label>
            <textarea
              rows={6}
              value={sourceText}
              onChange={(e) => setSourceText(e.target.value)}
              className="w-full p-4 rounded-xl border border-[#E2E8F0] text-sm leading-relaxed focus:outline-none focus:border-[#0F9D9A]"
            />
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-[#64748B]">Target: <strong className="text-[#142B4A]">{selectedLang}</strong></span>
              <button
                type="submit"
                disabled={loading}
                className="px-5 py-2.5 rounded-xl bg-[#0F9D9A] hover:bg-[#0D8A87] disabled:opacity-50 text-white text-xs font-semibold"
              >
                {loading ? 'Translating...' : `Translate to ${selectedLang}`}
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#64748B]">
                Translated Explanation &amp; Audio Captions
              </span>
              <button
                type="button"
                onClick={toggleSpeak}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#F5F8FC] border border-[#E2E8F0] text-xs font-semibold text-[#142B4A]"
              >
                {speaking ? <VolumeX className="w-3.5 h-3.5 text-[#DC2626]" /> : <Volume2 className="w-3.5 h-3.5 text-[#0F9D9A]" />}
                {speaking ? 'Stop Audio' : 'Listen with Audio'}
              </button>
            </div>
            <div className="min-h-[164px] p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] text-sm text-[#172033] whitespace-pre-wrap leading-relaxed">
              {error ? (
                <span className="text-[#DC2626]">{error}</span>
              ) : translated ? (
                translated
              ) : (
                <span className="text-[#64748B]">
                  Click “Translate to {selectedLang}” to generate a formula-safe academic translation with audio playback.
                </span>
              )}
            </div>
            {notice && (
              <div className="text-[11px] font-medium text-[#7C3AED]">{notice}</div>
            )}
          </div>
        </form>
      </section>
    </div>
  );
};
