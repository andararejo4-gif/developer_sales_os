import React, { useEffect, useRef, useState } from 'react';
import { CheckSquare, Plus, Square, Trash2 } from 'lucide-react';
import { loadAuthSession } from '../lib/auth/dummy-accounts';
import { CustomDropdown } from './ui/CustomDropdown';

export interface PlaybookChecklistItem {
  id: string;
  title: string;
  frequency: 'Harian' | 'Mingguan' | 'Bulanan' | 'Tambahan' | 'Izin';
  status: 'TERLAKSANA' | 'BELUM' | 'IZIN';
  note: string;
}

const DEFAULT_CHECKLIST_ITEMS: PlaybookChecklistItem[] = [
  { id: 'pb-1', title: 'Respon pesan WA inbound & follow-up prospek (SLA <= 5 mnt)', frequency: 'Harian', status: 'BELUM', note: '' },
  { id: 'pb-2', title: 'Update tahap pipeline, BANT & jadwal survei di CRM', frequency: 'Harian', status: 'BELUM', note: '' },
  { id: 'pb-3', title: 'Canvassing lapangan / publikasi konten harian', frequency: 'Harian', status: 'BELUM', note: '' },
  { id: 'pb-4', title: 'Review target mingguan & koordinasi Morning Huddle TL/SM', frequency: 'Mingguan', status: 'BELUM', note: '' },
  { id: 'pb-5', title: 'Kirim rekap laporan harian sebelum cut-off 18.00 WIB', frequency: 'Harian', status: 'BELUM', note: '' },
];

