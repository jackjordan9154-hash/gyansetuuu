import React from 'react';
import { ExternalLink, Info, ShieldCheck } from 'lucide-react';
import { OFFICIAL_EDUCATION_PORTALS } from '../data/curriculum.ts';

export const OfficialResourcesPage: React.FC = () => {
  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-10">
      <div className="mb-8">
        <div className="text-xs font-semibold text-[#0F9D9A]">Independent External Government &amp; Board Portals</div>
        <h1 className="text-[32px] sm:text-[38px] font-bold text-[#142B4A] mt-1">
          OFFICIAL LEARNING RESOURCES
        </h1>
        <p className="text-base text-[#64748B] mt-2 max-w-3xl leading-relaxed">
          Access authentic textbooks, 2026–27 board syllabi, sample papers, and national digital archives directly from India’s official educational authorities.
        </p>
      </div>

      {/* Explicit Independence Notice */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 mb-8 flex items-start gap-4">
        <div className="w-10 h-10 rounded-xl bg-[#142B4A]/10 text-[#142B4A] flex items-center justify-center shrink-0">
          <Info className="w-5 h-5" />
        </div>
        <div className="text-sm text-[#172033] leading-relaxed">
          <strong className="text-[#142B4A]">Independent Portal Disclosure:</strong> GyanSetu is an independent educational network and is <strong>not affiliated with, endorsed by, or officially operated by NCERT, CBSE, or CISCE</strong>. All buttons below open the respective official third-party portals directly in a new tab. For NCERT textbooks, GyanSetu always links to the official NCERT portal rather than redistributing textbook copies.
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {OFFICIAL_EDUCATION_PORTALS.map((portal) => (
          <div
            key={portal.id}
            className="bg-white rounded-2xl border border-[#E2E8F0] p-6 flex flex-col justify-between hover:border-[#2563EB]/40 hover:shadow-sm transition-all"
          >
            <div>
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center justify-center px-3 py-1.5 rounded-lg bg-[#142B4A] text-white text-xs font-bold tracking-wide">
                  {portal.code}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#16A34A]">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Official External Source
                </span>
              </div>

              <h2 className="text-[20px] font-bold text-[#142B4A] mt-4">{portal.name}</h2>
              <div className="text-xs font-semibold text-[#0F9D9A] mt-1">{portal.resourceType}</div>
              <p className="text-sm text-[#64748B] mt-3 leading-relaxed">{portal.description}</p>
            </div>

            <div className="mt-6 pt-4 border-t border-[#E2E8F0] flex items-center justify-between gap-4">
              <span className="text-xs text-[#64748B] font-mono truncate">{portal.url}</span>
              <a
                href={portal.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
              >
                Visit Official Website
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
