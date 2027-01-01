import { useMemo, useState } from 'react';
import { ChevronDown, Heart, Printer, Search } from 'lucide-react';

interface GuideSection {
  id: string;
  title: string;
  summary: string;
  bullets: string[];
}

const MANUAL_SECTIONS: GuideSection[] = [
  {
    id: 'start',
    title: '01. Your first 5 minutes in Thuli',
    summary: 'Set up your personal baseline once so predictions and health charts start accurate from day one.',
    bullets: [
      'Sign in with Google or your verified email account. The owner adds your partner email inside Profile → Private access (2 people only) so only the two of you can view or update Thuli.',
      'Complete the 6-step health questionnaire (last period date, typical cycle length, pain baseline, habits, birth control, medical context, and ovulation signs).',
      'Optional: add 2–6 past period start dates on Step 1 to unlock cycle variation stats right away.',
      'Add any daily supplements or medications in the Care tab, and fill in your Partner Comfort Card if you want a quick shareable note.',
    ],
  },
  {
    id: 'monthly',
    title: '02. Once-a-month vs. optional daily check-ins',
    summary: 'Thuli is designed to work beautifully even if you only open it once every month.',
    bullets: [
      'Monthly Check-Up (recommended): Tap "Start monthly check-up" after your period begins or ends. In 4 quick screens, enter the start date, tap flow level per day, rate peak pain + what remedies helped, summarize sleep/stress/mood, and pick any triggers (like travel or stress).',
      'Optional Daily Log: Whenever you want extra detail on a specific day (e.g. a rough cramp day, BBT temperature, LH strip, or sleep note), tap "Optional daily log" or click any date on the Calendar.',
      'No guilt, no broken streaks: Skipping daily logs never breaks predictions. Your monthly check-up automatically updates Calendar shading, Analytics, and the Doctor Report.',
    ],
  },
  {
    id: 'calendar',
    title: '03. Reading the calendar markers',
    summary: 'Every cell pairs subtle tint with short text labels so it stays clear at a glance.',
    bullets: [
      'Solid rose cells: Logged period days (darker shade = heavier flow).',
      'Dashed rose outline ("Est."): Predicted upcoming period window based on your weighted average cycle.',
      'Soft sage cells ("F"): Estimated fertile window around ovulation (can be hidden in Profile if not needed).',
      '"O" marker: Estimated ovulation day or a logged positive LH peak test.',
      '"P" marker: Days where logged pain reached 5/10 or higher.',
      'Click any day on the calendar to inspect or edit that day, or click "Add to phone calendar (.ics)" to sync the next 3 predicted periods to Apple or Google Calendar with a 2-day advance reminder.',
    ],
  },
  {
    id: 'analytics',
    title: '04. Understanding your analytics & correlations',
    summary: 'All stats are computed directly from your own entries — never guessed or sent to outside AI services.',
    bullets: [
      'Cycle Length Chart: Compares every cycle against the shaded 21–35 day clinical reference band.',
      'BBT Curve: Basal Body Temperature plotted over time. A gentle sustained jump (~0.2–0.5°C / ~0.4–0.9°F) usually confirms ovulation occurred.',
      'Symptom-to-Phase Matrix: Shows how often each symptom, mood, craving, or digestion note appears in each of the 4 phases.',
      'Lifestyle Correlations: Compares low vs. high days (for example sleep < 7h vs. 7h+ against pain score) and always displays the sample size (n=). Remember: correlation shows patterns, not medical proof.',
      'What Actually Helped & Triggers: Ranks pain relief remedies by your 1–5 effectiveness ratings and flags whether triggers like travel or exam stress lined up with shifted cycles.',
    ],
  },
  {
    id: 'comfort',
    title: '05. Sharing the Partner Comfort Card safely',
    summary: 'Send sweet, practical reminders without exposing private medical or symptom logs.',
    bullets: [
      'Add your favorite warm drink, comfort snack, heating pad/item, and a short note inside the Comfort Card on Today.',
      'Tap "Copy care note" to copy a short WhatsApp/iMessage-ready summary showing only your current phase, next estimated period date, and comfort preferences.',
      'Your raw notes, pain logs, medical conditions, BBT, and intimacy logs are NEVER included in the copied note.',
    ],
  },
  {
    id: 'doctor',
    title: '06. Printing a doctor-ready OB/GYN report',
    summary: 'Walk into appointments calm and prepared with clean clinical metrics.',
    bullets: [
      'Open the Report tab and pick 3, 6, or 12 months.',
      'Review automatic flags — for example cycles shorter than 21 days or longer than 35 days, bleeds over 7 days, irregularity ±7+ days, or peak pain ≥ 7/10.',
      'Type questions into "Questions for my doctor" and tap "Save notes".',
      'Tap "Print / Save PDF" to generate a clean printer-friendly PDF without sidebars or buttons.',
    ],
  },
  {
    id: 'exports',
    title: '07. Exports, phone alerts & backups',
    summary: 'Your data always belongs to you and can be downloaded anytime.',
    bullets: [
      'Phone Calendar (.ics): Download the next 3 predicted periods with automatic 2-day advance alerts into Apple Calendar or Google Calendar.',
      'Spreadsheet CSV: Export your full cycle history or daily logs to open in Excel or Google Sheets.',
      'Full JSON Backup & Restore: Save a complete backup of your profile, cycles, logs, medications, and reminders from Profile, and restore it anytime to move phones or protect your history.',
    ],
  },
  {
    id: 'faq',
    title: '08. Quick answers & common questions',
    summary: 'Normal variations vs. things worth mentioning to a doctor.',
    bullets: [
      'Why did my period come 3–5 days late? Travel, fever/illness, poor sleep, heavy workouts, or high stress can temporarily delay ovulation — log those as Trigger tags so you remember why.',
      'What is a typical adult cycle? 21 to 35 days long with 2 to 7 days of bleeding; a variation of ±2 to 4 days between months is very common.',
      'When should I talk to a doctor? If pain regularly reaches 7+/10 or stops normal daily activities, cycles are frequently <21d or >35d, bleeding lasts >7 days, you soak through a pad/tampon every 1–2 hours, or unexpected spotting occurs.',
      'Who can see my data? Only the two verified accounts listed under Profile → Private access. Firebase security rules block every other user from reading or modifying anything.',
    ],
  },
];

