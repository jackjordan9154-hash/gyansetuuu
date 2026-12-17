import React, { useEffect, useState } from 'react';
import {
  Atom,
  Calculator,
  Calendar,
  Code2,
  FlaskConical,
  Plus,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import { SEED_PROJECTS } from '../data/curriculum.ts';
import { createSchoolProject, fetchSchoolProjects } from '../lib/firestoreService.ts';
import { useAuth } from '../contexts/AuthContext.tsx';
import type { SchoolProject } from '../types/index.ts';

const PH_SAMPLES = [
  { pH: 1, name: 'Gastric Acid / Battery Acid', type: 'Strong Acid' },
  { pH: 2, name: 'Lemon Juice', type: 'Acidic' },
  { pH: 4, name: 'Tomato Juice / Vinegar', type: 'Weak Acid' },
  { pH: 6, name: 'Fresh Milk', type: 'Slightly Acidic' },
  { pH: 7, name: 'Pure Distilled Water', type: 'Neutral' },
  { pH: 8, name: 'Baking Soda Solution', type: 'Weak Base' },
  { pH: 10, name: 'Milk of Magnesia', type: 'Basic / Alkaline' },
  { pH: 12, name: 'Soapy Water', type: 'Strong Base' },
  { pH: 14, name: 'Concentrated NaOH', type: 'Very Strong Base' },
];

export const ActivitiesLabsPage: React.FC = () => {
  const { firebaseUser, profile } = useAuth();
  const [projects, setProjects] = useState<SchoolProject[]>(SEED_PROJECTS);
  const [activeLab, setActiveLab] = useState<'optics' | 'quadratic' | 'ph' | 'coding'>('optics');
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCategory, setNewCategory] = useState('Science Exhibition');
  const [newDesc, setNewDesc] = useState('');
  const [newDate, setNewDate] = useState('2027-02-15');
  const [newClasses, setNewClasses] = useState('Classes 6–12');
  const [projMsg, setProjMsg] = useState('');

  // Lab 1: Ray Optics State (Concave Mirror)
  const [focalLength, setFocalLength] = useState(15); // cm (magnitude)
  const [objectDist, setObjectDist] = useState(30); // cm (magnitude, u = -objectDist)

  // Lab 2: Quadratic Explorer State
  const [quadA, setQuadA] = useState(1);
  const [quadB, setQuadB] = useState(-4);
  const [quadC, setQuadC] = useState(3);

  // Lab 3: Chemistry pH Explorer
  const [phVal, setPhVal] = useState(7);

  // Lab 4: Coding & Algorithm Stepper
  const [algoInput, setAlgoInput] = useState(12);
  const [algoType, setAlgoType] = useState<'fibonacci' | 'prime' | 'factorial'>('fibonacci');

  useEffect(() => {
    (async () => {
      const live = await fetchSchoolProjects().catch(() => []);
      const map = new Map<string, SchoolProject>();
      [...live, ...SEED_PROJECTS].forEach((p) => map.set(p.id, p));
      setProjects(Array.from(map.values()));
    })();
  }, []);

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser) {
      setProjMsg('Please sign in to host an inter-school activity.');
      return;
    }
    try {
      await createSchoolProject({
        title: newTitle,
        category: newCategory,
        description: newDesc,
        hostSchoolId: profile?.schoolId || 'independent',
        hostSchoolName: profile?.schoolName || 'GyanSetu Partner School',
        targetClasses: newClasses,
        eventDate: newDate,
        status: 'open',
      });
      setCreateOpen(false);
      setNewTitle('');
      setNewDesc('');
      const live = await fetchSchoolProjects().catch(() => []);
      const map = new Map<string, SchoolProject>();
      [...live, ...SEED_PROJECTS].forEach((p) => map.set(p.id, p));
      setProjects(Array.from(map.values()));
      setProjMsg('Inter-school activity published to the national board.');
    } catch (err) {
      setProjMsg(err instanceof Error ? err.message : 'Unable to create activity.');
    }
  };

  // Optics Calculations (1/v + 1/u = 1/f with u = -objectDist, f = -focalLength)
  const u = -objectDist;
  const f = -focalLength;
  const denom = 1 / f - 1 / u;
  const v = Math.abs(denom) < 0.0001 ? Infinity : 1 / denom;
  const magnification = Number.isFinite(v) ? -v / u : Infinity;
  const imageNature = !Number.isFinite(v)
    ? 'Image formed at infinity (parallel rays)'
    : v < 0
      ? 'Real and Inverted (in front of concave mirror)'
      : 'Virtual and Erect (behind concave mirror)';

  // Quadratic Calculations
  const disc = quadB * quadB - 4 * quadA * quadC;
  const vertexX = quadA !== 0 ? -quadB / (2 * quadA) : 0;
  const vertexY = quadA * vertexX * vertexX + quadB * vertexX + quadC;
  const rootsLabel =
    quadA === 0
      ? 'Not quadratic (a = 0)'
      : disc > 0
        ? `x₁ = ${((-quadB + Math.sqrt(disc)) / (2 * quadA)).toFixed(2)}, x₂ = ${((-quadB - Math.sqrt(disc)) / (2 * quadA)).toFixed(2)}`
        : disc === 0
          ? `Equal real root: x = ${(-quadB / (2 * quadA)).toFixed(2)}`
          : 'No real roots (D < 0)';

  const parabolaPath = (() => {
    const pts: string[] = [];
    for (let x = -8; x <= 8; x += 0.4) {
      const y = quadA * x * x + quadB * x + quadC;
      const sx = 200 + x * 22;
      const sy = 150 - y * 14;
      if (sy >= -40 && sy <= 340) {
        pts.push(`${pts.length === 0 ? 'M' : 'L'} ${sx.toFixed(1)} ${sy.toFixed(1)}`);
      }
    }
    return pts.join(' ');
  })();

  // pH helper
  const phColor =
    phVal <= 2 ? '#DC2626' : phVal <= 4 ? '#EA580C' : phVal <= 6 ? '#D97706' : phVal === 7 ? '#16A34A' : phVal <= 9 ? '#0F9D9A' : phVal <= 11 ? '#2563EB' : '#7C3AED';
  const phCategory = phVal < 7 ? 'ACIDIC (H⁺ dominant)' : phVal === 7 ? 'NEUTRAL (H⁺ = OH⁻)' : 'BASIC / ALKALINE (OH⁻ dominant)';
  const closestSample = PH_SAMPLES.reduce((best, cur) =>
    Math.abs(cur.pH - phVal) < Math.abs(best.pH - phVal) ? cur : best,
  );

  // Algorithm Playground output
  const algoSteps = (() => {
    const n = Math.min(Math.max(Math.floor(algoInput), 1), 20);
    if (algoType === 'fibonacci') {
      const seq = [0, 1];
      while (seq.length < n) seq.push(seq[seq.length - 1] + seq[seq.length - 2]);
      return {
        title: `First ${n} Fibonacci Numbers`,
        flowchart: ['Start', `Set a = 0, b = 1`, `Loop ${n} times: next = a + b`, 'Output Sequence', 'End'],
        result: seq.slice(0, n).join(', '),
      };
    }
    if (algoType === 'prime') {
      const primes: number[] = [];
      for (let num = 2; num <= n * 4 && primes.length < n; num++) {
        let isP = true;
        for (let d = 2; d * d <= num; d++) if (num % d === 0) isP = false;
        if (isP) primes.push(num);
      }
      return {
        title: `First ${n} Prime Numbers`,
        flowchart: ['Start', 'Test integer k = 2, 3, ...', 'Check divisibility up to √k', 'Collect primes', 'End'],
        result: primes.join(', '),
      };
    }
    let fact = 1;
    const steps: string[] = [];
    for (let i = 1; i <= Math.min(n, 12); i++) {
      fact *= i;
      steps.push(`${i}! = ${fact}`);
    }
    return {
      title: `Factorial Progression up to ${Math.min(n, 12)}!`,
      flowchart: ['Start', 'Set result = 1', `For i = 1 to ${Math.min(n, 12)}: result = result × i`, 'Print Factorial', 'End'],
      result: steps.join(' · '),
    };
  })();

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10 space-y-14">
      {/* SECTION 1: GYANSETU INTERACTIVE LABS */}
      <section id="labs" className="space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[#0F9D9A]">
              GyanSetu Labs · Clearly Identified Interactive Educational Simulations
            </div>
            <h1 className="text-[30px] sm:text-[36px] font-bold text-[#142B4A] mt-1">
              Virtual Science, Mathematics &amp; Coding Labs
            </h1>
            <p className="text-sm sm:text-base text-[#64748B] mt-1 max-w-2xl">
              Manipulate real physical and mathematical parameters below to see live cause-and-effect behaviour across Classes 6–12.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'optics', label: 'Physics: Ray Optics', icon: Atom },
              { id: 'quadratic', label: 'Maths: Parabola', icon: Calculator },
              { id: 'ph', label: 'Chemistry: pH Scale', icon: FlaskConical },
              { id: 'coding', label: 'Coding & Flowchart', icon: Code2 },
            ].map((tab) => {
              const Icon = tab.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveLab(tab.id as typeof activeLab)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                    activeLab === tab.id
                      ? 'bg-[#142B4A] text-white'
                      : 'bg-white border border-[#E2E8F0] text-[#142B4A] hover:border-[#0F9D9A]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Two-Zone Sandbox Stage */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {activeLab === 'optics' && (
            <>
              <div className="lg:col-span-8 bg-[#F5F8FC] rounded-xl border border-[#E2E8F0] p-4 flex flex-col justify-between">
                <div className="text-xs font-semibold text-[#64748B] flex justify-between">
                  <span>Interactive Simulation · Class 10 &amp; 12 Physics (Concave Mirror)</span>
                  <span className="font-mono text-[#142B4A]">1/v + 1/u = 1/f</span>
                </div>
                <svg viewBox="0 0 560 240" className="w-full h-56 my-2" role="img" aria-label="Concave mirror ray optics diagram">
                  {/* Principal Axis */}
                  <line x1="20" y1="120" x2="540" y2="120" stroke="#94A3B8" strokeWidth="1.5" strokeDasharray="4 4" />
                  {/* Concave Mirror Curve at x=420 */}
                  <path d="M 410 35 Q 438 120 410 205" fill="none" stroke="#142B4A" strokeWidth="4" />
                  {/* Focus F and Centre C */}
                  <circle cx={420 - focalLength * 5} cy="120" r="4" fill="#0F9D9A" />
                  <text x={420 - focalLength * 5 - 4} y="138" fontSize="11" fill="#0F9D9A" fontWeight="700">F</text>
                  <circle cx={420 - focalLength * 10} cy="120" r="4" fill="#142B4A" />
                  <text x={420 - focalLength * 10 - 4} y="138" fontSize="11" fill="#142B4A" fontWeight="700">C</text>
                  {/* Object Arrow */}
                  {(() => {
                    const objX = Math.max(40, 420 - objectDist * 5);
                    return (
                      <>
                        <line x1={objX} y1="120" x2={objX} y2="65" stroke="#2563EB" strokeWidth="3" />
                        <polygon points={`${objX},58 ${objX - 5},68 ${objX + 5},68`} fill="#2563EB" />
                        <text x={objX - 18} y="52" fontSize="11" fill="#2563EB" fontWeight="700">Object</text>
                        {/* Parallel ray to mirror and through focus */}
                        <line x1={objX} y1="65" x2="420" y2="65" stroke="#60A5FA" strokeWidth="1.5" />
                        <line x1="420" y1="65" x2={420 - focalLength * 5} y2="120" stroke="#0F9D9A" strokeWidth="1.5" />
                      </>
                    );
                  })()}
                  {/* Image Arrow */}
                  {Number.isFinite(v) && (() => {
                    const imgX = Math.min(520, Math.max(40, 420 + v * 5));
                    const imgH = Math.max(-75, Math.min(75, magnification * 55));
                    return (
                      <>
                        <line x1={imgX} y1="120" x2={imgX} y2={120 - imgH} stroke="#7C3AED" strokeWidth="3" strokeDasharray={v > 0 ? '4 2' : undefined} />
                        <text x={imgX - 16} y={v > 0 ? 120 - imgH - 8 : 120 - imgH + 14} fontSize="11" fill="#7C3AED" fontWeight="700">Image</text>
                      </>
                    );
                  })()}
                </svg>
                <div className="text-xs font-semibold text-[#142B4A] bg-white rounded-lg p-3 border border-[#E2E8F0]">
                  Result: {imageNature}
                </div>
              </div>

              <div className="lg:col-span-4 space-y-5 flex flex-col justify-between">
                <div className="space-y-4">
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-[#142B4A] mb-1">
                      <span>Focal Length (|f|)</span>
                      <span className="font-mono tabular-nums">{focalLength} cm</span>
                    </div>
                    <input type="range" min="8" max="28" value={focalLength} onChange={(e) => setFocalLength(Number(e.target.value))} className="w-full accent-[#0F9D9A]" />
                  </div>
                  <div>
                    <div className="flex justify-between text-xs font-semibold text-[#142B4A] mb-1">
                      <span>Object Distance (|u|)</span>
                      <span className="font-mono tabular-nums">{objectDist} cm</span>
                    </div>
                    <input type="range" min="5" max="65" value={objectDist} onChange={(e) => setObjectDist(Number(e.target.value))} className="w-full accent-[#2563EB]" />
                  </div>

                  <div className="p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] space-y-1.5 text-xs font-mono tabular-nums">
                    <div>u = {u} cm · f = {f} cm</div>
                    <div>v = {Number.isFinite(v) ? `${v.toFixed(1)} cm` : '∞ (Infinity)'}</div>
                    <div>Magnification m = {Number.isFinite(magnification) ? magnification.toFixed(2) : '∞'}</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => { setFocalLength(15); setObjectDist(30); }}
                  className="inline-flex items-center justify-center gap-1.5 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold text-[#142B4A] hover:bg-[#F5F8FC]"
                >
                  <RotateCcw className="w-3.5 h-3.5" /> Reset to C (u = 2f)
                </button>
              </div>
            </>
          )}

          {activeLab === 'quadratic' && (
            <>
              <div className="lg:col-span-8 bg-[#F5F8FC] rounded-xl border border-[#E2E8F0] p-4 flex flex-col justify-between">
                <div className="text-xs font-semibold text-[#64748B] flex justify-between">
                  <span>Interactive Simulation · Class 10 &amp; 11 Mathematics</span>
                  <span className="font-mono text-[#142B4A]">y = {quadA}x² {quadB >= 0 ? '+' : ''} {quadB}x {quadC >= 0 ? '+' : ''} {quadC}</span>
                </div>
                <svg viewBox="0 0 400 300" className="w-full h-60 my-2" role="img" aria-label="Quadratic parabola graph">
                  <line x1="0" y1="150" x2="400" y2="150" stroke="#94A3B8" strokeWidth="1.5" />
                  <line x1="200" y1="0" x2="200" y2="300" stroke="#94A3B8" strokeWidth="1.5" />
                  <path d={parabolaPath} fill="none" stroke="#2563EB" strokeWidth="3" />
                  <circle cx={200 + vertexX * 22} cy={150 - vertexY * 14} r="5" fill="#0F9D9A" />
                </svg>
                <div className="text-xs font-semibold text-[#142B4A] bg-white rounded-lg p-3 border border-[#E2E8F0] font-mono">
                  Discriminant D = {disc.toFixed(1)} · Roots: {rootsLabel}
                </div>
              </div>
              <div className="lg:col-span-4 space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1"><span>Coefficient a</span><span className="font-mono">{quadA}</span></div>
                  <input type="range" min="-3" max="3" step="0.5" value={quadA} onChange={(e) => setQuadA(Number(e.target.value))} className="w-full accent-[#2563EB]" />
                </div>
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1"><span>Coefficient b</span><span className="font-mono">{quadB}</span></div>
                  <input type="range" min="-8" max="8" step="1" value={quadB} onChange={(e) => setQuadB(Number(e.target.value))} className="w-full accent-[#0F9D9A]" />
                </div>
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1"><span>Constant c</span><span className="font-mono">{quadC}</span></div>
                  <input type="range" min="-8" max="8" step="1" value={quadC} onChange={(e) => setQuadC(Number(e.target.value))} className="w-full accent-[#7C3AED]" />
                </div>
                <div className="p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] text-xs space-y-1.5">
                  <div><strong>Vertex:</strong> ({vertexX.toFixed(2)}, {vertexY.toFixed(2)})</div>
                  <div><strong>Nature:</strong> {disc > 0 ? '2 Distinct Real Roots' : disc === 0 ? '2 Equal Real Roots' : 'No Real Roots'}</div>
                </div>
              </div>
            </>
          )}

          {activeLab === 'ph' && (
            <>
              <div className="lg:col-span-8 bg-[#F5F8FC] rounded-xl border border-[#E2E8F0] p-6 flex flex-col justify-between space-y-6">
                <div className="text-xs font-semibold text-[#64748B]">Interactive Simulation · Class 10 Chemistry (Universal Indicator &amp; pH Scale)</div>
                <div className="flex items-center gap-6">
                  <div
                    className="w-28 h-32 rounded-b-3xl border-4 border-[#142B4A]/20 flex items-center justify-center text-white font-bold text-2xl font-mono shadow-inner transition-colors"
                    style={{ backgroundColor: phColor }}
                  >
                    pH {phVal}
                  </div>
                  <div className="space-y-2">
                    <div className="text-lg font-bold text-[#142B4A]">{phCategory}</div>
                    <div className="text-sm text-[#172033]">
                      Closest Real-Life Example: <strong>{closestSample.name}</strong> ({closestSample.type})
                    </div>
                    <div className="text-xs font-mono text-[#64748B]">
                      [H⁺] ≈ 10⁻{phVal} mol/L · [OH⁻] ≈ 10⁻{14 - phVal} mol/L
                    </div>
                  </div>
                </div>
                <div className="grid grid-cols-15 gap-1">
                  {Array.from({ length: 15 }, (_, n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setPhVal(n)}
                      className={`py-2 rounded text-[11px] font-bold font-mono transition-transform ${
                        phVal === n ? 'scale-110 ring-2 ring-[#142B4A]' : 'opacity-80'
                      }`}
                      style={{
                        backgroundColor: n <= 2 ? '#DC2626' : n <= 4 ? '#EA580C' : n <= 6 ? '#D97706' : n === 7 ? '#16A34A' : n <= 9 ? '#0F9D9A' : n <= 11 ? '#2563EB' : '#7C3AED',
                        color: '#fff',
                      }}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
              <div className="lg:col-span-4 space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1"><span>Adjust Solution pH</span><span className="font-mono">pH {phVal}</span></div>
                  <input type="range" min="0" max="14" value={phVal} onChange={(e) => setPhVal(Number(e.target.value))} className="w-full accent-[#0F9D9A]" />
                </div>
                <div className="p-4 rounded-xl bg-[#F5F8FC] border border-[#E2E8F0] text-xs text-[#172033] leading-relaxed space-y-1.5">
                  <div><strong>Litmus Test:</strong> {phVal < 7 ? 'Blue litmus turns RED' : phVal > 7 ? 'Red litmus turns BLUE' : 'No colour change on litmus'}</div>
                  <div><strong>Formula:</strong> pH = -log₁₀[H⁺] and pH + pOH = 14 at 25°C.</div>
                </div>
              </div>
            </>
          )}

          {activeLab === 'coding' && (
            <>
              <div className="lg:col-span-8 bg-[#F5F8FC] rounded-xl border border-[#E2E8F0] p-6 space-y-5">
                <div className="text-xs font-semibold text-[#64748B]">Interactive Simulation · Classes 6–12 Coding Playground &amp; Flowchart Builder</div>
                <div className="flex flex-wrap items-center gap-2">
                  {algoSteps.flowchart.map((step, i) => (
                    <React.Fragment key={step}>
                      <div className="px-3.5 py-2 rounded-xl bg-white border border-[#2563EB]/40 text-xs font-semibold text-[#142B4A]">
                        {step}
                      </div>
                      {i < algoSteps.flowchart.length - 1 && <span className="text-[#64748B] font-bold">→</span>}
                    </React.Fragment>
                  ))}
                </div>
                <div className="p-4 rounded-xl bg-[#142B4A] text-white font-mono text-xs leading-relaxed">
                  <div className="text-[#60A5FA] mb-1.5">// Output · {algoSteps.title}</div>
                  <div>{algoSteps.result}</div>
                </div>
              </div>
              <div className="lg:col-span-4 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[#142B4A] mb-1.5">Algorithm Template</label>
                  <select value={algoType} onChange={(e) => setAlgoType(e.target.value as typeof algoType)} className="w-full px-3 py-2 rounded-xl border border-[#E2E8F0] text-sm bg-white">
                    <option value="fibonacci">Fibonacci Sequence</option>
                    <option value="prime">Prime Number Generator</option>
                    <option value="factorial">Factorial Loop (n!)</option>
                  </select>
                </div>
                <div>
                  <div className="flex justify-between text-xs font-semibold mb-1"><span>Input Count (N)</span><span className="font-mono">{algoInput}</span></div>
                  <input type="range" min="3" max="15" value={algoInput} onChange={(e) => setAlgoInput(Number(e.target.value))} className="w-full accent-[#2563EB]" />
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* SECTION 2: INTER-SCHOOL LEARNING ACTIVITIES & PROJECTS */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-[#0F9D9A]">Moderated Inter-School Collaboration</div>
            <h2 className="text-[28px] sm:text-[34px] font-bold text-[#142B4A] mt-1">
              Science Exhibitions, Quiz Bowls &amp; Coding Challenges
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold whitespace-nowrap self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Host Inter-School Activity
          </button>
        </div>

        {projMsg && (
          <div className="p-3.5 rounded-xl bg-[#0F9D9A]/10 text-[#0F9D9A] text-xs font-semibold">{projMsg}</div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {projects.map((p) => (
            <div key={p.id} className="bg-white rounded-2xl border border-[#E2E8F0] p-6 flex flex-col justify-between">
              <div>
                <div className="text-xs font-semibold text-[#0F9D9A]">
                  {p.category} · {p.targetClasses || 'All Classes'}
                </div>
                <h3 className="text-lg font-bold text-[#142B4A] mt-1.5">{p.title}</h3>
                <p className="text-sm text-[#64748B] mt-2 leading-relaxed">{p.description}</p>
              </div>
              <div className="mt-5 pt-4 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#64748B]">
                <span>Hosted by <strong className="text-[#142B4A]">{p.hostSchoolName}</strong></span>
                <div className="flex items-center gap-3 tabular-nums">
                  <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {p.eventDate}</span>
                  <span className="inline-flex items-center gap-1"><Users className="w-3.5 h-3.5" /> {p.participantsCount || 1}</span>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Host Activity Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 bg-[#142B4A]/50 flex items-center justify-center p-4">
          <form onSubmit={handleCreateProject} className="bg-white rounded-2xl border border-[#E2E8F0] max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-[#142B4A]">Publish Inter-School Learning Activity</h3>
              <button type="button" onClick={() => setCreateOpen(false)}><X className="w-4 h-4" /></button>
            </div>
            <input required value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Activity Title" className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm" />
            <div className="grid grid-cols-2 gap-3">
              <select value={newCategory} onChange={(e) => setNewCategory(e.target.value)} className="px-3 py-2.5 rounded-xl border border-[#E2E8F0] text-sm bg-white">
                <option>Science Exhibition</option>
                <option>Quiz Competition</option>
                <option>Debate Event</option>
                <option>Coding Challenge</option>
                <option>Cultural Learning</option>
              </select>
              <input type="date" value={newDate} onChange={(e) => setNewDate(e.target.value)} className="px-3 py-2.5 rounded-xl border border-[#E2E8F0] text-sm" />
            </div>
            <input value={newClasses} onChange={(e) => setNewClasses(e.target.value)} placeholder="Target Classes (e.g., Classes 6–10)" className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm" />
            <textarea required rows={3} value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Activity details, guidelines, and learning goals..." className="w-full px-3.5 py-2.5 rounded-xl border border-[#E2E8F0] text-sm" />
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setCreateOpen(false)} className="px-4 py-2 rounded-xl border border-[#E2E8F0] text-xs font-semibold">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-xl bg-[#2563EB] text-white text-xs font-semibold">Publish Activity</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
