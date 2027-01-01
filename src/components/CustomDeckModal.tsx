import React, { useEffect, useState } from 'react';
import { BookOpen, Check, Lock, Pencil, Plus, Trash2, X } from 'lucide-react';
import type { AgeTier, PromptCard, WordPack } from '../types/game';
import { soundEngine } from '../audio/soundEngine';
import { TactileButton } from './TactileButton';

export interface CustomDeckModalProps {
  open: boolean;
  customPacks: WordPack[];
  onClose: () => void;
  onAddPack: (pack: WordPack) => boolean;
  onUpdatePack: (pack: WordPack) => boolean;
  onDeletePack: (packId: string) => boolean;
}

interface DraftItem {
  id: string;
  display: string;
  category: string;
  ageTier: AgeTier;
  emoji: string;
  hint: string;
}

const FALLBACK_DISTRACTORS: readonly string[] = [
  'Kucing',
  'Bakso',
  'Sepeda',
  'Bantal',
  'Pelangi',
  'Gajah',
  'Pisang',
  'Pensil',
];

const BUILT_IN_LABELS: readonly string[] = [
  'Hewan & Satwa Nusantara',
  'Makanan & Jajanan Indonesia',
  'Benda & Aktivitas Sehari-hari',
];

function buildPromptChoices(display: string, allDisplays: string[]): [string, string, string, string] {
  const targetNorm = display.trim().toLowerCase();
  const distractors: string[] = [];
  const candidates = [...allDisplays, ...FALLBACK_DISTRACTORS];

  for (const c of candidates) {
    const clean = c.trim();
    const norm = clean.toLowerCase();
    if (!clean || norm === targetNorm) continue;
    if (distractors.some((d) => d.toLowerCase() === norm)) continue;
    distractors.push(clean);
    if (distractors.length === 3) break;
  }

  return [display, distractors[0] ?? 'Bola', distractors[1] ?? 'Buku', distractors[2] ?? 'Topi'];
}

