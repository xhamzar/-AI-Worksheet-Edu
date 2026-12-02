import React from 'react';
import type { SchoolConfig } from '../types';

interface KopSuratPreviewProps {
  school: SchoolConfig;
  showKop?: boolean;
}

export function KopSuratPreview({ school, showKop = true }: KopSuratPreviewProps) {
  if (!showKop || school.kop_style === 'polos') {
    return null;
  }

  if (school.kop_style === 'ringkas') {
    return (
      <div className="mb-4 pb-2.5 border-b-2 border-[#0F294A] flex items-center gap-3">
        {school.logo_data_url && (
          <img
            src={school.logo_data_url}
            alt={`Logo ${school.nama_sekolah}`}
            referrerPolicy="no-referrer"
            className="w-11 h-11 object-contain shrink-0"
          />
        )}
        <div className="min-w-0">
          <div className="font-bold text-sm tracking-wide text-[#0F294A] uppercase">
            {school.nama_sekolah || 'NAMA SEKOLAH DASAR'}
          </div>
          <div className="text-[11px] text-slate-600">
            NPSN: <span className="font-mono-tabular">{school.npsn || '-'}</span> · Tahun Pelajaran{' '}
            {school.tahun_pelajaran || '-'}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mb-4 pb-3 border-b-[3px] border-double border-[#0F294A]">
      <div className="flex items-center gap-4">
        {school.logo_data_url ? (
          <img
            src={school.logo_data_url}
            alt={`Logo ${school.nama_sekolah}`}
            referrerPolicy="no-referrer"
            className="w-14 h-14 object-contain shrink-0"
          />
        ) : null}
        <div className="flex-1 text-center">
          <div className="font-bold text-base tracking-wide text-[#0F294A] uppercase">
            {school.nama_sekolah || 'SD NEGERI NUSANTARA'}
          </div>
          <div className="text-[11px] text-slate-700 mt-0.5">
            {school.alamat_sekolah || 'Alamat Sekolah Belum Diisi'}
          </div>
          <div className="text-[10.5px] text-slate-600 mt-0.5">
            NPSN: <span className="font-mono-tabular">{school.npsn || '-'}</span> · Tahun Pelajaran{' '}
            {school.tahun_pelajaran || '-'}
          </div>
        </div>
        {school.logo_data_url ? <div className="w-14 shrink-0" aria-hidden="true" /> : null}
      </div>
    </div>
  );
}