const GLOSSARY_TERMS = [
  { term: 'Menstrual phase (ஓய்வு)', def: 'Days 1 to the end of bleeding. Estrogen and progesterone are at their lowest; warmth, iron, and rest help most.' },
  { term: 'Follicular phase (எழுச்சி)', def: 'Starts on Cycle Day 1 and continues until ovulation. Rising estrogen lifts mood, focus, and physical stamina.' },
  { term: 'Ovulatory phase (மலர்ச்சி)', def: 'Short ~2–3 day window mid-cycle when an egg is released. Peak estrogen and LH often bring higher energy and libido.' },
  { term: 'Luteal phase (அமைதி)', def: 'Usually 12–14 days between ovulation and the next period. Progesterone rises, body temperature sits slightly higher, and PMS can appear in the final days.' },
  { term: 'BBT (Basal Body Temperature)', def: 'Your lowest resting body temperature measured right after waking, before standing up or drinking water. A sustained upward shift confirms ovulation.' },
  { term: 'Cervical mucus (egg-white)', def: 'Clear, stretchy mucus resembling raw egg white — a classic sign of peak estrogen and highest fertility right before ovulation.' },
  { term: 'LH Peak (+)', def: 'A positive luteinizing hormone ovulation test strip. Ovulation typically occurs 12–36 hours after the first peak reading.' },
  { term: 'Mittelschmerz', def: 'A brief one-sided lower-pelvic twinge felt around ovulation by some people.' },
  { term: 'Cycle variation (± std dev)', def: 'Measures how many days your cycle length typically swings from month to month. Under ±3.5 days is considered very regular.' },
  { term: 'Pearson r correlation', def: 'A number from −1 to +1 showing how strongly two habits move together (e.g. sleep vs. pain). Closer to 0 means little link; closer to ±1 means a stronger pattern.' },
];

