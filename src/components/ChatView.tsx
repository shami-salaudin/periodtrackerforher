import { FormEvent, useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import { User } from 'firebase/auth';
import {
  CheckCheck,
  Heart,
  Lock,
  Phone,
  Send,
  Trash2,
  Video,
} from 'lucide-react';
import {
  CallSession,
  ChatMessage,
  deleteChatMessage,
  markMessagesRead,
  sendChatMessage,
} from '../lib/chatService';

interface ChatViewProps {
  spaceId: string;
  user: User;
  myName: string;
  partnerLabel: string;
  messages: ChatMessage[];
  activeCall: CallSession | null;
  onStartCall: (type: 'video' | 'audio') => void;
}

const QUICK_NOTES = [
  'Thinking of you ♡',
  'Drinking water?',
  'Need a hug',
  'Tea time?',
  'Miss you so much',
  'Proud of you',
];

export function ChatView({
  spaceId,
  user,
  myName,
  partnerLabel,
  messages,
  activeCall,
  onStartCall,
}: ChatViewProps) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  useEffect(() => {
    if (messages.length > 0) {
      void markMessagesRead(spaceId, user.uid, messages);
    }
  }, [spaceId, user.uid, messages]);

  const handleSend = async (e?: FormEvent, presetText?: string) => {
    e?.preventDefault();
    const content = (presetText ?? draft).trim();
    if (!content || sending) return;
    setError('');
    setSending(true);
    try {
      await sendChatMessage(spaceId, user, myName, content);
      if (!presetText) setDraft('');
    } catch {
      setError('Could not send message. Please check your connection and try again.');
    } finally {
      setSending(false);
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
      <div className="px-5 py-4 border-b border-[#EFE7DD] bg-[#FAF6F1]/70 flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl text-[#2B2420] truncate">
              {partnerLabel}
            </h1>
            <Heart className="w-4 h-4 fill-[#B85D6E] text-[#B85D6E] shrink-0" />
          </div>
          <p className="text-[11px] text-[#6B5F56] flex items-center gap-1 mt-0.5">
            <Lock className="w-3 h-3 text-[#4E6E5B]" />
            Secret 2-person chat · <span className="font-tamil">நமது உரையாடல்</span>
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={Boolean(callBusy)}
            onClick={() => onStartCall('audio')}
            aria-label="Start voice call"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#DCD2C7] bg-white text-xs font-medium text-[#2B2420] hover:bg-[#FAF6F1] disabled:opacity-50 min-h-[40px]"
          >
            <Phone className="w-4 h-4 text-[#4E6E5B]" />
            <span className="hidden sm:inline">Voice</span>
          </button>
          <button
            type="button"
            disabled={Boolean(callBusy)}
            onClick={() => onStartCall('video')}
            aria-label="Start video call"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#B85D6E] text-white text-xs font-medium hover:bg-[#964555] disabled:opacity-50 min-h-[40px]"
          >
            <Video className="w-4 h-4" />
            <span className="hidden sm:inline">Video call</span>
          </button>
        </div>
      </div>

      {/* Messages Stream */}
      <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 space-y-3 bg-[#FAF6F1]/40">
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center px-6 space-y-2">
            <Heart className="w-7 h-7 fill-[#F3DCE3] text-[#B85D6E]" />
            <p className="font-display italic text-lg text-[#2B2420]">
              Just us two — say hello anytime
            </p>
            <p className="text-xs text-[#6B5F56] max-w-xs leading-relaxed">
              Every message, voice call, and video call stays locked strictly between Shamim and Nivedha.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const mine = msg.ownerId === user.uid;
            const timeLabel = msg.createdAt?.toDate
              ? format(msg.createdAt.toDate(), 'h:mm a')
              : 'Sending...';
            const seenByBoth = (msg.readBy || []).length >= 2;
            return (
              <div
                key={msg.id}
                className={`group flex flex-col ${mine ? 'items-end' : 'items-start'}`}
              >
                <div className={`flex items-end gap-1.5 max-w-[85%] sm:max-w-[70%] ${mine ? 'flex-row-reverse' : 'flex-row'}`}>
                  <div
                    className={`px-4 py-2.5 rounded-2xl text-sm leading-relaxed whitespace-pre-wrap break-words ${
                      mine
                        ? 'bg-[#B85D6E] text-white rounded-br-md'
                        : 'bg-white border border-[#E8DFD5] text-[#2B2420] rounded-bl-md'
                    }`}
                  >
                    {!mine && (
                      <p className="text-[10px] font-semibold text-[#964555] mb-0.5">
                        {msg.senderName}
                      </p>
                    )}
                    <p>{msg.text}</p>
                  </div>
                  {mine && (
                    <button
                      type="button"
                      onClick={() => handleDelete(msg.id)}
                      aria-label="Delete message"
                      className="opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity p-1.5 text-[#6B5F56] hover:text-[#964555]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="flex items-center gap-1 mt-1 px-1 text-[10px] text-[#6B5F56] font-mono-nums">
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
      <div className="px-4 pt-2.5 pb-1.5 bg-white border-t border-[#F3ECE3] flex items-center gap-2 overflow-x-auto no-scrollbar shrink-0">
        {QUICK_NOTES.map((note) => (
          <button
            key={note}
            type="button"
            disabled={sending}
            onClick={() => void handleSend(undefined, note)}
            className="px-3 py-1.5 rounded-full bg-[#F9EBEF] text-[#964555] text-xs font-medium hover:bg-[#F2DCE3] transition-colors whitespace-nowrap shrink-0"
          >
            {note}
          </button>
        ))}
      </div>

      {error && (
        <p className="px-4 py-2 text-xs text-[#964555] bg-[#F9EBEF] border-t border-[#E9CFD6]">
          {error}
        </p>
      )}

      {/* Message Composer */}
      <form
        onSubmit={(e) => void handleSend(e)}
        className="px-4 py-3 bg-white border-t border-[#EFE7DD] flex items-center gap-2 shrink-0"
      >
        <input
          type="text"
          value={draft}
          maxLength={1200}
          onChange={(e) => setDraft(e.target.value)}
          placeholder={`Write a sweet message to ${partnerLabel}...`}
          className="flex-1 px-4 py-2.5 rounded-xl border border-[#DCD2C7] text-sm bg-[#FAF6F1]/50 focus:bg-white focus:border-[#B85D6E] focus:outline-none min-h-[44px]"
        />
        <button
          type="submit"
          disabled={sending || !draft.trim()}
          aria-label="Send message"
          className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[#2B2420] text-white hover:bg-[#3F3631] disabled:opacity-40 transition-colors shrink-0"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
}
