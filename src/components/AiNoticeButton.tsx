import React, { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, X } from 'lucide-react';

export function AiNoticeButton() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open]);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center justify-center p-2 rounded-md border border-amber-200 bg-amber-50 text-amber-700 hover:bg-amber-100 hover:text-amber-800 transition-colors shrink-0"
        title="Himbauan: Periksa & edit kembali soal hasil AI sebelum dicetak"
        aria-label="Himbauan verifikasi hasil AI"
      >
        <AlertTriangle className="w-4 h-4" />
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4 no-print"
          onClick={() => setOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="ai-notice-modal-title"
        >
          <div
            className="bg-white border border-slate-200 rounded-lg shadow-xl w-full max-w-lg overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700 shrink-0 mt-0.5">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div>
                  <h2
                    id="ai-notice-modal-title"
                    className="text-base font-semibold text-[#0F294A]"
                  >
                    Himbauan Pemeriksaan Soal AI
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Periksa dan sunting kembali naskah sebelum dicetak atau dibagikan ke siswa.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0"
                aria-label="Tutup himbauan"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-sm text-slate-700 leading-relaxed">
              <p>
                Soal, kunci jawaban, pembahasan, maupun gambar yang dihasilkan oleh AI bersifat
                draf awal dan terkadang masih kurang akurat. Bapak/Ibu Guru disarankan meninjau
                kembali setiap butir soal sebelum digunakan dalam pembelajaran atau ujian.
              </p>

              <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5 space-y-2.5 text-xs text-slate-700">
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
                  <p>
                    <strong className="text-[#0F294A]">Periksa Ketepatan Materi &amp; Kunci:</strong>{' '}
                    Pastikan hitungan matematika, fakta materi, serta kunci jawaban benar dan tidak
                    memiliki jawaban ganda.
                  </p>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
                  <p>
                    <strong className="text-[#0F294A]">Sesuaikan Bahasa &amp; Kelas:</strong>{' '}
                    Klik baris soal pada editor untuk menyunting kalimat, wacana, atau tingkat
                    kesulitan agar pas dengan kemampuan siswa SD.
                  </p>
                </div>
                <div className="flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#0284C7] shrink-0 mt-0.5" />
                  <p>
                    <strong className="text-[#0F294A]">Tinjau Gambar &amp; Preview A4:</strong>{' '}
                    Cek kesesuaian ilustrasi pada popup edit dan tinjau tata letak di tab{' '}
                    <strong>Preview A4</strong> sebelum mengunduh PDF atau Word.
                  </p>
                </div>
              </div>
            </div>

            <div className="px-5 py-3 border-t border-slate-200 bg-slate-50 flex justify-end">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-4 py-2 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] whitespace-nowrap"
              >
                Saya Mengerti
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