export function GuideView() {
  const [openId, setOpenId] = useState<string>('start');
  const [search, setSearch] = useState('');

  const filteredGlossary = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return GLOSSARY_TERMS;
    return GLOSSARY_TERMS.filter(
      (g) => g.term.toLowerCase().includes(q) || g.def.toLowerCase().includes(q),
    );
  }, [search]);

  return (
    <div className="space-y-8 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 no-print">
        <div>
          <p className="text-xs text-[#6B5F56]">
            End-to-end user manual · <span className="font-tamil">துளி வழிகாட்டி</span>
          </p>
          <h1 className="font-display text-3xl sm:text-4xl text-[#2B2420] mt-1">
            How to use Thuli
          </h1>
        </div>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#2B2420] text-white text-sm font-medium hover:bg-[#3F3631] min-h-[42px] self-start sm:self-auto whitespace-nowrap"
        >
          <Printer className="w-4 h-4" />
          Print quick-start guide
        </button>
      </div>

      {/* Print-only title */}
      <div className="hidden print-only border-b border-[#E8DFD5] pb-4">
        <h1 className="font-display text-3xl text-[#2B2420]">
          Thuli (<span className="font-tamil">துளி</span>) — Quick-Start User Manual
        </h1>
        <p className="text-xs text-[#6B5F56] mt-1">Everything you need for calm, once-a-month cycle tracking.</p>
      </div>

      {/* Dedication Note */}
      <section className="bg-[#F9EBEF]/75 border border-[#E9CFD6] rounded-2xl p-6 flex items-start gap-3.5 print-break-avoid">
        <Heart className="w-5 h-5 fill-[#B85D6E] text-[#B85D6E] mt-0.5 shrink-0" />
        <div className="space-y-1">
          <p className="font-display italic text-lg text-[#6B2F3B]">
            For my dearest Nivedha — <span className="font-tamil not-italic text-base">அன்புடன்</span>
          </p>
          <p className="text-sm text-[#6B2F3B]/90 leading-relaxed">
            I built Thuli just for you so taking care of yourself feels gentle, unhurried, and deeply cared for. Everything here works even if you only visit once a month — and whenever you need warm tea, rest, or company, I&apos;m always right here.
          </p>
          <p className="text-xs font-medium text-[#964555] pt-0.5">— Always yours, Shamim</p>
        </div>
      </section>

      {/* Visual Step-by-Step Monthly Update Walkthrough */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-5 print-break-avoid">
        <div>
          <h2 className="font-display text-2xl text-[#2B2420]">The 3-minute monthly routine</h2>
          <p className="text-xs text-[#6B5F56] mt-0.5">
            Four calm steps once a month keeps every calendar forecast, chart, and report accurate.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              step: '01',
              title: 'Pick start & days',
              body: 'Open Monthly Check-Up, pick when bleeding started, and tap each day’s flow level (Spot / Light / Med / Heavy).',
              accent: '#B85D6E',
            },
            {
              step: '02',
              title: 'Note pain & relief',
              body: 'Slide your peak pain score, pick the hardest day, and tap which remedies helped + rate how effective they were.',
              accent: '#4E6E5B',
            },
            {
              step: '03',
              title: 'Summarize mood',
              body: 'Record average sleep, stress, energy, and any symptoms, cravings, or skin changes you noticed this month.',
              accent: '#6E506B',
            },
            {
              step: '04',
              title: 'Add triggers & share',
              body: 'Tag travel, illness, or stress weeks, save — and copy your Partner Comfort Card note anytime you want extra care.',
              accent: '#A8743E',
            },
          ].map((item) => (
            <div key={item.step} className="p-4 rounded-xl bg-[#FAF6F1] border border-[#EFE7DD] space-y-2">
              <span className="font-mono-nums text-xs font-semibold" style={{ color: item.accent }}>
                Step {item.step}
              </span>
              <h3 className="font-display text-lg text-[#2B2420] leading-snug">{item.title}</h3>
              <p className="text-xs text-[#6B5F56] leading-relaxed">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Collapsible Manual Sections */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl divide-y divide-[#EFE7DD]">
        {MANUAL_SECTIONS.map((sec) => {
          const isOpen = openId === sec.id;
          return (
            <div key={sec.id} className="print-break-avoid">
              <button
                type="button"
                onClick={() => setOpenId(isOpen ? '' : sec.id)}
                className="w-full px-6 py-5 flex items-center justify-between gap-4 text-left hover:bg-[#FAF6F1]/60 transition-colors"
                aria-expanded={isOpen}
              >
                <div>
                  <h3 className="font-display text-lg text-[#2B2420]">{sec.title}</h3>
                  <p className="text-xs text-[#6B5F56] mt-0.5">{sec.summary}</p>
                </div>
                <ChevronDown
                  className={`w-4 h-4 text-[#6B5F56] shrink-0 transition-transform no-print ${
                    isOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              <div className={`${isOpen ? 'block' : 'hidden print:block'} px-6 pb-6`}>
                <ul className="space-y-2.5 text-sm text-[#2B2420] leading-relaxed pt-1 border-t border-[#F3ECE3]">
                  {sec.bullets.map((b, i) => (
                    <li key={i} className="flex items-start gap-2.5 pt-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#B85D6E] mt-2 shrink-0" />
                      <span>{b}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          );
        })}
      </section>

      {/* Searchable Plain-English Glossary */}
      <section className="bg-white border border-[#E8DFD5] rounded-2xl p-6 space-y-5 print-break-avoid">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl text-[#2B2420]">Plain-English glossary</h2>
            <p className="text-xs text-[#6B5F56] mt-0.5">
              Clear explanations for every chart, phase, and medical term in Thuli.
            </p>
          </div>
          <label className="relative w-full sm:w-64 no-print">
            <Search className="w-3.5 h-3.5 text-[#6B5F56] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search terms..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-[#DCD2C7] text-xs bg-[#FAF6F1]/60 focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[38px]"
            />
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredGlossary.map((g) => (
            <div key={g.term} className="p-4 rounded-xl bg-[#FAF6F1]/70 border border-[#EFE7DD]">
              <p className="text-sm font-semibold text-[#2B2420]">{g.term}</p>
              <p className="text-xs text-[#6B5F56] leading-relaxed mt-1">{g.def}</p>
            </div>
          ))}
        </div>
        {filteredGlossary.length === 0 && (
          <p className="text-xs text-[#6B5F56] text-center py-6">No matching terms for “{search}”.</p>
        )}
      </section>

      {/* Warm Sign-Off */}
      <p className="text-center text-xs text-[#964555] font-display italic pb-2 flex items-center justify-center gap-1.5">
        <Heart className="w-3 h-3 fill-[#B85D6E] text-[#B85D6E]" />
        Made with endless love by Shamim for Nivedha · <span className="font-tamil not-italic">துளி</span>
      </p>
    </div>
  );
}
