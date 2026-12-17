import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ExternalLink } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-[#142B4A] text-slate-200 border-t border-white/10 mt-16">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-white/10">
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center gap-2.5">
              <span className="w-8 h-8 rounded-lg bg-[#2563EB] flex items-center justify-center text-white">
                <BookOpen className="w-4 h-4" />
              </span>
              <span className="font-bold text-lg text-white tracking-tight" style={{ fontFamily: 'Poppins, sans-serif' }}>
                GYANSETU EDUCATION NETWORK
              </span>
            </div>
            <p className="text-sm font-medium text-[#60A5FA]">
              ONE NATION. MANY SCHOOLS. ONE LEARNING NETWORK.
            </p>
            <p className="text-sm text-slate-300 max-w-md leading-relaxed">
              Learn Together. Share Knowledge. Grow Together. Connecting Indian students, teachers, and schools from Classes 1 to 12 with open verified public notes, multilingual study support, and AI learning tools.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Platform</h3>
            <ul className="space-y-2 text-sm text-slate-300">
              <li><Link to="/classes" className="hover:text-white transition-colors">Classes 1–12 Curriculum</Link></li>
              <li><Link to="/notes" className="hover:text-white transition-colors">GyanSetu Notes Library</Link></li>
              <li><Link to="/ai" className="hover:text-white transition-colors">GyanSetu AI Tutor</Link></li>
              <li><Link to="/quiz" className="hover:text-white transition-colors">Quiz &amp; Practice</Link></li>
              <li><Link to="/schools" className="hover:text-white transition-colors">Explore Schools</Link></li>
              <li><Link to="/official-resources" className="hover:text-white transition-colors">Official Learning Resources</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-white mb-3">Governance &amp; Policies</h3>
            <ul className="space-y-2 text-sm text-slate-300">
              <li><Link to="/about#about" className="hover:text-white transition-colors">About</Link></li>
              <li><Link to="/about#contact" className="hover:text-white transition-colors">Contact</Link></li>
              <li><Link to="/about#help" className="hover:text-white transition-colors">Help</Link></li>
              <li><Link to="/about#privacy" className="hover:text-white transition-colors">Privacy &amp; Child Safety</Link></li>
              <li><Link to="/about#terms" className="hover:text-white transition-colors">Terms</Link></li>
              <li><Link to="/about#guidelines" className="hover:text-white transition-colors">Community Guidelines</Link></li>
              <li><Link to="/about#copyright" className="hover:text-white transition-colors">Copyright Policy</Link></li>
              <li><Link to="/about#accessibility" className="hover:text-white transition-colors">Accessibility</Link></li>
            </ul>
          </div>
        </div>

        <div className="pt-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 text-xs text-slate-400">
          <p className="max-w-2xl leading-relaxed">
            Independent educational network notice: GyanSetu is not affiliated with or endorsed by NCERT, CBSE, or CISCE. Official textbook and syllabus links open directly on government and board portals. Student privacy workflows are designed with attention to India’s Digital Personal Data Protection Act, 2023; institutions should complete formal legal review prior to district-wide rollout.
          </p>
          <div className="flex items-center gap-4 shrink-0">
            <a
              href="https://ncert.nic.in/textbook.php"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 hover:text-white transition-colors"
            >
              NCERT Portal <ExternalLink className="w-3 h-3" />
            </a>
            <span>© {new Date().getFullYear()} GYANSETU</span>
          </div>
        </div>
      </div>
    </footer>
  );
};