function makeWordKey(display: string): string {
  const clean = display.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return clean || 'KATA';
}

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const CustomDeckModal: React.FC<CustomDeckModalProps> = ({
  open,
  customPacks,
  onClose,
  onAddPack,
  onUpdatePack,
  onDeletePack,
}) => {
  const [view, setView] = useState<'LIST' | 'EDITOR'>('LIST');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const [title, setTitle] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [items, setItems] = useState<DraftItem[]>([]);

  const [wordInput, setWordInput] = useState<string>('');
  const [hintInput, setHintInput] = useState<string>('');
  const [tierInput, setTierInput] = useState<AgeTier>('SD');
  const [bulkMode, setBulkMode] = useState<boolean>(false);
  const [bulkText, setBulkText] = useState<string>('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) {
      setView('LIST');
      setEditingId(null);
      setConfirmDeleteId(null);
      setErrorMsg(null);
    }
  }, [open]);

  if (!open) return null;

  const openCreateForm = () => {
    soundEngine.play('tap');
    setEditingId(null);
    setTitle('');
    setDescription('');
    setItems([]);
    setWordInput('');
    setHintInput('');
    setTierInput('SD');
    setBulkMode(false);
    setBulkText('');
    setErrorMsg(null);
    setView('EDITOR');
  };

  const openEditForm = (pack: WordPack) => {
    if (pack.isBuiltIn) return;
    soundEngine.play('tap');
    setEditingId(pack.id);
    setTitle(pack.title);
    setDescription(pack.description);
    setItems(
      pack.items.map((item) => ({
        id: item.id,
        display: item.display,
        category: item.category,
        ageTier: item.ageTier,
        emoji: item.emoji || '⭐',
        hint: item.hint || '',
      }))
    );
    setWordInput('');
    setHintInput('');
    setTierInput('SD');
    setBulkMode(false);
    setBulkText('');
    setErrorMsg(null);
    setView('EDITOR');
  };

  const handleAddSingleItem = () => {
    const clean = wordInput.trim();
    if (!clean) {
      soundEngine.play('skip');
      setErrorMsg('Ketik kata terlebih dahulu.');
      return;
    }
    if (items.some((i) => i.display.toLowerCase() === clean.toLowerCase())) {
      soundEngine.play('skip');
      setErrorMsg('Kata tersebut sudah ada di dalam deck ini.');
      return;
    }
    soundEngine.play('tap');
    setItems((prev) => [
      ...prev,
      {
        id: makeId('cw'),
        display: clean.slice(0, 28),
        category: title.trim().slice(0, 20) || 'Keluarga',
        ageTier: tierInput,
        emoji: '⭐',
        hint: hintInput.trim().slice(0, 60) || `Kata spesial dari deck ${title.trim() || 'Keluarga'}.`,
      },
    ]);
    setWordInput('');
    setHintInput('');
    setErrorMsg(null);
  };

  const handleAddBulkItems = () => {
    const lines = bulkText
      .split(/[\n,]+/)
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      soundEngine.play('skip');
      setErrorMsg('Tulis minimal 1 kata (pisahkan dengan baris baru atau koma).');
      return;
    }
    const existingNorms = new Set(items.map((i) => i.display.toLowerCase()));
    const added: DraftItem[] = [];
    for (const raw of lines) {
      const clean = raw.slice(0, 28);
      const norm = clean.toLowerCase();
      if (existingNorms.has(norm)) continue;
      existingNorms.add(norm);
      added.push({
        id: makeId('cw'),
        display: clean,
        category: title.trim().slice(0, 20) || 'Keluarga',
        ageTier: tierInput,
        emoji: '⭐',
        hint: `Kata spesial dari deck ${title.trim() || 'Keluarga'}.`,
      });
    }
    if (added.length === 0) {
      soundEngine.play('skip');
      setErrorMsg('Semua kata yang dimasukkan sudah ada di deck.');
      return;
    }
    soundEngine.play('correct');
    setItems((prev) => [...prev, ...added]);
    setBulkText('');
    setBulkMode(false);
    setErrorMsg(null);
  };

  const handleRemoveDraftItem = (id: string) => {
    soundEngine.play('tap');
    setItems((prev) => prev.filter((item) => item.id !== id));
  };

  const handleSavePack = () => {
    const cleanTitle = title.trim().slice(0, 28);
    if (!cleanTitle) {
      soundEngine.play('skip');
      setErrorMsg('Beri nama untuk deck kustommu terlebih dahulu.');
      return;
    }
    if (items.length < 3) {
      soundEngine.play('skip');
      setErrorMsg('Tambahkan minimal 3 kata agar seru dimainkan.');
      return;
    }

    const allDisplays = items.map((i) => i.display);
    const promptItems: PromptCard[] = items.map((item) => ({
      id: item.id,
      word: makeWordKey(item.display),
      display: item.display,
      category: cleanTitle,
      ageTier: item.ageTier,
      emoji: item.emoji || '⭐',
      hint: item.hint || `Kata dari deck ${cleanTitle}.`,
      choices: buildPromptChoices(item.display, allDisplays),
    }));

    const pack: WordPack = {
      id: editingId ?? makeId('custom'),
      title: cleanTitle,
      description: description.trim().slice(0, 60) || 'Deck buatan keluarga',
      isBuiltIn: false,
      schemaVersion: 1,
      items: promptItems,
    };

    const ok = editingId ? onUpdatePack(pack) : onAddPack(pack);
    if (!ok) {
      soundEngine.play('skip');
      setErrorMsg('Deck gagal disimpan. Pastikan nama dan data valid.');
      return;
    }

    soundEngine.play('correct');
    setView('LIST');
    setEditingId(null);
    setErrorMsg(null);
  };

  const handleDeleteConfirmed = (packId: string) => {
    const ok = onDeletePack(packId);
    if (ok) {
      soundEngine.play('tap');
      setConfirmDeleteId(null);
    } else {
      soundEngine.play('skip');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Kelola Deck Kata Sendiri"
      className="fixed inset-0 z-50 bg-[#1A2238]/60 flex items-center justify-center p-4 mb-safe-overlay"
    >
      <div className="mb-surface w-full max-w-md max-h-[88dvh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 border-b-2 border-[#E2E8F0] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-5 h-5 text-[#0072B2] shrink-0" />
            <h2 className="text-lg font-black text-[#1A2238] truncate">
              {view === 'LIST'
                ? 'Deck Kata Keluarga'
                : editingId
                ? 'Ubah Deck Kustom'
                : 'Buat Deck Baru'}
            </h2>
          </div>
          <button
            type="button"
            onClick={() => {
              soundEngine.play('tap');
              if (view === 'EDITOR') setView('LIST');
              else onClose();
            }}
            aria-label="Tutup"
            className="min-w-[44px] min-h-[44px] rounded-xl border-2 border-[#E2E8F0] bg-[#FFFBF2] text-[#1A2238] flex items-center justify-center shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 overflow-y-auto flex-1 flex flex-col gap-3.5">
          {view === 'LIST' ? (
            <>
              <p className="text-xs font-semibold text-[#4A5568]">
                Deck kustom tersimpan otomatis di perangkat ini dan langsung bisa dipakai di{' '}
                <strong>Tebak di Kepala</strong>, <strong>ABC 5 Dasar</strong>,{' '}
                <strong>Tebak Gaya</strong>, dan <strong>Just One Co-op</strong>.
              </p>

              <TactileButton variant="primary" onClick={openCreateForm} className="w-full">
                <Plus className="w-5 h-5" />
                Buat Deck Sendiri
              </TactileButton>

              <div className="flex flex-col gap-2">
                <span className="text-xs font-extrabold uppercase tracking-wide text-[#4A5568]">
                  Deck Kustom ({customPacks.length})
                </span>
                {customPacks.length === 0 ? (
                  <div className="rounded-2xl border-2 border-dashed border-[#CBD5E1] bg-[#FFFBF2] p-4 text-center text-xs font-bold text-[#4A5568]">
                    Belum ada deck kustom. Yuk buat daftar kata favorit keluarga!
                  </div>
                ) : (
                  customPacks.map((pack) => (
                    <div
                      key={pack.id}
                      className="rounded-2xl border-2 border-[#E2E8F0] bg-[#FFFBF2] p-3 flex flex-col gap-2"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="text-sm font-black text-[#1A2238] truncate">
                            {pack.title}
                          </div>
                          <div className="text-xs font-semibold text-[#4A5568]">
                            {pack.items.length} kata • {pack.description}
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => openEditForm(pack)}
                            aria-label={`Ubah ${pack.title}`}
                            className="min-w-[38px] min-h-[38px] rounded-xl border-2 border-[#E2E8F0] bg-white text-[#0072B2] flex items-center justify-center"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              soundEngine.play('tap');
                              setConfirmDeleteId(pack.id);
                            }}
                            aria-label={`Hapus ${pack.title}`}
                            className="min-w-[38px] min-h-[38px] rounded-xl border-2 border-[#E2E8F0] bg-white text-[#D55E00] flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {confirmDeleteId === pack.id && (
                        <div className="rounded-xl bg-[#D55E00]/10 border border-[#D55E00]/40 p-2.5 flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-[#A34800]">
                            Hapus deck ini?
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded-lg bg-white border border-[#E2E8F0] px-2.5 py-1 text-xs font-extrabold text-[#4A5568]"
                            >
                              Batal
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteConfirmed(pack.id)}
                              className="rounded-lg bg-[#D55E00] px-2.5 py-1 text-xs font-extrabold text-white"
                            >
                              Hapus
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>

              <div className="flex flex-col gap-1.5 pt-1">
                <span className="text-xs font-extrabold uppercase tracking-wide text-[#4A5568]">
                  Paket Bawaan (Dilindungi)
                </span>
                {BUILT_IN_LABELS.map((label) => (
                  <div
                    key={label}
                    className="rounded-xl border border-[#E2E8F0] bg-white px-3 py-2 flex items-center justify-between text-xs font-bold text-[#4A5568]"
                  >
                    <span>{label}</span>
                    <span className="inline-flex items-center gap-1 text-[10px] font-extrabold text-[#0072B2]">
                      <Lock className="w-3 h-3" />
                      Bawaan
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <>
              <div className="flex flex-col gap-1.5">
                <label htmlFor="deck-title" className="text-xs font-extrabold text-[#4A5568]">
                  Nama Deck
                </label>
                <input
                  id="deck-title"
                  type="text"
                  value={title}
                  maxLength={28}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setErrorMsg(null);
                  }}
                  placeholder="Contoh: Liburan Keluarga"
                  className="min-h-[46px] rounded-xl border-2 border-[#E2E8F0] bg-[#FFFBF2] px-3 text-sm font-extrabold text-[#1A2238] focus:border-[#0072B2] focus:outline-none"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="deck-desc" className="text-xs font-extrabold text-[#4A5568]">
                  Deskripsi Singkat (Opsional)
                </label>
                <input
                  id="deck-desc"
                  type="text"
                  value={description}
                  maxLength={60}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Contoh: Kenangan rumah nenek"
                  className="min-h-[44px] rounded-xl border-2 border-[#E2E8F0] bg-[#FFFBF2] px-3 text-sm font-bold text-[#1A2238] focus:border-[#0072B2] focus:outline-none"
                />
              </div>

              <div className="rounded-2xl border-2 border-[#E2E8F0] bg-[#FFFBF2] p-3 flex flex-col gap-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold text-[#1A2238]">Tambah Kata</span>
                  <div className="flex items-center gap-1.5">
                    {(['SD', 'SMP'] as const).map((tier) => (
                      <button
                        key={tier}
                        type="button"
                        onClick={() => setTierInput(tier)}
                        className={`px-2 py-1 rounded-lg text-[11px] font-extrabold border ${
                          tierInput === tier
                            ? 'bg-[#1A2238] border-[#1A2238] text-white'
                            : 'bg-white border-[#E2E8F0] text-[#4A5568]'
                        }`}
                      >
                        {tier}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => {
                        soundEngine.play('tap');
                        setBulkMode((prev) => !prev);
                      }}
                      className="text-[11px] font-extrabold text-[#0072B2] underline ml-1"
                    >
                      {bulkMode ? 'Satu-satu' : 'Banyak'}
                    </button>
                  </div>
                </div>

                {bulkMode ? (
                  <div className="flex flex-col gap-2">
                    <textarea
                      rows={3}
                      value={bulkText}
                      onChange={(e) => setBulkText(e.target.value)}
                      placeholder={'Tulis 1 kata per baris atau pisah koma:\nBakso\nKucing\nNenek'}
                      className="rounded-xl border-2 border-[#E2E8F0] bg-white px-3 py-2 text-sm font-bold text-[#1A2238] focus:border-[#0072B2] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleAddBulkItems}
                      className="min-h-[42px] rounded-xl bg-[#0072B2] text-white text-xs font-extrabold"
                    >
                      Tambahkan Semua
                    </button>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <input
                        id="deck-word-input"
                        type="text"
                        value={wordInput}
                        maxLength={28}
                        onChange={(e) => {
                          setWordInput(e.target.value);
                          setErrorMsg(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddSingleItem();
                          }
                        }}
                        placeholder="Ketik kata..."
                        className="flex-1 min-h-[44px] rounded-xl border-2 border-[#E2E8F0] bg-white px-3 text-sm font-extrabold text-[#1A2238] focus:border-[#0072B2] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleAddSingleItem}
                        className="min-h-[44px] px-3.5 rounded-xl bg-[#0072B2] text-white text-xs font-extrabold shrink-0"
                      >
                        + Kata
                      </button>
                    </div>
                    <input
                      type="text"
                      value={hintInput}
                      maxLength={60}
                      onChange={(e) => setHintInput(e.target.value)}
                      placeholder="Petunjuk singkat (opsional)"
                      className="min-h-[40px] rounded-xl border border-[#E2E8F0] bg-white px-3 text-xs font-semibold text-[#4A5568] focus:border-[#0072B2] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-extrabold text-[#4A5568]">
                  Daftar Kata ({items.length}) — minimal 3 kata
                </span>
                <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto">
                  {items.map((item) => (
                    <span
                      key={item.id}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#0072B2]/40 bg-[#0072B2]/10 px-2.5 py-1 text-xs font-extrabold text-[#1A2238]"
                    >
                      <span>{item.display}</span>
                      <span className="text-[10px] text-[#4A5568]">({item.ageTier})</span>
                      <button
                        type="button"
                        aria-label={`Hapus ${item.display}`}
                        onClick={() => handleRemoveDraftItem(item.id)}
                        className="text-[#D55E00] ml-0.5"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              {errorMsg && (
                <p className="rounded-xl bg-[#D55E00]/12 px-3 py-2 text-xs font-extrabold text-[#D55E00]">
                  {errorMsg}
                </p>
              )}

              <div className="grid grid-cols-2 gap-2 pt-1">
                <TactileButton variant="neutral" onClick={() => setView('LIST')}>
                  Batal
                </TactileButton>
                <TactileButton variant="correct" onClick={handleSavePack}>
                  <Check className="w-4 h-4" />
                  Simpan Deck
                </TactileButton>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
