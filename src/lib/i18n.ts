export type AppLang = 'en' | 'ta';

const LANG_KEY = 'thuli_lang_v1';

export function getStoredLang(): AppLang {
  try {
    const val = localStorage.getItem(LANG_KEY);
    return val === 'ta' ? 'ta' : 'en';
  } catch {
    return 'en';
  }
}

export function saveStoredLang(lang: AppLang): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // Ignore storage errors
  }
}

export const STRINGS: Record<
  AppLang,
  {
    navToday: string;
    navChat: string;
    navMemories: string;
    navCalendar: string;
    navAnalytics: string;
    navReport: string;
    navCare: string;
    navGuide: string;
    navProfile: string;
    hello: string;
    monthlyCheckup: string;
    optionalDailyLog: string;
    editDay: string;
    loveTagline: string;
    ourPrivateSpace: string;
    thinkingOfYou: string;
    reliefMode: string;
    nextPeriod: string;
    fertileWindow: string;
    cycleAvg: string;
    periodAvg: string;
    voiceCall: string;
    videoCall: string;
    secretChatHint: string;
    writeMessage: string;
    memoriesTitle: string;
    careSignalsTitle: string;
    wellnessTitle: string;
    nourish: string;
    move: string;
    rest: string;
    sleep: string;
    skin: string;
  }
> = {
  en: {
    navToday: 'Today',
    navChat: 'Our Chat & Calls',
    navMemories: 'Memory Vault',
    navCalendar: 'Calendar',
    navAnalytics: 'Analytics',
    navReport: 'Report',
    navCare: 'Reminders & Care',
    navGuide: 'User Guide',
    navProfile: 'Profile',
    hello: 'Hello',
    monthlyCheckup: 'Monthly check-up',
    optionalDailyLog: 'Optional daily log',
    editDay: 'Edit day',
    loveTagline: 'With all my love, Shamim',
    ourPrivateSpace: 'Our private 2-person space',
    thinkingOfYou: 'Thinking of you',
    reliefMode: 'Relief mode',
    nextPeriod: 'Next period',
    fertileWindow: 'Fertile window',
    cycleAvg: 'Cycle avg',
    periodAvg: 'Period avg',
    voiceCall: 'Voice',
    videoCall: 'Video call',
    secretChatHint: 'Secret 2-person chat',
    writeMessage: 'Write a sweet message to',
    memoriesTitle: 'Our Memory Vault',
    careSignalsTitle: 'Quick care signals',
    wellnessTitle: 'Cycle-synced daily wellness',
    nourish: 'Nourish',
    move: 'Move',
    rest: 'Rest',
    sleep: 'Sleep',
    skin: 'Skin care',
  },
  ta: {
    navToday: 'இன்று',
    navChat: 'நமது அரட்டை & அழைப்பு',
    navMemories: 'நினைவுப் பெட்டகம்',
    navCalendar: 'நாட்காட்டி',
    navAnalytics: 'பகுப்பாய்வு',
    navReport: 'அறிக்கை',
    navCare: 'நினைவூட்டல்கள்',
    navGuide: 'வழிகாட்டி',
    navProfile: 'சுயவிவரம்',
    hello: 'வணக்கம்',
    monthlyCheckup: 'மாதாந்திர பதிவு',
    optionalDailyLog: 'இன்றைய பதிவு',
    editDay: 'நாளை திருத்து',
    loveTagline: 'என் அன்புடன், ஷமீம்',
    ourPrivateSpace: 'நமது இருவரின் தனிப்பட்ட இடம்',
    thinkingOfYou: 'உன்னை நினைக்கிறேன்',
    reliefMode: 'ஆசுவாச நேரம்',
    nextPeriod: 'அடுத்த மாதவிடாய்',
    fertileWindow: 'வளமான நாட்கள்',
    cycleAvg: 'சுழற்சி சராசரி',
    periodAvg: 'நாட்கள் சராசரி',
    voiceCall: 'அழைப்பு',
    videoCall: 'வீடியோ அழைப்பு',
    secretChatHint: 'இருவரின் ரகசிய அரட்டை',
    writeMessage: 'அன்பான செய்தி எழுதுங்கள் —',
    memoriesTitle: 'நமது நினைவுப் பெட்டகம்',
    careSignalsTitle: 'உடனடி அக்கறை செய்தி',
    wellnessTitle: 'சுழற்சிக்கு ஏற்ற நலக் குறிப்புகள்',
    nourish: 'உணவு',
    move: 'உடற்பயிற்சி',
    rest: 'ஓய்வு',
    sleep: 'தூக்கம்',
    skin: 'சரும பராமரிப்பு',
  },
};
