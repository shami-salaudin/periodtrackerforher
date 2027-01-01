import { useState } from 'react';
import { format, parseISO } from 'date-fns';
import { Check, Copy, Edit3, Heart } from 'lucide-react';
import { CycleSnapshot } from '../lib/analytics';
import { APP_OWNER_NAME, APP_PARTNER_NAME } from '../lib/appConfig';
import { PHASE_META, UserProfile } from '../types/health';

interface ComfortCardProps {
  profile: UserProfile;
  snapshot: CycleSnapshot;
  onSaveComfort: (fields: Pick<UserProfile, 'partnerName' | 'comfortDrink' | 'comfortSnack' | 'comfortItem' | 'comfortNote'>) => Promise<void>;
}

export function ComfortCard({ profile, snapshot, onSaveComfort }: ComfortCardProps) {
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);

  const [partnerName, setPartnerName] = useState(profile.partnerName || APP_OWNER_NAME);
  const [comfortDrink, setComfortDrink] = useState(profile.comfortDrink || '');
  const [comfortSnack, setComfortSnack] = useState(profile.comfortSnack || '');
  const [comfortItem, setComfortItem] = useState(profile.comfortItem || '');
  const [comfortNote, setComfortNote] = useState(profile.comfortNote || '');

  const phaseMeta = PHASE_META[snapshot.phase];

  const handleCopy = async () => {
    const nextDate = snapshot.predictedNextPeriod
      ? format(parseISO(snapshot.predictedNextPeriod), 'MMM d')
      : 'not set yet';

    const displayPartner = profile.partnerName || APP_OWNER_NAME;
    const displayOwner = profile.displayName || APP_PARTNER_NAME;
    const lines = [
      `Thuli (துளி) · Care note for ${displayPartner} ♡`,
      `Current phase: ${phaseMeta.label} (${phaseMeta.tamilLabel}) · Day ${snapshot.cycleDay}`,
      `Next period estimate: ${nextDate}`,
      profile.comfortDrink ? `Favorite drink: ${profile.comfortDrink}` : '',
      profile.comfortSnack ? `Comfort snack: ${profile.comfortSnack}` : '',
      profile.comfortItem ? `What helps: ${profile.comfortItem}` : '',
      profile.comfortNote ? `Note: ${profile.comfortNote}` : '',
      `— With love, ${displayOwner}`,
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Fallback ignored if clipboard blocked
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveComfort({
        partnerName: partnerName.trim().slice(0, 60),
        comfortDrink: comfortDrink.trim().slice(0, 80),
        comfortSnack: comfortSnack.trim().slice(0, 120),
        comfortItem: comfortItem.trim().slice(0, 120),
        comfortNote: comfortNote.trim().slice(0, 400),
      });
      setEditing(false);
    } finally {
      setSaving(false);
    }
  };

  const hasContent = Boolean(
    profile.comfortDrink || profile.comfortSnack || profile.comfortItem || profile.comfortNote,
  );

  return (
    <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs text-[#6B5F56] inline-flex items-center gap-1.5">
            <Heart className="w-3.5 h-3.5 fill-[#B85D6E] text-[#B85D6E]" />
            Private comfort card · privacy-safe share
          </p>
          <h3 className="font-display text-xl text-[#2B2420] mt-0.5">
            How to spoil {profile.displayName || APP_PARTNER_NAME} — for {profile.partnerName || APP_OWNER_NAME}
          </h3>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setEditing((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E8DFD5] text-xs font-medium text-[#6B5F56] hover:bg-[#FAF6F1] min-h-[34px]"
          >
            <Edit3 className="w-3.5 h-3.5" />
            {editing ? 'Cancel' : 'Edit'}
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2B2420] text-white text-xs font-medium hover:bg-[#3F3631] min-h-[34px] whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-[#8BB59A]" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy care note'}
          </button>
        </div>
      </div>

      {editing ? (
        <form onSubmit={handleSave} className="space-y-3 pt-2 border-t border-[#EFE7DD]">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-[#6B5F56] block mb-1">Partner&apos;s name (optional)</span>
              <input
                type="text"
                maxLength={60}
                value={partnerName}
                onChange={(e) => setPartnerName(e.target.value)}
                placeholder="Your partner's name"
                className="w-full px-3 py-2 rounded-lg border border-[#DCD2C7] text-sm min-h-[40px]"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#6B5F56] block mb-1">Favorite warm drink</span>
              <input
                type="text"
                maxLength={80}
                value={comfortDrink}
                onChange={(e) => setComfortDrink(e.target.value)}
                placeholder="e.g. Ginger-honey or chamomile tea"
                className="w-full px-3 py-2 rounded-lg border border-[#DCD2C7] text-sm min-h-[40px]"
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="block">
              <span className="text-xs text-[#6B5F56] block mb-1">Comfort snack</span>
              <input
                type="text"
                maxLength={120}
                value={comfortSnack}
                onChange={(e) => setComfortSnack(e.target.value)}
                placeholder="e.g. Dark chocolate & almonds"
                className="w-full px-3 py-2 rounded-lg border border-[#DCD2C7] text-sm min-h-[40px]"
              />
            </label>
            <label className="block">
              <span className="text-xs text-[#6B5F56] block mb-1">Comfort item</span>
              <input
                type="text"
                maxLength={120}
                value={comfortItem}
                onChange={(e) => setComfortItem(e.target.value)}
                placeholder="e.g. Heating pad & cozy blanket"
                className="w-full px-3 py-2 rounded-lg border border-[#DCD2C7] text-sm min-h-[40px]"
              />
            </label>
          </div>
          <label className="block">
            <span className="text-xs text-[#6B5F56] block mb-1">Sweet note / how to support me</span>
            <textarea
              rows={2}
              maxLength={400}
              value={comfortNote}
              onChange={(e) => setComfortNote(e.target.value)}
              placeholder="e.g. Keep days 1–2 chill, remind me to hydrate, cozy movie night."
              className="w-full px-3 py-2 rounded-lg border border-[#DCD2C7] text-sm"
            />
          </label>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 rounded-lg bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555] disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save comfort card'}
            </button>
          </div>
        </form>
      ) : hasContent ? (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-[#EFE7DD] text-xs">
          <div>
            <p className="text-[#6B5F56]">Drink</p>
            <p className="text-sm text-[#2B2420] font-medium mt-0.5">{profile.comfortDrink || '—'}</p>
          </div>
          <div>
            <p className="text-[#6B5F56]">Snack</p>
            <p className="text-sm text-[#2B2420] font-medium mt-0.5">{profile.comfortSnack || '—'}</p>
          </div>
          <div>
            <p className="text-[#6B5F56]">Comfort item</p>
            <p className="text-sm text-[#2B2420] font-medium mt-0.5">{profile.comfortItem || '—'}</p>
          </div>
          {profile.comfortNote && (
            <p className="sm:col-span-3 text-sm text-[#6B5F56] leading-relaxed pt-2 border-t border-[#F3ECE3]">
              “{profile.comfortNote}”
            </p>
          )}
        </div>
      ) : (
        <p className="text-xs text-[#6B5F56] pt-2 border-t border-[#EFE7DD] leading-relaxed">
          Tap <strong>Edit</strong> to list your favorite warm drink, snacks, and comfort wishes so {profile.partnerName || APP_OWNER_NAME} always knows exactly how to take care of you. <strong>Copy care note</strong> shares only these sweet tips — never raw medical logs or BBT data.
        </p>
      )}
    </section>
  );
}
