import { useMemo, useState } from 'react';
import { ChevronDown, Heart, Printer, Search } from 'lucide-react';
import { APP_OWNER_NAME, APP_PARTNER_NAME } from '../lib/appConfig';

interface GuideSection {
  id: string;
  title: string;
  summary: string;
  bullets: string[];
}

const MANUAL_SECTIONS: GuideSection[] = [
  {
    id: 'start',
    title: '01. Your first 5 minutes & private 2-person access',
    summary: 'Set up your baseline once so predictions, care notes, and private chat stay locked just for the two of you.',
    bullets: [
      'Sign in with Google or your verified email account. The space owner adds their partner’s email inside Profile → Private access (2 people only) — everyone else is automatically blocked.',
      'Complete the 6-step health questionnaire (last period date, typical cycle length, pain baseline, habits, birth control, medical context, and ovulation signs).',
      'Optional: add 2–6 past period start dates on Step 1 to unlock cycle variation stats right away.',
      'Add daily supplements or medications in the Care tab and personalize your Partner Comfort Card on Today.',
    ],
  },
  {
    id: 'install-lock',
    title: '02. Install as a phone app, PIN lock & Tamil toggle',
    summary: 'Make Thuli open like a native app, protect your privacy on the device, and switch languages anytime.',
    bullets: [
      'Add to Home Screen (PWA): On Android/Chrome, tap "Install app" in the sidebar or Profile. On iPhone/iPad Safari, tap Share → Add to Home Screen so Thuli opens full-screen with its own icon and works offline.',
      'Discreet 4-Digit Passcode Lock: Open Profile → App passcode lock to set a 4-digit PIN. Keep "Auto-lock on return" enabled so switching away locks your health logs and private chat automatically.',
      'English ↔ தமிழ் (Tamil): Switch between English and Tamil anytime inside Profile → Language.',
      'Phone Alerts: Open Profile → Phone alerts & calls to allow browser notifications for incoming calls, messages, love pulses, and care signals while Thuli is open or running in the background.',
    ],
  },
  {
    id: 'monthly',
    title: '03. Once-a-month check-up vs. optional daily logs',
    summary: 'Thuli works beautifully even if you only open it once every month.',
    bullets: [
      'Monthly Check-Up (recommended): Tap "Monthly check-up" after your period starts or ends. In 4 calm steps, pick the start date, tap each day’s flow level, rate peak pain and remedies, summarize sleep/stress/mood, tag triggers, and tap "Complete check-up".',
      '1-Tap Period Start & Quick Check-In: Right on Today, tap "Period started today" to start a new cycle cleanly, add +250 ml / +500 ml hydration toward your daily water goal, tap Flow, Pain (0–10), Mood, or Energy (1–5) directly with zero modal required.',
      'Reliable two-person saving: Saving automatically checks whether each day already exists so both accounts stay in sync without conflicts, shows "Saving..." while working, and displays a clear note if you are offline.',
      'Optional Daily Log: Whenever you want deeper detail for a specific day (BBT temperature, LH strip, cervical mucus, cravings, or notes), tap "Optional daily log" or click any date on the Calendar. Skipping daily logs never breaks predictions.',
    ],
  },
  {
    id: 'chat-calls',
    title: '04. Secret 2-person chat, voice notes & video calls',
    summary: 'Your own private WhatsApp-style space locked strictly between the two of you.',
    bullets: [
      'Real-time chat: Open the Chat tab to send messages with read double-checkmarks, live "typing..." indicators, reply-to quotes, emoji reactions, and hover/tap delete for your own messages.',
      'Voice notes: Tap the microphone button when the message box is empty to record and send quick voice notes (up to 35 seconds).',
      'Photos & View-Once photos: Tap the camera button to send a compressed photo. Tap the eye icon first to turn on View-Once — once she opens and closes it, the photo stays hidden on her side.',
      'Thinking of you pulse: Tap the sparkle button in the chat header (or on Today) to send an instant glowing love pulse message.',
      'Voice & Video Calls: Tap Voice or Video call in the top right of Chat. Incoming calls ring on any screen with Answer / Decline, plus Mute, Camera on/off, and Flip front/back camera controls.',
      'Global call reliability: Calls connect free peer-to-peer over Wi-Fi and most mobile networks. For strict carrier firewalls worldwide, optional TURN relay credentials can be added in Vercel (status shown in Profile).',
    ],
  },
  {
    id: 'care-autopilot',
    title: '05. Care signals, Support Battery, Flare Playbook & Partner Care',
    summary: 'Tailored screens for both partners so boundaries, bandwidth, affection, and comfort feel effortless.',
    bullets: [
      'Live Support Battery & Quiet Boundaries: Pick Full, Steady, Low · Soft, or Flare SOS right on Today, toggle how you want to be supported ("Just listen — no fixing", "Handle meals quietly", "Solo rest space"), and set a one-line "Please skip today" boundary without exposing any raw clinical notes.',
      'Custom 3-Step Flare-Up SOS Playbook: Write 3 exact comfort steps once. When you switch to Flare SOS, your playbook pins automatically to the top of your partner’s screen with a 1-tap SOS alert.',
      'After-Storm Reflection & "What Always Works" Playbook: Log what actually helped after tough cramps or PMS days to train a ranked "What Always Works For Her" card on Partner Care.',
      'Dedicated Partner Care View: Opens with a direct connect bar (Message, Video, Voice, Love pulse, Hold-to-Send Heartbeat), her live Support Battery & Flare Playbook, privacy-safe early rhythm heads-up, 7-day comfort forecast, redeemed Love Menu care promises, and an automatic Period Care-Kit Prep checklist 5 days before her period.',
      'Partner Love Studio & Date Spinner: Record a calming voice note that plays inside her Relief Mode, drop custom notes into her Daily Love Jar or seal Open-When Period Day-1 letters, or spin phase-matched date ideas and suggest them straight to Chat.',
      'Her Today Experience: Includes 1-tap "Order From Me" coupons (back rub, sweet treat, listen, walk, movie), Hold-to-Send Heartbeat (press 1.2s for a gentle vibration + tone), a Daily "Why I Love You Today" Love Jar with Save-to-Vault, unlocked Open-When letters, and matched home remedies when pain or symptoms are logged.',
    ],
  },
  {
    id: 'wellness-relief',
    title: '06. Cycle-synced wellness, Remedies & Guided Relief Mode',
    summary: 'Gentle South Indian & home-friendly guidance matched to your phase and active symptoms.',
    bullets: [
      'Daily Wellness & Symptom Match: Shows tailored food (rasam, ragi malt, tender coconut, dates, chamomile/tulsi tea, etc.) plus instant matched remedies when cramps, bloating, fatigue, headache, or cravings are logged.',
      'Guided Relief Mode with Partner Calm Voice: Tap "Relief mode" on Today to hear your partner’s recorded calm voice guide right alongside the 4-4-6 soothing breathing animation and a 10, 15, 20, or 30-minute heat-pad timer (with finish chime).',
    ],
  },
  {
    id: 'vault',
    title: '07. Memory Vault: Timeline, Open-When Letters & Bucket List',
    summary: 'A secret keepsake space with three tabs built strictly for your two accounts.',
    bullets: [
      'Timeline, Countdowns & On This Day: Track anniversaries and special dates, pin photos/love notes, and revisit "On This Day" memories from earlier years.',
      'Open-When Time Capsules & Love Jar: Write text or short voice letters locked to triggers (Period Day 1, Cramps Pain 5+, PMS window, Anytime, or a future calendar date) and add custom Love Jar cards.',
      'Shared Bucket List ("Things Together"): Collect dream dates and trips together, check them off, or mark complete with a photo.',
    ],
  },
  {
    id: 'calendar',
    title: '08. Reading the calendar markers',
    summary: 'Every cell pairs subtle tint with short labels so it stays clear at a glance.',
    bullets: [
      'Solid rose cells: Logged period days (darker shade = heavier flow).',
      'Dashed rose outline ("Est."): Predicted upcoming period window based on your weighted average cycle.',
      'Soft sage cells ("F"): Estimated fertile window around ovulation (can be hidden in Profile).',
      '"O" marker: Estimated ovulation day or a logged positive LH peak test.',
      '"P" marker: Days where logged pain reached 5/10 or higher.',
      'Click any day to inspect or edit it, or save the next 3 predicted periods to Apple or Google Calendar (.ics).',
    ],
  },
  {
    id: 'analytics',
    title: '09. Personal Cycle Fingerprint, BBT coverline & Smart Discoveries',
    summary: 'All stats are computed locally from your entries — never guessed or sent to outside AI services.',
    bullets: [
      'Personal Pre-Period Fingerprint: Learns your unique 1-to-4-day pre-period warning cues (specific symptoms, mood shifts, cravings, short sleep, early pain, or BBT dips) and alerts you (plus gives your partner a privacy-safe warmth heads-up) when those cues appear.',
      'BBT 3-over-6 Thermal Shift Coverline: Automatically plots your coverline, confirmed ovulation shift day, and observed luteal phase length when at least 9 BBT readings span a cycle.',
      'Personal Smart Discoveries: Surfaces actionable takeaways (like how 7h+ sleep or hydration correlates with lower cramps/bloating) plus 7-day energy & medication adherence streaks.',
      'Cycle Chart, Symptom-to-Phase Matrix & Lifestyle Correlations: Transparent sample sizes (n=) comparing low vs. high habit days and remedy effectiveness rankings.',
    ],
  },
  {
    id: 'doctor',
    title: '10. Doctor-ready OB/GYN report & Care Focus Modes',
    summary: 'Tailor focus areas in Profile and walk into appointments calm and prepared.',
    bullets: [
      'Care Focus Modes (Profile): Pick General Wellness, PCOS Support, Endo / Pain Relief, BBT & Fertility Awareness, or Trying to Conceive so your report reflects your priorities.',
      'Open Report, pick 3, 6, or 12 months, review clinical flags, BBT thermal shift summary, and Pattern Highlights, add "Questions for my doctor", and tap "Print / Save PDF".',
    ],
  },
  {
    id: 'exports',
    title: '11. Exports, offline mode & backups',
    summary: 'Your data always belongs to you and stays safe even across phones.',
    bullets: [
      'Offline Mode: When your internet drops, Thuli shows a subtle Offline banner and continues displaying cached pages until you reconnect.',
      'Phone Calendar (.ics): Download the next 3 predicted periods with 2-day advance alerts.',
      'Spreadsheet CSV: Export cycle history or daily logs for Excel or Google Sheets.',
      'Full JSON Backup & Restore: Save or restore a complete backup of your profile, cycles, logs, medications, and reminders inside Profile.',
    ],
  },
  {
    id: 'faq',
    title: '12. Quick answers & troubleshooting',
    summary: 'Normal cycle variations, privacy questions, and quick tips.',
    bullets: [
      'Why did a button say it could not save? Check that you are online and signed in with a verified email listed under Profile → Private access. Refresh once and try again — the app shows an exact note if anything blocks a save.',
      'Why did my period come 3–5 days late? Travel, fever/illness, poor sleep, heavy workouts, or high stress can temporarily delay ovulation — tag them as Triggers so you remember why.',
      'When should I talk to a doctor? If pain regularly hits 7+/10 or disrupts daily life, cycles are frequently <21d or >35d, bleeding lasts >7 days, you soak a pad/tampon every 1–2 hours, or unexpected spotting occurs.',
      'Can anyone else read our chat, photos, or logs? No. Strict security rules allow only the owner and the single invited verified email to access your shared space — everyone else is denied automatically.',
    ],
  },
];

