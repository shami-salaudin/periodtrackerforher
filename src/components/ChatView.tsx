import { ChangeEvent, FormEvent, useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { User } from 'firebase/auth';
import {
  Camera,
  CheckCheck,
  Eye,
  EyeOff,
  Heart,
  Image as ImageIcon,
  Lock,
  Mic,
  Phone,
  Reply,
  Send,
  Sparkles,
  Square,
  Trash2,
  Video,
  X,
} from 'lucide-react';
import {
  CallSession,
  ChatMessage,
  deleteChatMessage,
  markMessagesRead,
  markViewOnceOpened,
  sendChatMessage,
  setTypingStatus,
  toggleMessageReaction,
  TypingPresence,
} from '../lib/chatService';
import { AppLang, STRINGS } from '../lib/i18n';
import { blobToDataUrl, compressImageToDataUrl, pickSupportedAudioMime } from '../lib/mediaUtils';

interface ChatViewProps {
  spaceId: string;
  user: User;
  lang: AppLang;
  myName: string;
  partnerLabel: string;
  messages: ChatMessage[];
  typingList: TypingPresence[];
  activeCall: CallSession | null;
  onStartCall: (type: 'video' | 'audio') => void;
  onSendPulse: () => Promise<void>;
}

const QUICK_NOTES = [
  'Thinking of you ♡',
  'Drinking water?',
  'Need a hug',
  'Tea time?',
  'Miss you so much',
  'Proud of you',
];

const REACTION_EMOJIS = ['❤️', '🥰', '🤗', '😂', '🌸'];

export function ChatView({
  spaceId,
  user,
  lang,
  myName,
  partnerLabel,
  messages,
  typingList,
  activeCall,
  onStartCall,
  onSendPulse,
}: ChatViewProps) {
  const t = STRINGS[lang];
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [activeReactId, setActiveReactId] = useState<string | null>(null);
  const [viewOnceToggle, setViewOnceToggle] = useState(false);
  const [previewPhoto, setPreviewPhoto] = useState<{ msg: ChatMessage; src: string } | null>(null);

  // Voice note state
  const [recording, setRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const mediaRecRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recStreamRef = useRef<MediaStream | null>(null);
  const recStartRef = useRef<number>(0);
  const recTimerRef = useRef<number | null>(null);
  const cancelRecRef = useRef(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const typingTimerRef = useRef<number | null>(null);
  const lastTypingWriteRef = useRef<number>(0);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (messages.length > 0) {
      void markMessagesRead(spaceId, user.uid, messages);
    }
  }, [spaceId, user.uid, messages]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
      if (recTimerRef.current) window.clearInterval(recTimerRef.current);
      recStreamRef.current?.getTracks().forEach((tr) => tr.stop());
    };
  }, []);

  const partnerTyping = typingList.some(
    (p) => p.ownerId !== user.uid && p.isTyping && (p.typingUntilMs || 0) > Date.now(),
  );

  const notifyTyping = (value: string) => {
    const now = Date.now();
    if (value.trim().length === 0) {
      void setTypingStatus(spaceId, user.uid, myName, false);
      return;
    }
    if (now - lastTypingWriteRef.current > 2500) {
      lastTypingWriteRef.current = now;
      void setTypingStatus(spaceId, user.uid, myName, true);
    }
    if (typingTimerRef.current) window.clearTimeout(typingTimerRef.current);
    typingTimerRef.current = window.setTimeout(() => {
      void setTypingStatus(spaceId, user.uid, myName, false);
    }, 3500);
  };

  const handleSend = async (e?: FormEvent, presetText?: string) => {
    e?.preventDefault();
    const content = (presetText ?? draft).trim();
    if (!content || sending) return;
    setError('');
    setSending(true);
    try {
      await sendChatMessage(spaceId, user, myName, content, {
        replyToId: replyTo?.id,
        replyPreview: replyTo ? `${replyTo.senderName}: ${replyTo.text.slice(0, 80)}` : undefined,
      });
      if (!presetText) setDraft('');
      setReplyTo(null);
      void setTypingStatus(spaceId, user.uid, myName, false);
    } catch {
      setError('Could not send message. Please check your connection and try again.');
    } finally {
      setSending(false);
    }
  };

  const handlePhotoSelect = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError('');
    setSending(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, 720, 260000);
      await sendChatMessage(
        spaceId,
        user,
        myName,
        viewOnceToggle ? 'Sent a view-once photo' : 'Shared a photo',
        {
          kind: 'photo',
          mediaData: dataUrl,
          viewOnce: viewOnceToggle,
          replyToId: replyTo?.id,
          replyPreview: replyTo ? `${replyTo.senderName}: ${replyTo.text.slice(0, 80)}` : undefined,
        },
      );
      setViewOnceToggle(false);
      setReplyTo(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send photo. Try a smaller image.');
    } finally {
      setSending(false);
    }
  };

  const startRecording = async () => {
    setError('');
    if (typeof MediaRecorder === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setError('Voice notes are not supported on this browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      recStreamRef.current = stream;
      const mime = pickSupportedAudioMime();
      const rec = new MediaRecorder(
        stream,
        mime ? { mimeType: mime, audioBitsPerSecond: 24000 } : { audioBitsPerSecond: 24000 },
      );
      recChunksRef.current = [];
      cancelRecRef.current = false;
      recStartRef.current = Date.now();
      setRecordSeconds(0);

      rec.ondataavailable = (ev) => {
        if (ev.data.size > 0) recChunksRef.current.push(ev.data);
      };

      rec.onstop = () => {
        stream.getTracks().forEach((tr) => tr.stop());
        recStreamRef.current = null;
        if (recTimerRef.current) window.clearInterval(recTimerRef.current);
        setRecording(false);
        const duration = Math.max(1, Math.round((Date.now() - recStartRef.current) / 1000));
        if (cancelRecRef.current) return;

        const blob = new Blob(recChunksRef.current, { type: mime || 'audio/webm' });
        void (async () => {
          setSending(true);
          try {
            const dataUrl = await blobToDataUrl(blob);
            if (dataUrl.length > 440000) {
              setError('Voice note was too long — keep it under 35 seconds for fast private delivery.');
              return;
            }
            await sendChatMessage(spaceId, user, myName, `Voice note (${duration}s)`, {
              kind: 'voice',
              mediaData: dataUrl,
              mediaDurationSec: duration,
              replyToId: replyTo?.id,
              replyPreview: replyTo ? `${replyTo.senderName}: ${replyTo.text.slice(0, 80)}` : undefined,
            });
            setReplyTo(null);
          } catch {
            setError('Could not send voice note.');
          } finally {
            setSending(false);
          }
        })();
      };

      rec.start();
      mediaRecRef.current = rec;
      setRecording(true);
      recTimerRef.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - recStartRef.current) / 1000);
        setRecordSeconds(elapsed);
        if (elapsed >= 35) {
          rec.stop();
        }
      }, 500);
    } catch (err) {
      const name =
        typeof err === 'object' && err !== null && 'name' in err
          ? String((err as { name?: unknown }).name ?? '')
          : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setError('Microphone access is blocked by your browser or device. Check site permissions and try again.');
      } else if (name === 'NotReadableError' || name === 'TrackStartError') {
        setError('Your microphone is currently used by another app or tab.');
      } else {
        setError('Could not start voice recording on this browser.');
      }
    }
  };

  const stopRecording = (cancel = false) => {
    cancelRecRef.current = cancel;
    if (mediaRecRef.current && mediaRecRef.current.state !== 'inactive') {
      mediaRecRef.current.stop();
    }
  };

  const handleOpenViewOnce = async (msg: ChatMessage) => {
    if (!msg.mediaData) return;
    setPreviewPhoto({ msg, src: msg.mediaData });
    if (msg.ownerId !== user.uid && !(msg.viewedBy || []).includes(user.uid)) {
      await markViewOnceOpened(spaceId, msg, user.uid);
    }
  };

  const handleDelete = async (msgId: string) => {
    try {
      await deleteChatMessage(spaceId, msgId);
    } catch {
      setError('Could not delete that message.');
    }
  };

  const callBusy = activeCall && (activeCall.status === 'ringing' || activeCall.status === 'connected');

  return (
    <div className="flex flex-col h-[calc(100vh-148px)] lg:h-[calc(100vh-92px)] bg-white border border-[#E8DFD5] rounded-2xl overflow-hidden animate-fade-in">
      {/* Header */}
      <div className="px-4 sm:px-5 py-3.5 border-b border-[#EFE7DD] bg-[#FAF6F1]/70 flex items-center justify-between gap-2 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-xl sm:text-2xl text-[#2B2420] truncate">
              {partnerLabel}
            </h1>
            <Heart className="w-4 h-4 fill-[#B85D6E] text-[#B85D6E] shrink-0" />
          </div>
          <p className="text-[11px] text-[#6B5F56] flex items-center gap-1 mt-0.5 truncate">
            {partnerTyping ? (
              <span className="text-[#964555] font-medium animate-pulse">
                {partnerLabel} is typing...
              </span>
            ) : (
              <>
                <Lock className="w-3 h-3 text-[#4E6E5B] shrink-0" />
                {t.secretChatHint} · <span className="font-tamil">நமது உரையாடல்</span>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            disabled={sending}
            onClick={() => void onSendPulse()}
            title={t.thinkingOfYou}
            aria-label={t.thinkingOfYou}
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#F9EBEF] border border-[#E9CFD6] text-[#B85D6E] hover:bg-[#F2DCE3] transition-colors"
          >
            <Sparkles className="w-4 h-4" />
          </button>
          <button
            type="button"
            disabled={Boolean(callBusy)}
            onClick={() => onStartCall('audio')}
            aria-label="Start voice call"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCD2C7] bg-white text-xs font-medium text-[#2B2420] hover:bg-[#FAF6F1] disabled:opacity-50 min-h-[40px]"
          >
            <Phone className="w-4 h-4 text-[#4E6E5B]" />
            <span className="hidden sm:inline">{t.voiceCall}</span>
          </button>
          <button
            type="button"
            disabled={Boolean(callBusy)}
            onClick={() => onStartCall('video')}
            aria-label="Start video call"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555] disabled:opacity-50 min-h-[40px]"
          >
            <Video className="w-4 h-4" />
            <span className="hidden sm:inline">{t.videoCall}</span>
          </button>
        </div>
      </div>

      {/* Messages Stream */}
      <div
        className="flex-1 overflow-y-auto px-3.5 sm:px-6 py-4 space-y-3 bg-[#FAF6F1]/40"
        onClick={() => setActiveReactId(null)}
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 space-y-2">
            <Heart className="w-7 h-7 fill-[#F3DCE3] text-[#B85D6E]" />
            <p className="font-display italic text-lg text-[#2B2420]">
              Just us two — say hello anytime
            </p>
            <p className="text-xs text-[#6B5F56] max-w-xs leading-relaxed">
              Send text messages, voice notes, view-once photos, or start a private voice &amp; video call.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const mine = msg.ownerId === user.uid;
            const timeLabel = msg.createdAt?.toDate
              ? format(msg.createdAt.toDate(), 'h:mm a')
              : 'Sending...';
            const seenByBoth = (msg.readBy || []).length >= 2;
            const reactionList = Object.values(msg.reactions || {}).filter(Boolean);
            const alreadyViewedByMe =
              msg.viewOnce && msg.ownerId !== user.uid && (msg.viewedBy || []).includes(user.uid);
            const openedByPartner =
              msg.viewOnce && msg.ownerId === user.uid && (msg.viewedBy || []).length >= 2;

            return (
              <div
                key={msg.id}
                className={`group flex flex-col ${mine ? 'items-end' : 'items-start'}`}
              >
                <div className={`flex items-end gap-1.5 max-w-[88%] sm:max-w-[70%] ${mine ? 'flex-row-reverse' : 'flex-row'}`}>
                  <div
                    className={`relative rounded-2xl text-sm leading-relaxed break-words ${
                      msg.kind === 'pulse'
                        ? 'px-4 py-3 bg-gradient-to-r from-[#F9EBEF] to-[#F2ECF1] border border-[#E9CFD6] text-[#6B2F3B]'
                        : msg.kind === 'care'
                        ? 'px-4 py-3 bg-[#EAF1EC] border border-[#C9D9CF] text-[#2F4A3A]'
                        : mine
                        ? 'px-4 py-2.5 bg-[#B85D6E] text-white rounded-br-md'
                        : 'px-4 py-2.5 bg-white border border-[#E8DFD5] text-[#2B2420] rounded-bl-md'
                    }`}
                  >
                    {!mine && msg.kind !== 'pulse' && (
                      <p className="text-[10px] font-semibold text-[#964555] mb-0.5">
                        {msg.senderName}
                      </p>
                    )}

                    {msg.replyPreview && (
                      <div
                        className={`text-[11px] mb-1.5 px-2.5 py-1 rounded-lg border-l-2 ${
                          mine
                            ? 'bg-white/15 border-white/60 text-white/90'
                            : 'bg-[#FAF6F1] border-[#B85D6E] text-[#6B5F56]'
                        }`}
                      >
                        {msg.replyPreview}
                      </div>
                    )}

                    {msg.kind === 'photo' && msg.mediaData ? (
                      msg.viewOnce ? (
                        alreadyViewedByMe ? (
                          <div className={`flex items-center gap-2 text-xs italic py-1 ${mine ? 'text-white/80' : 'text-[#6B5F56]'}`}>
                            <EyeOff className="w-4 h-4 shrink-0" />
                            <span>View-once photo opened</span>
                          </div>
                        ) : mine ? (
                          <div className="space-y-1">
                            <button
                              type="button"
                              onClick={() => setPreviewPhoto({ msg, src: msg.mediaData! })}
                              className="inline-flex items-center gap-2 text-xs font-medium underline underline-offset-2"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              View-once photo ({openedByPartner ? 'Opened' : 'Unopened'})
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleOpenViewOnce(msg)}
                            className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-[#F9EBEF] text-[#964555] text-xs font-medium hover:bg-[#F2DCE3]"
                          >
                            <Eye className="w-4 h-4" />
                            Tap to view once
                          </button>
                        )
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPreviewPhoto({ msg, src: msg.mediaData! })}
                          className="block rounded-xl overflow-hidden max-w-[260px]"
                        >
                          <img
                            src={msg.mediaData}
                            alt="Shared memory"
                            className="w-full max-h-64 object-cover rounded-xl"
                          />
                        </button>
                      )
                    ) : msg.kind === 'voice' && msg.mediaData ? (
                      <div className="space-y-1 min-w-[200px] sm:min-w-[230px]">
                        <p className={`text-[11px] font-medium ${mine ? 'text-white/90' : 'text-[#6B5F56]'}`}>
                          Voice note · {msg.mediaDurationSec || 0}s
                        </p>
                        <audio controls src={msg.mediaData} className="w-full h-9" />
                      </div>
                    ) : msg.kind === 'pulse' ? (
                      <div className="flex items-center gap-2 font-display italic text-sm">
                        <Heart className="w-4 h-4 fill-[#B85D6E] text-[#B85D6E] shrink-0" />
                        <span>{msg.text}</span>
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                    )}

                    {/* Reactions pill */}
                    {reactionList.length > 0 && (
                      <span
                        className={`absolute -bottom-2.5 ${mine ? 'left-2' : 'right-2'} inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white border border-[#E8DFD5] text-[11px] shadow-xs`}
                      >
                        {reactionList.join('')}
                      </span>
                    )}
                  </div>

                  {/* Action buttons (react, reply, delete) */}
                  <div className="flex items-center gap-0.5 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 focus-within:opacity-100 transition-opacity relative">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveReactId((cur) => (cur === msg.id ? null : msg.id));
                      }}
                      aria-label="React to message"
                      className="p-1 text-xs text-[#6B5F56] hover:text-[#B85D6E]"
                    >
                      ♡
                    </button>
                    <button
                      type="button"
                      onClick={() => setReplyTo(msg)}
                      aria-label="Reply to message"
                      className="p-1 text-[#6B5F56] hover:text-[#2B2420]"
                    >
                      <Reply className="w-3.5 h-3.5" />
                    </button>
                    {mine && (
                      <button
                        type="button"
                        onClick={() => void handleDelete(msg.id)}
                        aria-label="Delete message"
                        className="p-1 text-[#6B5F56] hover:text-[#964555]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}

                    {activeReactId === msg.id && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className={`absolute bottom-7 ${mine ? 'right-0' : 'left-0'} z-20 flex items-center gap-1 px-2 py-1 rounded-full bg-white border border-[#E8DFD5] shadow-md`}
                      >
                        {REACTION_EMOJIS.map((emoji) => (
                          <button
                            key={emoji}
                            type="button"
                            onClick={() => {
                              setActiveReactId(null);
                              void toggleMessageReaction(spaceId, msg, user.uid, emoji);
                            }}
                            className="w-7 h-7 rounded-full hover:bg-[#F9EBEF] text-sm flex items-center justify-center"
                          >
                            {emoji}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1 mt-1.5 px-1 text-[10px] text-[#6B5F56] font-mono-nums">
                  <span>{timeLabel}</span>
                  {mine && (
                    <CheckCheck
                      className={`w-3.5 h-3.5 ${
                        seenByBoth ? 'text-[#4E6E5B]' : 'text-[#CFC5BA]'
                      }`}
                    />
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Quick Love Notes */}
      <div className="px-4 pt-2 pb-1.5 bg-white border-t border-[#F3ECE3] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
        {QUICK_NOTES.map((note) => (
          <button
            key={note}
            type="button"
            disabled={sending}
            onClick={() => void handleSend(undefined, note)}
            className="px-3 py-1 rounded-full bg-[#F9EBEF] text-[#964555] text-xs font-medium hover:bg-[#F2DCE3] transition-colors whitespace-nowrap shrink-0"
          >
            {note}
          </button>
        ))}
      </div>

      {replyTo && (
        <div className="px-4 py-2 bg-[#FAF6F1] border-t border-[#EFE7DD] flex items-center justify-between gap-2 text-xs text-[#6B5F56]">
          <p className="truncate">
            Replying to <strong className="text-[#2B2420]">{replyTo.senderName}:</strong>{' '}
            {replyTo.text}
          </p>
          <button
            type="button"
            onClick={() => setReplyTo(null)}
            aria-label="Cancel reply"
            className="p-1 text-[#6B5F56] hover:text-[#2B2420]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {error && (
        <p className="px-4 py-2 text-xs text-[#964555] bg-[#F9EBEF] border-t border-[#E9CFD6]">
          {error}
        </p>
      )}

      {/* Composer / Voice Note Bar */}
      <div className="px-3 sm:px-4 py-2.5 bg-white border-t border-[#EFE7DD] shrink-0">
        {recording ? (
          <div className="flex items-center justify-between gap-3 py-1">
            <div className="flex items-center gap-2 text-sm text-[#964555] font-medium">
              <span className="w-2.5 h-2.5 rounded-full bg-[#B85D6E] animate-pulse" />
              <span className="font-mono-nums">Recording {recordSeconds}s / 35s</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => stopRecording(true)}
                className="px-3 py-2 rounded-xl border border-[#DCD2C7] text-xs font-medium text-[#6B5F56] hover:bg-[#FAF6F1] min-h-[40px]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => stopRecording(false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555] min-h-[40px]"
              >
                <Square className="w-3.5 h-3.5 fill-white" />
                Send voice
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSend(e)} className="flex items-center gap-1.5 sm:gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={(e) => void handlePhotoSelect(e)}
              className="hidden"
            />
            <button
              type="button"
              disabled={sending}
              onClick={() => fileInputRef.current?.click()}
              title="Send photo"
              aria-label="Send photo"
              className="inline-flex items-center justify-center w-10 h-10 rounded-xl border border-[#E8DFD5] text-[#6B5F56] hover:bg-[#FAF6F1] hover:text-[#2B2420] shrink-0"
            >
              <Camera className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setViewOnceToggle((v) => !v)}
              title="Toggle view-once for next photo"
              aria-label="Toggle view-once photo"
              className={`inline-flex items-center justify-center w-10 h-10 rounded-xl border shrink-0 transition-colors ${
                viewOnceToggle
                  ? 'bg-[#F9EBEF] border-[#B85D6E] text-[#964555]'
                  : 'border-[#E8DFD5] text-[#6B5F56] hover:bg-[#FAF6F1]'
              }`}
            >
              {viewOnceToggle ? <Eye className="w-4 h-4" /> : <ImageIcon className="w-4 h-4" />}
            </button>
            <input
              type="text"
              value={draft}
              maxLength={1200}
              onChange={(e) => {
                setDraft(e.target.value);
                notifyTyping(e.target.value);
              }}
              placeholder={
                viewOnceToggle
                  ? 'View-once ON — tap camera to send...'
                  : `${t.writeMessage} ${partnerLabel}...`
              }
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[42px]"
            />
            {draft.trim() ? (
              <button
                type="submit"
                disabled={sending}
                aria-label="Send message"
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#2B2420] text-white hover:bg-[#3F3631] disabled:opacity-40 transition-colors shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={sending}
                onClick={() => void startRecording()}
                aria-label="Record voice note"
                title="Record voice note"
                className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-[#4E6E5B] text-white hover:bg-[#3E5A49] disabled:opacity-40 transition-colors shrink-0"
              >
                <Mic className="w-4 h-4" />
              </button>
            )}
          </form>
        )}
      </div>

      {/* Fullscreen Photo / View-Once Modal */}
      {previewPhoto && (
        <div
          className="fixed inset-0 z-50 bg-[#2B2420]/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewPhoto(null)}
        >
          <div
            className="relative max-w-lg w-full space-y-3 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setPreviewPhoto(null)}
              aria-label="Close photo"
              className="ml-auto w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25"
            >
              <X className="w-4 h-4" />
            </button>
            <img
              src={previewPhoto.src}
              alt="Private photo"
              className="w-full max-h-[75vh] object-contain rounded-2xl border border-white/20"
            />
            {previewPhoto.msg.viewOnce && (
              <p className="text-xs text-white/80">
                View-once photo — once closed, it stays hidden on the receiver’s side.
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
