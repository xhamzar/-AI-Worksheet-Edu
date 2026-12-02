import React, { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  Eye,
  FolderHeart,
  Heart,
  Search,
  Trash2,
} from 'lucide-react';
import { type SavedCollectionItem, getJenjangForKelas } from '../types';
import { api } from '../utils/api';

interface SavedCollectionsViewProps {
  onOpenLibraryDoc: (docId: string) => void;
  onOpenAuthor: (authorUserId: string) => void;
  onExploreLibrary: () => void;
  onNotify: (type: 'success' | 'error' | 'info', text: string) => void;
}

const DOC_TYPE_SHORT: Record<string, string> = {
  worksheet: 'Soal',
  lkpd: 'LKPD',
  kisi_kisi: 'Kisi-Kisi',
};

export function SavedCollectionsView({
  onOpenLibraryDoc,
  onOpenAuthor,
  onExploreLibrary,
  onNotify,
}: SavedCollectionsViewProps) {
  const [items, setItems] = useState<SavedCollectionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCollection, setSelectedCollection] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [removingId, setRemovingId] = useState<string | null>(null);

  const loadSaved = async () => {
    setLoading(true);
    try {
      const data = await api.listSavedDocuments('all');
      setItems(data);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal memuat koleksi tersimpan.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSaved();
  }, []);

  const collectionNames = useMemo(() => {
    const counts = new Map<string, number>();
    items.forEach((it) => {
      const name = it.collection_name || 'Favorit';
      counts.set(name, (counts.get(name) || 0) + 1);
    });
    return Array.from(counts.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [items]);

  const filteredItems = useMemo(() => {
    return items.filter((it) => {
      if (selectedCollection !== 'all' && it.collection_name !== selectedCollection) {
        return false;
      }
      if (typeFilter !== 'all' && it.document.type !== typeFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        const hay = `${it.document.title} ${it.document.metadata.mapel} ${it.document.author_name} ${it.collection_name}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, selectedCollection, typeFilter, search]);

  const handleUnsave = async (docId: string, title: string) => {
    setRemovingId(docId);
    try {
      await api.toggleDocumentSave(docId);
      setItems((prev) => prev.filter((it) => it.document.id !== docId));
      onNotify('info', `"${title}" dihapus dari Koleksi Tersimpan.`);
    } catch (err) {
      onNotify('error', err instanceof Error ? err.message : 'Gagal menghapus dari koleksi.');
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="flex flex-wrap items-center gap-4">
          <button
            type="button"
            onClick={() => setSelectedCollection('all')}
            className={`pb-1 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              selectedCollection === 'all'
                ? 'border-[#0F294A] text-[#0F294A]'
                : 'border-transparent text-slate-500 hover:text-slate-900'
            }`}
          >
            Semua (<span className="font-mono-tabular">{items.length}</span>)
          </button>
          {collectionNames.map(([name, count]) => (
            <button
              key={name}
              type="button"
              onClick={() => setSelectedCollection(name)}
              className={`pb-1 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                selectedCollection === name
                  ? 'border-[#0284C7] text-[#0F294A]'
                  : 'border-transparent text-slate-500 hover:text-slate-900'
              }`}
            >
              {name} (<span className="font-mono-tabular">{count}</span>)
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            aria-label="Filter jenis dokumen"
            className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white text-slate-700"
          >
            <option value="all">Semua Jenis</option>
            <option value="worksheet">Soal</option>
            <option value="lkpd">LKPD</option>
            <option value="kisi_kisi">Kisi-Kisi</option>
          </select>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari koleksi..."
              className="pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md bg-white w-44"
            />
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {[1, 2, 3].map((n) => (
            <div key={n} className="bg-white border border-slate-200 rounded-lg h-36 animate-pulse" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center space-y-2.5">
          <FolderHeart className="w-7 h-7 text-slate-300 mx-auto" />
          <p className="text-sm font-semibold text-[#0F294A]">
            {items.length === 0 ? 'Belum ada koleksi tersimpan' : 'Tidak ada yang cocok dengan filter'}
          </p>
          {items.length === 0 && (
            <button
              type="button"
              onClick={onExploreLibrary}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966]"
            >
              <BookOpen className="w-3.5 h-3.5" />
              Jelajahi Dokumen Publik
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredItems.map((item) => {
            const doc = item.document;
            return (
              <article
                key={doc.id}
                className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between gap-3 hover:border-[#0284C7] transition-colors"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="inline-flex items-center gap-1 font-medium text-[#0284C7] truncate">
                      <Bookmark className="w-3 h-3 shrink-0" />
                      {item.collection_name} · {DOC_TYPE_SHORT[doc.type] || doc.type} ·{' '}
                      {doc.metadata.jenjang || getJenjangForKelas(doc.metadata.kelas)} Kls{' '}
                      {doc.metadata.kelas}
                    </span>
                    <span className="font-mono-tabular shrink-0">
                      {new Date(item.saved_at).toLocaleDateString('id-ID')}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenLibraryDoc(doc.id)}
                    className="text-sm font-bold text-[#0F294A] hover:text-[#0284C7] text-left line-clamp-2 leading-snug block"
                  >
                    {doc.title}
                  </button>

                  <p className="text-xs text-slate-500 truncate">
                    <button
                      type="button"
                      onClick={() => onOpenAuthor(doc.author_user_id)}
                      className="font-medium text-slate-700 hover:text-[#0284C7] hover:underline"
                    >
                      {doc.author_name}
                    </button>
                    {doc.author_school && ` · ${doc.author_school}`}
                  </p>
                </div>

                <div className="pt-2.5 border-t border-slate-100 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 text-[11px] text-slate-500 font-mono-tabular">
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-3 h-3" />
                      {doc.views_count}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Heart className="w-3 h-3" />
                      {doc.like_count}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onOpenLibraryDoc(doc.id)}
                      className="px-2.5 py-1 rounded text-xs font-semibold bg-[#0F294A] text-white hover:bg-[#173966] whitespace-nowrap shrink-0"
                    >
                      Baca
                    </button>
                    <button
                      type="button"
                      disabled={removingId === doc.id}
                      onClick={() => handleUnsave(doc.id, doc.title)}
                      className="p-1 rounded text-slate-500 hover:text-red-600 hover:bg-red-50 disabled:opacity-50"
                      title="Hapus dari Koleksi Tersimpan"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