export const PlaybookDailyChecklist: React.FC<{ userEmail?: string }> = ({ userEmail = 'se' }) => {
  const todayKey = new Date().toISOString().slice(0, 10);
  const stateKey = `playbook_daily_checklist_${userEmail}_${todayKey}`;

  const [items, setItems] = useState<PlaybookChecklistItem[]>(DEFAULT_CHECKLIST_ITEMS);
  const loadedFromServerRef = useRef(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<'Tambahan' | 'Izin'>('Tambahan');
  const [newNote, setNewNote] = useState('');

  useEffect(() => {
    let cancelled = false;
    loadedFromServerRef.current = false;
    const session = loadAuthSession();
    fetch(`/api/state?stateKey=${encodeURIComponent(stateKey)}`, {
      credentials: 'include',
      headers: session?.token ? { Authorization: `Bearer ${session.token}` } : {},
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (cancelled) return;
        const serverItems = json?.payload?.items;
        if (Array.isArray(serverItems) && serverItems.length > 0) {
          setItems(serverItems as PlaybookChecklistItem[]);
        }
        loadedFromServerRef.current = true;
      })
      .catch(() => {
        loadedFromServerRef.current = true;
      });
    return () => {
      cancelled = true;
    };
  }, [stateKey]);

  useEffect(() => {
    if (!loadedFromServerRef.current) return;
    const session = loadAuthSession();
    const timer = window.setTimeout(() => {
      void fetch('/api/state', {
        method: 'PUT',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...(session?.token ? { Authorization: `Bearer ${session.token}` } : {}),
        },
        body: JSON.stringify({ stateKey, payload: { items } }),
      }).catch(() => {});
    }, 350);
    return () => window.clearTimeout(timer);
  }, [stateKey, items]);

  const doneCount = items.filter((i) => i.status === 'TERLAKSANA').length;

  const toggleDone = (id: string) => {
    setItems((prev) =>
      prev.map((i) =>
        i.id === id ? { ...i, status: i.status === 'TERLAKSANA' ? 'BELUM' : 'TERLAKSANA' } : i
      )
    );
  };

  const updateItem = (id: string, patch: Partial<PlaybookChecklistItem>) => {
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  };

  const handleAddCustom = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    setItems((prev) => [
      ...prev,
      {
        id: `pb-custom-${Date.now()}`,
        title,
        frequency: newType,
        status: newType === 'Izin' ? 'IZIN' : 'TERLAKSANA',
        note: newNote.trim(),
      },
    ]);
    setNewTitle('');
    setNewNote('');
  };

  return (
    <section className="bg-white border border-warmborder rounded-2xl p-5 shadow-sm space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm sm:text-base font-bold text-espresso">
            Checklist Kegiatan Harian Playbook ({todayKey})
          </h3>
          <p className="text-[11px] text-warmmuted">
            Centang kegiatan terlaksana, isi keterangan jika belum/berhalangan, atau tambah kegiatan di luar playbook / izin.
          </p>
        </div>
        <span className="px-2.5 py-1 rounded-lg bg-lime-50 border border-lime-200 text-xs font-extrabold text-olive">
          {doneCount} / {items.length} Terlaksana
        </span>
      </div>

      <div className="space-y-2">
        {items.map((item) => (
          <div
            key={item.id}
            className="p-3 rounded-xl border border-warmborder bg-sandstone/25 flex flex-col md:flex-row md:items-center gap-2.5 text-xs"
          >
            <div className="flex items-start gap-2.5 flex-1 min-w-0">
              <button
                type="button"
                onClick={() => toggleDone(item.id)}
                className="mt-0.5 text-terracotta cursor-pointer shrink-0"
                title="Tandai Terlaksana / Belum"
              >
                {item.status === 'TERLAKSANA' ? (
                  <CheckSquare className="size-4 text-olive" />
                ) : (
                  <Square className="size-4 text-warmmuted" />
                )}
              </button>
              <div className="min-w-0 flex-1">
                <span
                  className={`font-bold ${
                    item.status === 'TERLAKSANA' ? 'line-through text-warmmuted' : 'text-espresso'
                  }`}
                >
                  {item.title}
                </span>
                <span className="ml-2 px-1.5 py-0.5 rounded bg-white border border-warmborder text-[10px] font-bold text-warmmuted">
                  {item.frequency}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <CustomDropdown
                ariaLabel={`Status ${item.title}`}
                value={item.status}
                onChange={(val) => updateItem(item.id, { status: val as PlaybookChecklistItem['status'] })}
                variant="compact"
                className="w-32"
                triggerClassName="min-h-[34px] text-[11px]"
                options={[
                  { value: 'TERLAKSANA', label: 'Terlaksana' },
                  { value: 'BELUM', label: 'Belum' },
                  { value: 'IZIN', label: 'Izin' },
                ]}
              />
              <input
                type="text"
                value={item.note}
                onChange={(e) => updateItem(item.id, { note: e.target.value })}
                placeholder="Keterangan / alasan..."
                className="h-8 px-2.5 rounded-lg border border-warmborder bg-white text-[11px] text-espresso w-44 sm:w-56"
              />
              {item.id.startsWith('pb-custom-') && (
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((x) => x.id !== item.id))}
                  className="h-8 w-8 rounded-lg border border-rose-200 text-rose-600 hover:bg-rose-50 flex items-center justify-center cursor-pointer"
                >
                  <Trash2 className="size-3.5" />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <form onSubmit={handleAddCustom} className="pt-2 border-t border-warmborder flex flex-wrap items-center gap-2 text-xs">
        <CustomDropdown
          ariaLabel="Jenis kegiatan tambahan"
          value={newType}
          onChange={(val) => setNewType(val as 'Tambahan' | 'Izin')}
          variant="compact"
          className="w-36"
          triggerClassName="min-h-[34px] text-[11px] bg-[#F5FAF6]"
          options={[
            { value: 'Tambahan', label: 'Kegiatan Lain' },
            { value: 'Izin', label: 'Izin Resmi' },
          ]}
        />
        <input
          type="text"
          value={newTitle}
          onChange={(e) => setNewTitle(e.target.value)}
          placeholder={newType === 'Izin' ? 'Jenis izin (mis. Izin sakit / urusan keluarga)' : 'Tambah kegiatan di luar playbook...'}
          className="flex-1 min-w-[180px] h-8 px-2.5 rounded-lg border border-warmborder bg-white text-espresso"
        />
        <input
          type="text"
          value={newNote}
          onChange={(e) => setNewNote(e.target.value)}
          placeholder="Keterangan singkat"
          className="w-40 sm:w-48 h-8 px-2.5 rounded-lg border border-warmborder bg-white text-espresso"
        />
        <button
          type="submit"
          className="h-8 px-3 rounded-lg bg-espresso hover:bg-espresso/90 text-white font-bold inline-flex items-center gap-1 cursor-pointer"
        >
          <Plus className="size-3.5" />
          <span>Tambah</span>
        </button>
      </form>
    </section>
  );
};