const GLOSSARY_TERMS = [
  { term: 'Menstrual phase (ஓய்வு)', def: 'Days 1 to the end of bleeding. Estrogen and progesterone rest low; warmth, iron, and slow recovery help most.' },
  { term: 'Follicular phase (எழுச்சி)', def: 'Starts on Cycle Day 1 until ovulation. Rising estrogen lifts mood, focus, and physical stamina.' },
  { term: 'Ovulatory phase (மலர்ச்சி)', def: 'Short ~2–3 day window mid-cycle when an egg is released. Peak estrogen and LH often bring higher energy and radiance.' },
  { term: 'Luteal phase (அமைதி)', def: 'Usually 12–14 days between ovulation and the next period. Progesterone rises and PMS can appear in the final days.' },
  { term: 'BBT (Basal Body Temperature)', def: 'Your lowest resting temperature right after waking, before standing or drinking water. A sustained upward shift confirms ovulation.' },
  { term: 'Cervical mucus (egg-white)', def: 'Clear, stretchy mucus resembling raw egg white — a classic sign of peak fertility right before ovulation.' },
  { term: 'LH Peak (+)', def: 'A positive ovulation test strip. Ovulation typically occurs 12–36 hours after the first peak reading.' },
  { term: 'PWA (Add to Home Screen)', def: 'Lets you install Thuli onto your phone home screen so it launches full-screen like a native app without browser bars.' },
  { term: 'View-once photo', def: 'A private photo sent inside Chat that can be opened once by the receiver and then stays hidden.' },
  { term: 'Care Signal', def: 'A one-tap status card on Today (like "Bad cramps" or "Need a hug") that alerts the other person immediately and drops into Chat.' },
  { term: 'Relief Mode', def: 'A calm fullscreen comfort tool combining a 4-4-6 guided breathing circle, your partner’s calm voice guide, and a 10–30 minute heat-pad timer.' },
  { term: 'Hold-to-Send Heartbeat', def: 'Press and hold for ~1.2 seconds to send a gentle double-pulse vibration and heartbeat tone to your partner.' },
  { term: 'Love Jar & Care Coupons', def: 'Daily "Why I Love You Today" notes you can save to Vault, paired with 1-tap Order-From-Me care coupons.' },
  { term: 'Open-When Time Capsule', def: 'A private text or voice letter locked until Period Day 1, Cramps 5+, PMS days, Anytime, or a future calendar date.' },
  { term: 'Personal Cycle Fingerprint', def: 'Learns your recurring symptoms, mood shifts, cravings, short sleep, or BBT dips 1–4 days before past periods to spot your personal early-warning cues.' },
  { term: 'Support Battery & Flare Playbook', def: 'A privacy-safe capacity dial (Full, Steady, Low · Soft, Flare SOS), clear daily boundaries, and a customizable 3-step SOS plan synced straight to Partner Care.' },
  { term: 'After-Storm Debrief', def: 'A quick reflection after cramps or PMS days recording what actually helped, training a ranked "What Always Works For Her" playbook.' },
  { term: 'BBT 3-over-6 Coverline', def: 'Fertility awareness benchmark confirming ovulation when 3 consecutive waking temperatures rise above the prior 6 baseline days.' },
  { term: 'TURN Relay', def: 'An optional network helper for video/voice calls so connections stay smooth even across strict mobile carrier or office firewalls.' },
  { term: 'Cycle variation (± std dev)', def: 'Measures how many days your cycle length typically swings month to month. Under ±3.5 days is considered very regular.' },
  { term: 'Pearson r correlation', def: 'A number from −1 to +1 showing how strongly two habits move together (e.g., sleep vs. pain). Closer to ±1 means a stronger pattern.' },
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
            For {APP_PARTNER_NAME} — <span className="font-tamil not-italic text-base">அன்புடன்</span>
          </p>
          <p className="text-sm text-[#6B2F3B]/90 leading-relaxed">
            I built Thuli so taking care of yourself feels gentle, unhurried, and deeply cared for. Everything here works even if you only visit once a month — and whenever you need warm tea, rest, or company, I&apos;m always right here.
          </p>
          <p className="text-xs font-medium text-[#964555] pt-0.5">— Always yours, {APP_OWNER_NAME}</p>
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
        Made with love by {APP_OWNER_NAME} for {APP_PARTNER_NAME} · <span className="font-tamil not-italic">துளி</span>
      </p>
    </div>
  );
}
