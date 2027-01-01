import { ChangeEvent, FormEvent, useRef, useState } from 'react';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { User } from 'firebase/auth';
import { CalendarHeart, Camera, Heart, Pin, Plus, Trash2 } from 'lucide-react';
import { AppLang, STRINGS } from '../lib/i18n';
import { compressImageToDataUrl } from '../lib/mediaUtils';
import {
  addCountdown,
  addMemory,
  CountdownItem,
  deleteCountdown,
  deleteMemory,
  MemoryItem,
  toggleMemoryPinned,
} from '../lib/memoryService';

interface MemoriesViewProps {
  spaceId: string;
  user: User;
  lang: AppLang;
  myName: string;
  memories: MemoryItem[];
  countdowns: CountdownItem[];
}

export function MemoriesView({
  spaceId,
  user,
  lang,
  myName,
  memories,
  countdowns,
}: MemoriesViewProps) {
  const t = STRINGS[lang];
  const todayKey = format(new Date(), 'yyyy-MM-dd');

  const [showMemoryForm, setShowMemoryForm] = useState(false);
  const [kind, setKind] = useState<'note' | 'photo' | 'milestone'>('note');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [memoryDate, setMemoryDate] = useState(todayKey);
  const [mediaData, setMediaData] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const photoRef = useRef<HTMLInputElement>(null);

  const [cdTitle, setCdTitle] = useState('');
  const [cdDate, setCdDate] = useState(todayKey);
  const [cdEmoji, setCdEmoji] = useState('♡');
  const [cdSaving, setCdSaving] = useState(false);

  const handlePhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    try {
      const dataUrl = await compressImageToDataUrl(file, 800, 320000);
      setMediaData(dataUrl);
      setKind('photo');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
    }
  };

  const handleSaveMemory = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || saving) return;
    setError('');
    setSaving(true);
    try {
      await addMemory(spaceId, user, myName, {
        kind: mediaData ? 'photo' : kind,
        title,
        body,
        memoryDate,
        mediaData: mediaData || undefined,
      });
      setTitle('');
      setBody('');
      setMediaData('');
      setMemoryDate(todayKey);
      setShowMemoryForm(false);
    } catch {
      setError('Could not save memory. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCountdown = async (e: FormEvent) => {
    e.preventDefault();
    if (!cdTitle.trim() || !cdDate || cdSaving) return;
    setCdSaving(true);
    try {
      await addCountdown(spaceId, user, cdTitle, cdDate, cdEmoji || '♡');
      setCdTitle('');
      setCdDate(todayKey);
    } finally {
      setCdSaving(false);
    }
  };

  return (
    <div className="space-y-8 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#6B5F56]">
            Locked strictly for just the two of you · <span className="font-tamil">நமது நினைவுகள்</span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl text-[#2B2420] mt-1">
            {t.memoriesTitle}
          </h1>
        </div>
        <button
          type="button"
          onClick={() => setShowMemoryForm((v) => !v)}
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] min-h-[44px] self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          Add memory
        </button>
      </div>

      {/* Shared Countdowns */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
        <div className="flex items-center gap-2">
          <CalendarHeart className="w-4 h-4 text-[#B85D6E]" />
          <h2 className="font-display text-xl text-[#2B2420]">Special dates &amp; countdowns</h2>
        </div>

        {countdowns.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {countdowns.map((cd) => {
              const diff = differenceInCalendarDays(parseISO(cd.targetDate), parseISO(todayKey));
              const label =
                diff > 0
                  ? `${diff} day${diff === 1 ? '' : 's'} to go`
                  : diff === 0
                  ? 'Today!'
                  : `${Math.abs(diff)} day${Math.abs(diff) === 1 ? '' : 's'} ago`;
              return (
                <div
                  key={cd.id}
                  className="p-4 rounded-xl bg-[#F9EBEF]/65 border border-[#E9CFD6] flex items-start justify-between gap-2"
                >
                  <div>
                    <p className="text-sm font-medium text-[#2B2420]">
                      <span className="mr-1.5">{cd.emoji || '♡'}</span>
                      {cd.title}
                    </p>
                    <p className="font-mono-nums text-lg font-semibold text-[#964555] mt-1">
                      {label}
                    </p>
                    <p className="text-[11px] text-[#6B5F56] font-mono-nums">
                      {format(parseISO(cd.targetDate), 'MMM d, yyyy')}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void deleteCountdown(spaceId, cd.id)}
                    aria-label="Remove countdown"
                    className="p-1 text-[#6B5F56] hover:text-[#964555]"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <form onSubmit={(e) => void handleSaveCountdown(e)} className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-2">
          <input
            type="text"
            value={cdEmoji}
            maxLength={4}
            onChange={(e) => setCdEmoji(e.target.value)}
            aria-label="Emoji"
            className="sm:col-span-1 px-2 py-2 rounded-xl border border-[#DCD2C7] text-center text-sm bg-[#FAF6F1]/50 min-h-[40px]"
          />
          <input
            type="text"
            value={cdTitle}
            maxLength={100}
            onChange={(e) => setCdTitle(e.target.value)}
            placeholder="Next date, birthday, anniversary..."
            className="sm:col-span-5 px-3.5 py-2 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[40px]"
          />
          <input
            type="date"
            value={cdDate}
            onChange={(e) => setCdDate(e.target.value)}
            className="sm:col-span-4 px-3 py-2 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 min-h-[40px]"
          />
          <button
            type="submit"
            disabled={cdSaving || !cdTitle.trim()}
            className="sm:col-span-2 px-4 py-2 rounded-xl bg-[#2B2420] text-white text-xs font-medium hover:bg-[#3F3631] disabled:opacity-40 min-h-[40px]"
          >
            Add date
          </button>
        </form>
      </section>

      {/* Add Memory Form */}
      {showMemoryForm && (
        <form
          onSubmit={(e) => void handleSaveMemory(e)}
          className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-xl text-[#2B2420]">Save a keepsake</h2>
            <div className="inline-flex gap-1 p-1 rounded-lg bg-[#F3ECE3]">
              {(['note', 'photo', 'milestone'] as const).map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setKind(k)}
                  className={`px-3 py-1 rounded-md text-xs font-medium capitalize ${
                    kind === k ? 'bg-white text-[#2B2420]' : 'text-[#6B5F56]'
                  }`}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              type="text"
              value={title}
              maxLength={120}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Title (e.g., First coffee together)"
              className="sm:col-span-2 px-3.5 py-2.5 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[42px]"
            />
            <input
              type="date"
              value={memoryDate}
              onChange={(e) => setMemoryDate(e.target.value)}
              className="px-3 py-2.5 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 min-h-[42px]"
            />
          </div>

          <textarea
            rows={3}
            maxLength={1200}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Write the story, feeling, or love note behind this moment..."
            className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 focus:bg-white focus:border-[#B85D6E] focus:outline-none"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <input
                ref={photoRef}
                type="file"
                accept="image/*"
                onChange={(e) => void handlePhoto(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => photoRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#DCD2C7] text-xs font-medium text-[#2B2420] hover:bg-[#FAF6F1] min-h-[38px]"
              >
                <Camera className="w-3.5 h-3.5" />
                {mediaData ? 'Change photo' : 'Attach photo'}
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowMemoryForm(false)}
                className="px-4 py-2 rounded-xl border border-[#DCD2C7] text-xs font-medium text-[#6B5F56] min-h-[38px]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving || !title.trim()}
                className="px-5 py-2 rounded-xl bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555] disabled:opacity-50 min-h-[38px]"
              >
                {saving ? 'Saving...' : 'Save memory'}
              </button>
            </div>
          </div>

          {mediaData && (
            <img src={mediaData} alt="Preview" className="w-40 h-40 object-cover rounded-xl border border-[#E8DFD5]" />
          )}
          {error && <p className="text-xs text-[#964555]">{error}</p>}
        </form>
      )}

      {/* Timeline Grid */}
      {memories.length === 0 ? (
        <div className="bg-white border border-[#E8DFD5] rounded-2xl p-10 text-center space-y-2">
          <Heart className="w-7 h-7 fill-[#F3DCE3] text-[#B85D6E] mx-auto" />
          <p className="font-display italic text-xl text-[#2B2420]">Your timeline starts here</p>
          <p className="text-xs text-[#6B5F56] max-w-sm mx-auto leading-relaxed">
            Save favorite photos, milestones, and pinned love notes in a vault only you two can open.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {memories.map((item) => (
            <article
              key={item.id}
              className={`bg-white border rounded-2xl overflow-hidden flex flex-col ${
                item.pinned ? 'border-[#E9CFD6] ring-1 ring-[#F9EBEF]' : 'border-[#E8DFD5]'
              }`}
            >
              {item.mediaData && (
                <img
                  src={item.mediaData}
                  alt={item.title}
                  className="w-full h-56 object-cover bg-[#FAF6F1]"
                />
              )}
              <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                <div className="space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-mono-nums text-[#6B5F56]">
                        {format(parseISO(item.memoryDate), 'MMM d, yyyy')} · {item.authorName}
                      </p>
                      <h3 className="font-display text-xl text-[#2B2420] leading-snug">
                        {item.title}
                      </h3>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => void toggleMemoryPinned(spaceId, item)}
                        aria-label={item.pinned ? 'Unpin memory' : 'Pin memory'}
                        className={`p-1.5 rounded-lg ${
                          item.pinned ? 'text-[#B85D6E] bg-[#F9EBEF]' : 'text-[#6B5F56] hover:bg-[#FAF6F1]'
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteMemory(spaceId, item.id)}
                        aria-label="Delete memory"
                        className="p-1.5 rounded-lg text-[#6B5F56] hover:text-[#964555] hover:bg-[#FAF6F1]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                  {item.body && (
                    <p className="text-sm text-[#6B5F56] leading-relaxed whitespace-pre-wrap">
                      {item.body}
                    </p>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
