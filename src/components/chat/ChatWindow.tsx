import { useEffect, useRef, useState, useCallback } from 'react';
import { Phone, Video, ArrowLeft, Circle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { useCall } from '../../contexts/CallContext';
import { Message, Profile } from '../../types';
import { calculateReadDuration } from '../../lib/messageTimer';
import { encryptMessage, decryptMessage, getStoredPrivateKey } from '../../lib/encryption';
import MessageBubble from './MessageBubble';
import MessageInput from './MessageInput';

interface ChatWindowProps {
  peer: Profile;
  onBack: () => void;
}

export default function ChatWindow({ peer, onBack }: ChatWindowProps) {
  const { user, profile } = useAuth();
  const { startCall } = useCall();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const bottomRef = useRef<HTMLDivElement>(null);
  const processedIds = useRef<Set<string>>(new Set());

  async function decryptMsg(msg: Message): Promise<Message> {
    const privateKey = getStoredPrivateKey();
    const isMine = msg.sender_id === user?.id;

    if (!privateKey || !msg.content || !msg.iv) return { ...msg, decryptedContent: '[Encrypted]' };

    const theirPublicKey = isMine ? peer.public_key : profile?.public_key;
    if (!theirPublicKey) return { ...msg, decryptedContent: '[No key]' };

    try {
      const decrypted = await decryptMessage(msg.content, msg.iv, privateKey, theirPublicKey);
      return { ...msg, decryptedContent: decrypted };
    } catch {
      return { ...msg, decryptedContent: '[Decryption failed]' };
    }
  }

  async function loadMessages() {
    if (!user) return;
    const { data } = await supabase
      .from('messages')
      .select('*')
      .or(
        `and(sender_id.eq.${user.id},receiver_id.eq.${peer.id}),and(sender_id.eq.${peer.id},receiver_id.eq.${user.id})`
      )
      .neq('status', 'deleted')
      .order('created_at', { ascending: true });

    if (!data) return;

    const decrypted = await Promise.all(data.map(decryptMsg));
    setMessages(decrypted);
    setLoading(false);

    const undelivered = data.filter((m) => m.receiver_id === user.id && m.status === 'sent');
    if (undelivered.length > 0) {
      await supabase
        .from('messages')
        .update({ status: 'delivered' })
        .in('id', undelivered.map((m) => m.id));
    }
  }

  useEffect(() => {
    loadMessages();

    const channel = supabase
      .channel(`chat:${user?.id}:${peer.id}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages' },
        async (payload) => {
          const msg = payload.new as Message;
          const isRelevant =
            (msg.sender_id === user?.id && msg.receiver_id === peer.id) ||
            (msg.sender_id === peer.id && msg.receiver_id === user?.id);

          if (!isRelevant || processedIds.current.has(msg.id)) return;
          processedIds.current.add(msg.id);

          const decrypted = await decryptMsg(msg);
          setMessages((prev) => [...prev, decrypted]);

          if (msg.receiver_id === user?.id && msg.status === 'sent') {
            await supabase.from('messages').update({ status: 'delivered' }).eq('id', msg.id);
          }
        }
      )
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'messages' },
        async (payload) => {
          const updated = payload.new as Message;
          setMessages((prev) =>
            prev.map((m) => {
              if (m.id !== updated.id) return m;
              if (updated.status === 'deleted') return null as unknown as Message;
              return { ...m, ...updated, decryptedContent: m.decryptedContent };
            }).filter(Boolean)
          );
        }
      )
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'messages' },
        (payload) => {
          const deleted = payload.old as Message;
          setMessages((prev) => prev.filter((m) => m.id !== deleted.id));
        }
      )
      .subscribe();

    return () => {
      channel.unsubscribe();
    };
  }, [user?.id, peer.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  async function handleOpen(messageId: string) {
    const msg = messages.find((m) => m.id === messageId);
    if (!msg) return;

    const now = new Date();
    const duration = calculateReadDuration(msg.decryptedContent ?? '', msg.message_type);
    const expiresAt = new Date(now.getTime() + duration).toISOString();

    await supabase
      .from('messages')
      .update({ status: 'opened', opened_at: now.toISOString(), expires_at: expiresAt })
      .eq('id', messageId);
  }

  const handleExpire = useCallback(async (messageId: string) => {
    const msg = messages.find((m) => m.id === messageId);
    if (!msg) return;

    if (msg.media_path) {
      await supabase.storage.from('message-media').remove([msg.media_path]);
    }

    await supabase.from('messages').delete().eq('id', messageId);
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
  }, [messages]);

  async function handleSend(text: string, file?: File) {
    if (!user || !profile?.public_key || !peer.public_key) return;

    const privateKey = getStoredPrivateKey();
    if (!privateKey) return;

    let mediaUrl: string | null = null;
    let mediaPath: string | null = null;
    const messageType: 'text' | 'photo' = file ? 'photo' : 'text';

    if (file) {
      const ext = file.name.split('.').pop();
      mediaPath = `${user.id}/${Date.now()}.${ext}`;
      const { data: uploadData } = await supabase.storage
        .from('message-media')
        .upload(mediaPath, file, { cacheControl: '3600', upsert: false });

      if (uploadData) {
        const { data: urlData } = await supabase.storage
          .from('message-media')
          .createSignedUrl(uploadData.path, 60 * 60 * 2);
        mediaUrl = urlData?.signedUrl ?? null;
      }
    }

    const contentToEncrypt = text || (file ? file.name : '');
    let encryptedContent: string | null = null;
    let iv: string | null = null;

    if (contentToEncrypt) {
      const encrypted = await encryptMessage(contentToEncrypt, privateKey, peer.public_key);
      encryptedContent = encrypted.ciphertext;
      iv = encrypted.iv;
    }

    const { data: newMsg } = await supabase
      .from('messages')
      .insert({
        sender_id: user.id,
        receiver_id: peer.id,
        content: encryptedContent,
        iv,
        media_url: mediaUrl,
        media_path: mediaPath,
        message_type: messageType,
        status: 'sent',
      })
      .select()
      .single();

    if (newMsg) {
      processedIds.current.add(newMsg.id);
      const decrypted = await decryptMsg(newMsg as Message);
      setMessages((prev) => [...prev, decrypted]);
    }
  }

  const initials = peer.display_name.slice(0, 2).toUpperCase();

  return (
    <div className="flex flex-col h-full bg-[#050507]">
      <div className="flex items-center gap-3 px-4 py-3 border-b border-[#1e1e22] bg-[#0d0d0f]">
        <button
          onClick={onBack}
          className="lg:hidden w-8 h-8 flex items-center justify-center rounded-lg text-[#6b6b80] hover:text-white hover:bg-[#1e1e22] transition-all"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="relative">
          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#00c9a7] to-[#007acc] flex items-center justify-center text-white text-sm font-bold">
            {initials}
          </div>
          {peer.is_online && (
            <Circle className="absolute -bottom-0.5 -right-0.5 w-3 h-3 fill-[#22c55e] text-[#22c55e]" />
          )}
        </div>

        <div className="flex-1 min-w-0">
          <p className="text-white font-semibold text-sm truncate">{peer.display_name}</p>
          <p className="text-[#00c9a7] text-xs">@{peer.username} {peer.is_online ? '· online' : ''}</p>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => startCall(peer, 'audio')}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-[#6b6b80] hover:text-[#00c9a7] hover:bg-[#141416] transition-all"
          >
            <Phone className="w-4 h-4" />
          </button>
          <button
            onClick={() => startCall(peer, 'video')}
            className="w-9 h-9 flex items-center justify-center rounded-xl text-[#6b6b80] hover:text-[#00c9a7] hover:bg-[#141416] transition-all"
          >
            <Video className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-1">
        {loading ? (
          <div className="flex items-center justify-center h-full">
            <div className="w-6 h-6 border-2 border-[#00c9a7]/30 border-t-[#00c9a7] rounded-full animate-spin" />
          </div>
        ) : messages.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full text-center">
            <div className="w-14 h-14 rounded-2xl bg-[#141416] border border-[#1e1e22] flex items-center justify-center mb-3">
              <span className="text-2xl">🔒</span>
            </div>
            <p className="text-[#5a5a6a] text-sm">Send a message to start a secure chat</p>
            <p className="text-[#3a3a4a] text-xs mt-1">All messages vanish after being read</p>
          </div>
        ) : (
          messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              isMine={msg.sender_id === user?.id}
              onExpire={handleExpire}
              onOpen={handleOpen}
            />
          ))
        )}
        <div ref={bottomRef} />
      </div>

      <MessageInput onSend={handleSend} />
    </div>
  );
}
