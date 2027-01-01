import { ChangeEvent, FormEvent, useMemo, useRef, useState } from 'react';
import { differenceInCalendarDays, format, parseISO } from 'date-fns';
import { User } from 'firebase/auth';
import {
  CalendarHeart,
  Camera,
  CheckCircle2,
  Circle,
  Heart,
  Lock,
  MailOpen,
  Pin,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { CycleSnapshot } from '../lib/analytics';
import {
  CAPSULE_TRIGGER_OPTIONS,
  CapsuleTrigger,
  describeCapsuleTrigger,
  encodeBucketTitle,
  encodeCapsuleTitle,
  encodeLoveJarTitle,
  getOnThisDayMemories,
  isCapsuleUnlocked,
  ParsedBucketItem,
  ParsedCapsule,
  ParsedLoveJarNote,
  parseMemoryCategory,
  STARTER_LOVE_JAR_NOTES,
} from '../lib/coupleFeatures';
import { AppLang, STRINGS } from '../lib/i18n';
import { compressImageToDataUrl } from '../lib/mediaUtils';
import {
  addCountdown,
  addMemory,
  CareSignal,
  CountdownItem,
  deleteCountdown,
  deleteMemory,
  MemoryItem,
  toggleMemoryPinned,
  updateMemoryFields,
} from '../lib/memoryService';
import { DailyLog } from '../types/health';
import { VoiceNoteRecorder } from './VoiceNoteRecorder';

interface MemoriesViewProps {
  spaceId: string;
  user: User;
  lang: AppLang;
  myName: string;
  memories: MemoryItem[];
  countdowns: CountdownItem[];
  snapshot?: CycleSnapshot;
  todayLog?: DailyLog;
  careSignals?: CareSignal[];
  isPartnerView?: boolean;
}

type VaultTab = 'timeline' | 'capsules' | 'bucket';

export function MemoriesView({
  spaceId,
  user,
  lang,
  myName,
  memories,
  countdowns,
  snapshot,
  todayLog,
  careSignals = [],
  isPartnerView = false,
}: MemoriesViewProps) {
  const t = STRINGS[lang];
  const todayKey = format(new Date(), 'yyyy-MM-dd');

  const [tab, setTab] = useState<VaultTab>('timeline');

  // Timeline Keepsake Form
  const [showMemoryForm, setShowMemoryForm] = useState(false);
  const [kind, setKind] = useState<'note' | 'photo' | 'milestone'>('note');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [memoryDate, setMemoryDate] = useState(todayKey);
  const [mediaData, setMediaData] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const photoRef = useRef<HTMLInputElement>(null);

  // Countdown Form
  const [cdTitle, setCdTitle] = useState('');
  const [cdDate, setCdDate] = useState(todayKey);
  const [cdEmoji, setCdEmoji] = useState('♡');
  const [cdSaving, setCdSaving] = useState(false);

  // Open-When Capsule Form
  const [capTriggerMode, setCapTriggerMode] = useState<'preset' | 'date'>('preset');
  const [capPreset, setCapPreset] = useState<CapsuleTrigger>('period-day1');
  const [capDate, setCapDate] = useState(todayKey);
  const [capTitle, setCapTitle] = useState('');
  const [capBody, setCapBody] = useState('');
  const [capAudio, setCapAudio] = useState('');
  const [capSaving, setCapSaving] = useState(false);
  const [peekedIds, setPeekedIds] = useState<Record<string, boolean>>({});

  // Custom Love Jar Form
  const [jarHeadline, setJarHeadline] = useState('');
  const [jarBody, setJarBody] = useState('');
  const [jarSaving, setJarSaving] = useState(false);

  // Shared Bucket List Form
  const [bucketTitle, setBucketTitle] = useState('');
  const [bucketBody, setBucketBody] = useState('');
  const [bucketSaving, setBucketSaving] = useState(false);
  const [completingBucketId, setCompletingBucketId] = useState<string | null>(null);
  const bucketPhotoInputRef = useRef<HTMLInputElement>(null);

  const { standardMemories, capsules, loveJarNotes, bucketItems, onThisDay } = useMemo(() => {
    const std: MemoryItem[] = [];
    const caps: ParsedCapsule[] = [];
    const jar: ParsedLoveJarNote[] = [];
    const buck: ParsedBucketItem[] = [];

    for (const m of memories) {
      const cat = parseMemoryCategory(m);
      if (cat.type === 'standard') std.push(cat.memory);
      else if (cat.type === 'capsule') caps.push(cat.capsule);
      else if (cat.type === 'lovejar') jar.push(cat.note);
      else if (cat.type === 'bucket') buck.push(cat.bucket);
    }

    return {
      standardMemories: std,
      capsules: caps,
      loveJarNotes: jar,
      bucketItems: buck,
      onThisDay: getOnThisDayMemories(memories, todayKey),
    };
  }, [memories, todayKey]);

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

  const handleSaveCapsule = async (e: FormEvent) => {
    e.preventDefault();
    if (!capTitle.trim() || (!capBody.trim() && !capAudio) || capSaving) return;
    setCapSaving(true);
    const trigger: CapsuleTrigger =
      capTriggerMode === 'date' ? (`date:${capDate}` as CapsuleTrigger) : capPreset;
    try {
      await addMemory(spaceId, user, myName, {
        kind: 'note',
        title: encodeCapsuleTitle(trigger, capTitle),
        body: capBody,
        memoryDate: capTriggerMode === 'date' ? capDate : todayKey,
        mediaData: capAudio || undefined,
      });
      setCapTitle('');
      setCapBody('');
      setCapAudio('');
    } finally {
      setCapSaving(false);
    }
  };

  const handleSaveJarNote = async (e: FormEvent) => {
    e.preventDefault();
    if (!jarBody.trim() || jarSaving) return;
    setJarSaving(true);
    try {
      await addMemory(spaceId, user, myName, {
        kind: 'note',
        title: encodeLoveJarTitle(jarHeadline || 'Why I love you today'),
        body: jarBody,
        memoryDate: todayKey,
      });
      setJarHeadline('');
      setJarBody('');
    } finally {
      setJarSaving(false);
    }
  };

  const handleSaveBucket = async (e: FormEvent) => {
    e.preventDefault();
    if (!bucketTitle.trim() || bucketSaving) return;
    setBucketSaving(true);
    try {
      await addMemory(spaceId, user, myName, {
        kind: 'milestone',
        title: encodeBucketTitle(false, bucketTitle),
        body: bucketBody,
        memoryDate: todayKey,
      });
      setBucketTitle('');
      setBucketBody('');
    } finally {
      setBucketSaving(false);
    }
  };

  const handleToggleBucket = async (item: ParsedBucketItem) => {
    await updateMemoryFields(spaceId, item.memory.id, {
      title: encodeBucketTitle(!item.done, item.title),
    });
  };

  const handleBucketProofPhoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    const targetId = completingBucketId;
    setCompletingBucketId(null);
    if (!file || !targetId) return;
    const item = bucketItems.find((b) => b.memory.id === targetId);
    if (!item) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 760, 310000);
      await addMemory(spaceId, user, myName, {
        kind: 'photo',
        title: encodeBucketTitle(true, item.title),
        body: item.memory.body,
        memoryDate: todayKey,
        mediaData: dataUrl,
        pinned: item.memory.pinned,
      });
      await deleteMemory(spaceId, item.memory.id);
    } catch {
      // Ignore failed photo compression
    }
  };

  const isAudioData = (data?: string) => Boolean(data && data.startsWith('data:audio'));

  return (
    <div className="space-y-7 animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs text-[#6B5F56]">
            Locked strictly for just the two of you · <span className="font-tamil">நமது நினைவுகள்</span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl text-[#2B2420] mt-1">
            {t.memoriesTitle}
          </h1>
        </div>
        {tab === 'timeline' && (
          <button
            type="button"
            onClick={() => setShowMemoryForm((v) => !v)}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#B85D6E] text-white text-sm font-medium hover:bg-[#964555] min-h-[44px] self-start sm:self-auto"
          >
            <Plus className="w-4 h-4" />
            Add memory
          </button>
        )}
      </div>

      {/* Vault Section Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-[#F3ECE3] rounded-xl overflow-x-auto no-scrollbar max-w-full">
        {[
          { id: 'timeline', label: `Timeline (${standardMemories.length})` },
          { id: 'capsules', label: `Open-When & Love Jar (${capsules.length + loveJarNotes.length})` },
          { id: 'bucket', label: `Bucket List (${bucketItems.length})` },
        ].map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id as VaultTab)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium whitespace-nowrap min-h-[38px] transition-colors ${
              tab === item.id ? 'bg-white text-[#2B2420] shadow-xs' : 'text-[#6B5F56] hover:text-[#2B2420]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: TIMELINE & COUNTDOWNS */}
      {tab === 'timeline' && (
        <div className="space-y-7">
          {onThisDay.length > 0 && (
            <section className="bg-[#F9EBEF]/75 border border-[#E9CFD6] rounded-2xl p-5 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#964555]">
                <Sparkles className="w-4 h-4" />
                <span>On this day in our story ♡</span>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {onThisDay.map((m) => (
                  <div key={m.id} className="bg-white border border-[#E9CFD6] rounded-xl p-4 space-y-1.5">
                    <p className="text-[11px] font-mono-nums text-[#6B5F56]">
                      {format(parseISO(m.memoryDate), 'MMM d, yyyy')} · {m.authorName}
                    </p>
                    <p className="font-display text-lg text-[#2B2420]">{m.title}</p>
                    {m.body && <p className="text-xs text-[#6B5F56] leading-relaxed">{m.body}</p>}
                  </div>
                ))}
              </div>
            </section>
          )}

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
          {standardMemories.length === 0 ? (
            <div className="bg-white border border-[#E8DFD5] rounded-2xl p-10 text-center space-y-2">
              <Heart className="w-7 h-7 fill-[#F3DCE3] text-[#B85D6E] mx-auto" />
              <p className="font-display italic text-xl text-[#2B2420]">Your timeline starts here</p>
              <p className="text-xs text-[#6B5F56] max-w-sm mx-auto leading-relaxed">
                Save favorite photos, milestones, and pinned love notes in a vault only you two can open.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {standardMemories.map((item) => (
                <article
                  key={item.id}
                  className={`bg-white border rounded-2xl overflow-hidden flex flex-col ${
                    item.pinned ? 'border-[#E9CFD6] ring-1 ring-[#F9EBEF]' : 'border-[#E8DFD5]'
                  }`}
                >
                  {item.mediaData && !isAudioData(item.mediaData) && (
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
                      {item.mediaData && isAudioData(item.mediaData) && (
                        <audio controls src={item.mediaData} className="w-full h-9 pt-1" preload="metadata" />
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: OPEN-WHEN TIME CAPSULES & LOVE JAR */}
      {tab === 'capsules' && (
        <div className="space-y-7">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Seal an Open-When Capsule */}
            <form
              onSubmit={(e) => void handleSaveCapsule(e)}
              className="lg:col-span-7 bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <MailOpen className="w-4 h-4 text-[#B85D6E]" />
                <div>
                  <h2 className="font-display text-xl text-[#2B2420]">Seal an “Open When…” Time Capsule</h2>
                  <p className="text-xs text-[#6B5F56]">
                    Write a note (or attach a voice recording) that unlocks automatically on her toughest days or a special date.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCapTriggerMode('preset')}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium min-h-[36px] ${
                    capTriggerMode === 'preset'
                      ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555]'
                      : 'bg-white border-[#E8DFD5] text-[#6B5F56]'
                  }`}
                >
                  Cycle / mood trigger
                </button>
                <button
                  type="button"
                  onClick={() => setCapTriggerMode('date')}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium min-h-[36px] ${
                    capTriggerMode === 'date'
                      ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555]'
                      : 'bg-white border-[#E8DFD5] text-[#6B5F56]'
                  }`}
                >
                  Specific calendar date
                </button>
              </div>

              {capTriggerMode === 'preset' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {CAPSULE_TRIGGER_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCapPreset(opt.id)}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        capPreset === opt.id
                          ? 'bg-[#F9EBEF]/70 border-[#B85D6E]'
                          : 'bg-[#FAF6F1]/50 border-[#E8DFD5] hover:bg-[#FAF6F1]'
                      }`}
                    >
                      <p className="text-xs font-semibold text-[#2B2420]">{opt.label}</p>
                      <p className="text-[11px] text-[#6B5F56] mt-0.5">{opt.hint}</p>
                    </button>
                  ))}
                </div>
              ) : (
                <label className="block">
                  <span className="text-xs text-[#6B5F56] block mb-1">Unlock date</span>
                  <input
                    type="date"
                    value={capDate}
                    onChange={(e) => setCapDate(e.target.value)}
                    className="px-3.5 py-2 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 min-h-[40px]"
                  />
                </label>
              )}

              <input
                type="text"
                value={capTitle}
                maxLength={85}
                onChange={(e) => setCapTitle(e.target.value)}
                placeholder="Envelope label (e.g., For Day 1 cramps, Read with tea ♡)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[42px]"
              />

              <textarea
                rows={3}
                maxLength={1150}
                value={capBody}
                onChange={(e) => setCapBody(e.target.value)}
                placeholder="Write a warm reassurance letter she will open when this moment arrives..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 focus:bg-white focus:border-[#B85D6E] focus:outline-none"
              />

              <VoiceNoteRecorder
                value={capAudio}
                onChange={setCapAudio}
                label="Attach optional voice note"
                maxSeconds={22}
              />

              <button
                type="submit"
                disabled={capSaving || !capTitle.trim() || (!capBody.trim() && !capAudio)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555] disabled:opacity-45 min-h-[42px]"
              >
                {capSaving ? 'Sealing...' : 'Seal time capsule ♡'}
              </button>
            </form>

            {/* Custom Love Jar Composer */}
            <form
              onSubmit={(e) => void handleSaveJarNote(e)}
              className="lg:col-span-5 bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4"
            >
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-[#6E506B]" />
                <div>
                  <h2 className="font-display text-xl text-[#2B2420]">Add to “Why I Love You” Jar</h2>
                  <p className="text-xs text-[#6B5F56]">
                    {STARTER_LOVE_JAR_NOTES.length} starter notes are built in; every custom note you drop appears when she pulls a card on Today.
                  </p>
                </div>
              </div>

              <input
                type="text"
                value={jarHeadline}
                maxLength={85}
                onChange={(e) => setJarHeadline(e.target.value)}
                placeholder="Short title (e.g., Your laugh on rainy evenings)"
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 focus:bg-white focus:border-[#6E506B] focus:outline-none min-h-[42px]"
              />
              <textarea
                rows={3}
                maxLength={800}
                value={jarBody}
                onChange={(e) => setJarBody(e.target.value)}
                placeholder="Write a specific reason you appreciate or adore your partner today..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 focus:bg-white focus:border-[#6E506B] focus:outline-none"
              />
              <button
                type="submit"
                disabled={jarSaving || !jarBody.trim()}
                className="w-full px-4 py-2.5 rounded-xl bg-[#6E506B] text-white text-xs font-medium hover:bg-[#553C53] disabled:opacity-45 min-h-[42px]"
              >
                {jarSaving ? 'Dropping into jar...' : 'Drop note into Love Jar ♡'}
              </button>
            </form>
          </div>

          {/* Saved Open-When Capsules */}
          <section className="space-y-3">
            <h3 className="font-display text-xl text-[#2B2420]">Sealed &amp; unlocked time capsules</h3>
            {capsules.length === 0 ? (
              <div className="bg-white border border-[#E8DFD5] rounded-2xl p-6 text-xs text-[#6B5F56]">
                No “Open When…” capsules sealed yet. Write one above — it unlocks automatically on her Period Day 1, high-pain days, PMS window, or a date you pick.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {capsules.map((cap) => {
                  const unlocked = snapshot
                    ? isCapsuleUnlocked(cap.trigger, snapshot, todayLog, careSignals)
                    : cap.trigger === 'anytime';
                  const revealed = unlocked || Boolean(peekedIds[cap.memory.id]);
                  const isMine = cap.memory.ownerId === user.uid;

                  return (
                    <article
                      key={cap.memory.id}
                      className={`rounded-2xl border p-5 space-y-2.5 ${
                        revealed
                          ? 'bg-[#F9EBEF]/70 border-[#E9CFD6]'
                          : 'bg-white border-[#E8DFD5]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-[11px] font-medium text-[#964555] flex items-center gap-1">
                            {revealed ? <MailOpen className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                            {describeCapsuleTrigger(cap.trigger)} · By {cap.memory.authorName}
                          </p>
                          <h4 className="font-display text-xl text-[#2B2420] mt-0.5">{cap.title}</h4>
                        </div>
                        <button
                          type="button"
                          onClick={() => void deleteMemory(spaceId, cap.memory.id)}
                          aria-label="Delete capsule"
                          className="p-1.5 rounded-lg text-[#6B5F56] hover:text-[#964555]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {revealed ? (
                        <div className="space-y-2.5 pt-1">
                          {cap.memory.body && (
                            <p className="text-sm text-[#2B2420] leading-relaxed whitespace-pre-wrap">
                              {cap.memory.body}
                            </p>
                          )}
                          {cap.memory.mediaData && isAudioData(cap.memory.mediaData) && (
                            <audio controls src={cap.memory.mediaData} className="w-full h-9" preload="metadata" />
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                          <p className="text-xs text-[#6B5F56]">
                            Waiting gently for its moment to unlock.
                          </p>
                          <button
                            type="button"
                            onClick={() =>
                              setPeekedIds((prev) => ({ ...prev, [cap.memory.id]: true }))
                            }
                            className="text-xs font-medium text-[#964555] hover:underline"
                          >
                            {isMine || isPartnerView ? 'Preview note' : 'Need comfort early? Open anyway'}
                          </button>
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Custom Love Jar Notes List */}
          {loveJarNotes.length > 0 && (
            <section className="space-y-3">
              <h3 className="font-display text-xl text-[#2B2420]">Custom notes in your Love Jar</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {loveJarNotes.map((note) => (
                  <div
                    key={note.memory.id}
                    className="bg-white border border-[#E8DFD5] rounded-2xl p-5 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="font-display text-lg text-[#2B2420]">{note.headline}</p>
                      <p className="text-sm text-[#6B5F56] leading-relaxed whitespace-pre-wrap">
                        {note.body}
                      </p>
                      <p className="text-[11px] text-[#6B5F56]">
                        From {note.memory.authorName} · {note.memory.memoryDate}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void deleteMemory(spaceId, note.memory.id)}
                      aria-label="Delete jar note"
                      className="p-1.5 rounded-lg text-[#6B5F56] hover:text-[#964555]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {/* TAB 3: SHARED BUCKET LIST */}
      {tab === 'bucket' && (
        <div className="space-y-6">
          <form
            onSubmit={(e) => void handleSaveBucket(e)}
            className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-3"
          >
            <div>
              <h2 className="font-display text-xl text-[#2B2420]">Things Together · Shared Bucket List</h2>
              <p className="text-xs text-[#6B5F56]">
                Dream trips, cozy dates, or promises to check off together — attach a photo proof once you do them!
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={bucketTitle}
                maxLength={100}
                onChange={(e) => setBucketTitle(e.target.value)}
                placeholder="Dream or activity (e.g., Sunset beach walk & filter coffee)"
                className="sm:col-span-5 px-3.5 py-2.5 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[42px]"
              />
              <input
                type="text"
                value={bucketBody}
                maxLength={300}
                onChange={(e) => setBucketBody(e.target.value)}
                placeholder="Optional note or ideal season"
                className="sm:col-span-5 px-3.5 py-2.5 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[42px]"
              />
              <button
                type="submit"
                disabled={bucketSaving || !bucketTitle.trim()}
                className="sm:col-span-2 px-4 py-2.5 rounded-xl bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555] disabled:opacity-45 min-h-[42px]"
              >
                {bucketSaving ? 'Adding...' : 'Add dream ♡'}
              </button>
            </div>
          </form>

          <input
            ref={bucketPhotoInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => void handleBucketProofPhoto(e)}
            className="hidden"
          />

          {bucketItems.length === 0 ? (
            <div className="bg-white border border-[#E8DFD5] rounded-2xl p-8 text-center text-xs text-[#6B5F56]">
              No shared bucket-list dreams yet. Add your first trip, cafe date, or quiet ritual above!
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {bucketItems.map((item) => (
                <article
                  key={item.memory.id}
                  className={`rounded-2xl border overflow-hidden flex flex-col ${
                    item.done ? 'bg-[#EAF1EC]/55 border-[#C9D9CF]' : 'bg-white border-[#E8DFD5]'
                  }`}
                >
                  {item.memory.mediaData && !isAudioData(item.memory.mediaData) && (
                    <img
                      src={item.memory.mediaData}
                      alt={item.title}
                      className="w-full h-44 object-cover"
                    />
                  )}
                  <div className="p-5 flex items-start justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => void handleToggleBucket(item)}
                      className="flex items-start gap-2.5 text-left flex-1 min-w-0"
                    >
                      {item.done ? (
                        <CheckCircle2 className="w-5 h-5 text-[#4E6E5B] shrink-0 mt-0.5" />
                      ) : (
                        <Circle className="w-5 h-5 text-[#B85D6E] shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className={`font-display text-lg leading-snug ${item.done ? 'line-through text-[#6B5F56]' : 'text-[#2B2420]'}`}>
                          {item.title}
                        </p>
                        {item.memory.body && (
                          <p className="text-xs text-[#6B5F56] mt-0.5">{item.memory.body}</p>
                        )}
                      </div>
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      {!item.memory.mediaData && (
                        <button
                          type="button"
                          onClick={() => {
                            setCompletingBucketId(item.memory.id);
                            bucketPhotoInputRef.current?.click();
                          }}
                          title="Mark done with photo"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#DCD2C7] bg-white text-[11px] font-medium text-[#2B2420] hover:bg-[#FAF6F1]"
                        >
                          <Camera className="w-3 h-3" />
                          Photo
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void deleteMemory(spaceId, item.memory.id)}
                        aria-label="Delete bucket list item"
                        className="p-1.5 rounded-lg text-[#6B5F56] hover:text-[#964555]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
