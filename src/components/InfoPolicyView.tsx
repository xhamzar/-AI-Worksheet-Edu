import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Loader2, Mail, Send } from 'lucide-react';
import { CONTACT_CATEGORIES, INFO_PAGE_MAP, INFO_PAGES } from '../data/infoPages';
import type { ContactCategory, InfoPageSlug, UserProfile } from '../types';
import { api } from '../utils/api';

interface InfoPolicyViewProps {
  slug: InfoPageSlug;
  currentUser: UserProfile | null;
  onSelectPage: (slug: InfoPageSlug) => void;
  onBack: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

export function InfoPolicyView({
  slug,
  currentUser,
  onSelectPage,
  onBack,
  onNotify,
}: InfoPolicyViewProps) {
  const page = INFO_PAGE_MAP[slug] || INFO_PAGES[0];

  const [name, setName] = useState(currentUser?.name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [category, setCategory] = useState<ContactCategory>('Pertanyaan Umum');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    if (currentUser) {
      setName((prev) => prev || currentUser.name);
      setEmail((prev) => prev || currentUser.email);
    }
  }, [currentUser]);

  useEffect(() => {
    setErrorMsg('');
    setSubmittedId(null);
  }, [slug]);

  const handleSubmitContact = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();

    if (cleanName.length < 2) {
      setErrorMsg('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Masukkan alamat email yang valid.');
      return;
    }
    if (cleanSubject.length < 3) {
      setErrorMsg('Subjek pesan minimal 3 karakter.');
      return;
    }
    if (cleanMessage.length < 10) {
      setErrorMsg('Isi pesan minimal 10 karakter agar dapat ditindaklanjuti.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitContactMessage({
        name: cleanName,
        email: cleanEmail,
        category,
        subject: cleanSubject,
        message: cleanMessage,
      });
      setSubmittedId(res.id);
      setSubject('');
      setMessage('');
      onNotify('success', 'Pesan Anda telah dikirim dan disimpan untuk tim pengelola.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengirim pesan.';
      setErrorMsg(msg);
      onNotify('error', msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 hover:text-[#0F294A] whitespace-nowrap"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Kembali
        </button>

        <div className="lg:hidden">
          <label htmlFor="info-page-switcher" className="sr-only">
            Pilih halaman informasi
          </label>
          <select
            id="info-page-switcher"
            value={page.slug}
            onChange={(e) => onSelectPage(e.target.value as InfoPageSlug)}
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-[#0F294A] font-medium"
          >
            {INFO_PAGES.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.title} ({item.englishName})
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside className="hidden lg:block lg:col-span-3 bg-white border border-slate-200 rounded-lg py-2">
          <p className="px-3.5 py-1.5 text-[11px] font-semibold text-slate-400">
            Informasi &amp; Kebijakan
          </p>
          <nav aria-label="Navigasi Halaman Informasi" className="divide-y divide-slate-100">
            {INFO_PAGES.map((item) => {
              const active = item.slug === page.slug;
              return (
                <button
                  key={item.slug}
                  type="button"
                  onClick={() => onSelectPage(item.slug)}
                  className={`w-full text-left px-3.5 py-2 text-xs transition-colors flex flex-col gap-0.5 ${
                    active
                      ? 'bg-sky-50/70 text-[#0F294A] font-semibold'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-[#0F294A]'
                  }`}
                >
                  <span className="truncate">{item.title}</span>
                  <span className="text-[11px] font-normal text-slate-400 truncate">
                    {item.englishName}
                  </span>
                </button>
              );
            })}
          </nav>
        </aside>

        <article className="lg:col-span-9 bg-white border border-slate-200 rounded-lg p-6 sm:p-8">
          <div className="max-w-3xl space-y-6">
            <header className="pb-5 border-b border-slate-200 space-y-1.5">
              <p className="text-xs text-slate-500">
                <span>{page.englishName}</span>
                <span aria-hidden="true"> · </span>
                <span className="font-mono-tabular">Diperbarui {page.updatedAt}</span>
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#0F294A] tracking-tight">
                {page.title}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed pt-1">{page.summary}</p>
            </header>

            <div className="divide-y divide-slate-100">
              {page.sections.map((section) => (
                <section key={section.heading} className="py-5 first:pt-0 last:pb-0 space-y-2.5">
                  <h3 className="font-display text-base font-semibold text-[#0F294A]">
                    {section.heading}
                  </h3>
                  {section.paragraphs.map((p, idx) => (
                    <p key={idx} className="text-sm text-slate-700 leading-relaxed">
                      {p}
                    </p>
                  ))}
                  {section.bullets && section.bullets.length > 0 && (
                    <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-700 leading-relaxed pt-1">
                      {section.bullets.map((b, bIdx) => (
                        <li key={bIdx}>{b}</li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>

            {page.slug === 'hubungi-kami' && (
              <section className="pt-6 border-t border-slate-200 space-y-4">
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#0284C7]" />
                  <h3 className="font-display text-base font-semibold text-[#0F294A]">
                    Formulir Kirim Pesan ke Pengelola
                  </h3>
                </div>

                {submittedId ? (
                  <div className="p-4 rounded-md border border-emerald-200 bg-emerald-50/70 space-y-2">
                    <div className="flex items-center gap-2 text-sm font-semibold text-emerald-800">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Pesan berhasil terkirim</span>
                    </div>
                    <p className="text-xs text-emerald-900 leading-relaxed">
                      Terima kasih telah menghubungi AI Worksheet Edu. Pesan Anda telah dicatat
                      dengan nomor referensi{' '}
                      <span className="font-mono-tabular font-semibold">
                        {submittedId.slice(0, 8).toUpperCase()}
                      </span>{' '}
                      dan akan ditinjau oleh tim pengelola.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSubmittedId(null)}
                      className="text-xs font-semibold text-[#0284C7] hover:underline"
                    >
                      Kirim pesan lain
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitContact} className="space-y-3.5">
                    {errorMsg && (
                      <div
                        role="alert"
                        className="px-3 py-2 rounded-md border border-red-200 bg-red-50 text-xs text-red-700"
                      >
                        {errorMsg}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="contact-name"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Nama Lengkap <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="contact-name"
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Nama Anda"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                        />
                      </div>

                      <div>
                        <label
                          htmlFor="contact-email"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Alamat Email <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="contact-email"
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="nama@sekolah.sch.id"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label
                          htmlFor="contact-category"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Kategori Topik
                        </label>
                        <select
                          id="contact-category"
                          value={category}
                          onChange={(e) => setCategory(e.target.value as ContactCategory)}
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:border-[#0284C7]"
                        >
                          {CONTACT_CATEGORIES.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="contact-subject"
                          className="block text-xs font-medium text-slate-700 mb-1"
                        >
                          Subjek Pesan <span className="text-red-500">*</span>
                        </label>
                        <input
                          id="contact-subject"
                          type="text"
                          required
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          placeholder="Ringkasan topik pesan"
                          className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                        />
                      </div>
                    </div>

                    <div>
                      <label
                        htmlFor="contact-message"
                        className="block text-xs font-medium text-slate-700 mb-1"
                      >
                        Isi Pesan <span className="text-red-500">*</span>
                      </label>
                      <textarea
                        id="contact-message"
                        rows={4}
                        required
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Tuliskan pertanyaan, kendala teknis, laporan konten, atau masukan Anda secara jelas..."
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:border-[#0284C7]"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="submit"
                        disabled={submitting}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] disabled:opacity-60 whitespace-nowrap shrink-0"
                      >
                        {submitting ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Send className="w-3.5 h-3.5" />
                        )}
                        {submitting ? 'Mengirim...' : 'Kirim Pesan'}
                      </button>
                    </div>
                  </form>
                )}
              </section>
            )}
          </div>
        </article>
      </div>
    </div>
  );
}
