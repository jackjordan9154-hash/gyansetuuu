import React from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ShieldCheck } from 'lucide-react';

export const AboutGovernancePage: React.FC = () => {
  return (
    <div className="max-w-[960px] mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div id="about" className="bg-white rounded-2xl border border-[#E2E8F0] p-8 space-y-4">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F9D9A]">
          <BookOpen className="w-4 h-4" /> GYANSETU EDUCATION NETWORK
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#142B4A]">
          One Nation. Many Schools. One Learning Network.
        </h1>
        <p className="text-sm sm:text-base text-[#172033] leading-relaxed">
          GyanSetu connects Indian students, teachers, parents, and schools across Classes 1–12. Our core principle is open educational equity: approved <strong>PUBLIC</strong> study notes shared by any school are freely discoverable by learners nationwide, while every campus keeps full privacy over its internal <strong>SCHOOL PRIVATE</strong> documents and student progress records.
        </p>
      </div>

      <section id="privacy" className="bg-white rounded-2xl border border-[#E2E8F0] p-8 space-y-3">
        <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#16A34A]">
          <ShieldCheck className="w-4 h-4" /> Child Safety &amp; Data Protection
        </div>
        <h2 className="text-2xl font-bold text-[#142B4A]">Privacy Policy &amp; DPDP Act 2023 Awareness</h2>
        <p className="text-sm text-[#64748B] leading-relaxed">
          Student academic profiles, quiz scores, study planner tasks, and bookmarks are private by default and isolated via database-level security rules. Student contact information is never published publicly, and GyanSetu prohibits unrestricted direct messaging between minors and unknown adults. Registration includes verifiable parental/guardian consent confirmation aligned with principles of India’s Digital Personal Data Protection Act, 2023. Institutions deploying GyanSetu at scale should conduct formal legal compliance review under applicable rules.
        </p>
      </section>

      <section id="copyright" className="bg-white rounded-2xl border border-[#E2E8F0] p-8 space-y-3">
        <h2 className="text-2xl font-bold text-[#142B4A]">Copyright Policy &amp; Official Resources</h2>
        <p className="text-sm text-[#64748B] leading-relaxed">
          All contributors must affirm originality before uploading study materials. GyanSetu does not host, redistribute, or claim ownership over copyrighted textbooks or commercial guidebooks. For NCERT textbooks and CBSE/CISCE syllabi, GyanSetu links directly to the independent official government and board portals on our{' '}
          <Link to="/official-resources" className="text-[#2563EB] font-semibold hover:underline">
            Official Learning Resources
          </Link>{' '}
          page.
        </p>
      </section>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section id="guidelines" className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-2">
          <h2 className="text-lg font-bold text-[#142B4A]">Community Guidelines</h2>
          <p className="text-sm text-[#64748B] leading-relaxed">
            Be respectful, cite official sources accurately, share original helpful notes, and never upload misleading or unsafe material. All public contributions pass moderation review and support community reporting.
          </p>
        </section>

        <section id="terms" className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-2">
          <h2 className="text-lg font-bold text-[#142B4A]">Terms of Use</h2>
          <p className="text-sm text-[#64748B] leading-relaxed">
            Accounts are role-scoped (Student, Teacher, School Admin, Parent, Super Admin). AI-generated explanations are clearly labeled for study assistance and should be verified against official board textbooks.
          </p>
        </section>

        <section id="accessibility" className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-2">
          <h2 className="text-lg font-bold text-[#142B4A]">Accessibility</h2>
          <p className="text-sm text-[#64748B] leading-relaxed">
            GyanSetu maintains WCAG AA colour contrast, keyboard focus outlines, reduced-motion support, multilingual script readability across 13 Indian languages, and built-in audio read-aloud for notes and explanations.
          </p>
        </section>

        <section id="contact" className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-2">
          <h2 id="help" className="text-lg font-bold text-[#142B4A]">Help &amp; Institutional Contact</h2>
          <p className="text-sm text-[#64748B] leading-relaxed">
            Need help verifying your school, migrating notes, or enabling district partnerships? Sign in via the School Admin portal or reach out through your campus coordinator.
          </p>
        </section>
      </div>
    </div>
  );
};
