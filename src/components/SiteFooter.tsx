import React from 'react';
import { INFO_PAGES } from '../data/infoPages';
import type { InfoPageSlug } from '../types';

interface SiteFooterProps {
  activeSlug?: InfoPageSlug | null;
  onSelectPage: (slug: InfoPageSlug) => void;
}

export function SiteFooter({ activeSlug, onSelectPage }: SiteFooterProps) {
  return (
    <footer className="no-print border-t border-slate-200/80 bg-slate-50/70 px-4 sm:px-6 py-3 shrink-0">
      <div className="max-w-[1360px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-x-6 gap-y-1.5 text-[11px] leading-relaxed text-slate-400">
        <span className="whitespace-nowrap shrink-0 text-slate-400">
          © 2026 AI Worksheet Edu
        </span>

        <nav
          aria-label="Informasi dan Kebijakan"
          className="flex flex-wrap items-center gap-x-2 gap-y-0.5"
        >
          {INFO_PAGES.map((page, idx) => {
            const active = activeSlug === page.slug;
            return (
              <React.Fragment key={page.slug}>
                {idx > 0 && (
                  <span aria-hidden="true" className="text-slate-300 select-none">
                    ·
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onSelectPage(page.slug)}
                  className={`transition-colors whitespace-nowrap hover:text-[#0F294A] hover:underline underline-offset-2 ${
                    active ? 'text-[#0F294A] font-semibold underline' : 'text-slate-400'
                  }`}
                >
                  {page.footerLabel}
                </button>
              </React.Fragment>
            );
          })}
        </nav>
      </div>
    </footer>
  );
}
