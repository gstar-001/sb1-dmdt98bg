import { useCallback } from 'react';
import { Check, CheckCheck, Image, Clock } from 'lucide-react';
import { Message } from '../../types';
import { calculateReadDuration } from '../../lib/messageTimer';
import MessageTimer from './MessageTimer';

interface MessageBubbleProps {
  message: Message;
  isMine: boolean;
  onExpire: (id: string) => void;
  onOpen: (id: string) => void;
}

function StatusIcon({ status }: { status: Message['status'] }) {
  if (status === 'sent') return <Check className="w-3 h-3 text-[#4a4a5a]" />;
  if (status === 'delivered') return <CheckCheck className="w-3 h-3 text-[#4a4a5a]" />;
  if (status === 'opened') return <CheckCheck className="w-3 h-3 text-[#00c9a7]" />;
  return null;
}

export default function MessageBubble({ message, isMine, onExpire, onOpen }: MessageBubbleProps) {
  const isOpened = message.status === 'opened';
  const isUnopened = !isMine && message.status === 'delivered';
  const total = calculateReadDuration(message.decryptedContent ?? '', message.message_type);

  const handleExpire = useCallback(() => {
    onExpire(message.id);
  }, [message.id, onExpire]);

  return (
    <div className={`flex ${isMine ? 'justify-end' : 'justify-start'} mb-3 group`}>
      <div className={`max-w-[75%] ${isMine ? 'order-last' : ''}`}>
        {isUnopened ? (
          <button
            onClick={() => onOpen(message.id)}
            className="flex items-center gap-2 bg-[#00c9a7]/10 border border-[#00c9a7]/30 rounded-2xl px-4 py-3 hover:bg-[#00c9a7]/15 transition-all duration-200 cursor-pointer group"
          >
            <div className="w-8 h-8 rounded-full bg-[#00c9a7]/20 flex items-center justify-center">
              {message.message_type === 'photo' ? (
                <Image className="w-4 h-4 text-[#00c9a7]" />
              ) : (
                <Clock className="w-4 h-4 text-[#00c9a7]" />
              )}
            </div>
            <div>
              <p className="text-[#00c9a7] text-sm font-medium">
                {message.message_type === 'photo' ? 'Photo' : 'Message'}
              </p>
              <p className="text-[#6b6b80] text-xs">Tap to reveal</p>
            </div>
          </button>
        ) : (
          <div
            className={`rounded-2xl overflow-hidden shadow-lg ${
              isMine
                ? 'bg-gradient-to-br from-[#00c9a7] to-[#00a88a] rounded-tr-sm'
                : 'bg-[#141416] border border-[#1e1e22] rounded-tl-sm'
            }`}
          >
            {message.message_type === 'photo' && message.media_url ? (
              <div className="relative">
                <img
                  src={message.media_url}
                  alt="Message media"
                  className="max-w-[280px] max-h-[320px] object-cover w-full"
                  onContextMenu={(e) => e.preventDefault()}
                  draggable={false}
                />
                {message.decryptedContent && (
                  <div className="px-3 pb-2 pt-1">
                    <p className={`text-sm leading-relaxed ${isMine ? 'text-black' : 'text-[#e0e0e0]'}`}>
                      {message.decryptedContent}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="px-4 py-3">
                <p className={`text-sm leading-relaxed whitespace-pre-wrap break-words ${isMine ? 'text-black' : 'text-[#e0e0e0]'}`}>
                  {message.decryptedContent ?? '...'}
                </p>
              </div>
            )}

            <div className={`flex items-center justify-between gap-3 px-3 pb-2 ${isMine ? '' : ''}`}>
              {isOpened && message.expires_at ? (
                <MessageTimer expiresAt={message.expires_at} total={total} onExpire={handleExpire} />
              ) : (
                <span className="text-xs text-black/50" />
              )}
              <div className="flex items-center gap-1 ml-auto">
                <span className={`text-[10px] ${isMine ? 'text-black/50' : 'text-[#5a5a6a]'}`}>
                  {new Date(message.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </span>
                {isMine && <StatusIcon status={message.status} />}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
