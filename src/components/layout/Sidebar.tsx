import { useEffect, useState } from 'react';
import { Search, Plus, LogOut, Shield, Circle, MessageSquare } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { useAuth } from '../../contexts/AuthContext';
import { Profile } from '../../types';

interface SidebarProps {
  selectedPeer: Profile | null;
  onSelectPeer: (peer: Profile) => void;
  onStartSearch: () => void;
}

interface ActiveConvo {
  user: Profile;
  pendingCount: number;
  lastMessage: string;
}

export default function Sidebar({ selectedPeer, onSelectPeer, onStartSearch }: SidebarProps) {
  const { user, profile, signOut } = useAuth();
  const [conversations, setConversations] = useState<ActiveConvo[]>([]);

  useEffect(() => {
    if (!user) return;

    async function loadConversations() {
      const { data: msgs } = await supabase
        .from('messages')
        .select('sender_id, receiver_id, status, created_at')
        .or(`sender_id.eq.${user!.id},receiver_id.eq.${user!.id}`)
        .neq('status', 'deleted')
        .order('created_at', { ascending: false });

      if (!msgs) return;

      const peerIds = new Set<string>();
      msgs.forEach((m) => {
        const peerId = m.sender_id === user!.id ? m.receiver_id : m.sender_id;
        peerIds.add(peerId);
      });

      if (peerIds.size === 0) return;

      const { data: peers } = await supabase
        .from('profiles')
        .select('*')
        .in('id', Array.from(peerIds));

      if (!peers) return;

      const convos: ActiveConvo[] = peers.map((peer) => {
        const peerMsgs = msgs.filter(
          (m) => m.sender_id === peer.id || m.receiver_id === peer.id
        );
        const pending = peerMsgs.filter(
          (m) => m.sender_id === peer.id && (m.status === 'sent' || m.status === 'delivered')
        ).length;

        return {
          user: peer as Profile,
          pendingCount: pending,
          lastMessage: peerMsgs[0]?.created_at ?? '',
        };
      });

      convos.sort((a, b) => new Date(b.lastMessage).getTime() - new Date(a.lastMessage).getTime());
      setConversations(convos);
    }

    loadConversations();

    const channel = supabase
      .channel('sidebar-updates')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, loadConversations)
      .subscribe();

    return () => { channel.unsubscribe(); };
  }, [user]);

  const initials = profile?.display_name.slice(0, 2).toUpperCase() ?? 'U';

  return (
    <aside className="w-72 h-full flex flex-col bg-[#0d0d0f] border-r border-[#1e1e22]">
      <div className="p-4 border-b border-[#1e1e22]">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#00c9a7] to-[#007acc] flex items-center justify-center flex-shrink-0">
            <Shield className="w-4 h-4 text-white" />
          </div>
          <div className="min-w-0">
            <h1 className="text-white font-bold text-base leading-tight">Ephemeral</h1>
            <p className="text-[#5a5a6a] text-xs truncate">@{profile?.username}</p>
          </div>
          <button
            onClick={signOut}
            className="ml-auto w-8 h-8 flex items-center justify-center rounded-lg text-[#5a5a6a] hover:text-red-400 hover:bg-red-500/10 transition-all"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        <button
          onClick={onStartSearch}
          className="w-full flex items-center gap-2.5 bg-[#141416] border border-[#1e1e22] hover:border-[#00c9a7]/30 rounded-xl px-3 py-2.5 transition-all duration-200 group"
        >
          <Search className="w-4 h-4 text-[#4a4a5a] group-hover:text-[#00c9a7] transition-colors" />
          <span className="text-[#4a4a5a] group-hover:text-[#8888a0] text-sm transition-colors">Search by username...</span>
          <Plus className="w-4 h-4 text-[#4a4a5a] group-hover:text-[#00c9a7] ml-auto transition-colors" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto">
        {conversations.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full p-6 text-center">
            <MessageSquare className="w-8 h-8 text-[#2a2a32] mb-3" />
            <p className="text-[#4a4a5a] text-sm">No active chats</p>
            <p className="text-[#2a2a32] text-xs mt-1">Find someone to start chatting</p>
          </div>
        ) : (
          <div className="p-2 space-y-0.5">
            {conversations.map(({ user: peer, pendingCount }) => {
              const isSelected = selectedPeer?.id === peer.id;
              const peerInitials = peer.display_name.slice(0, 2).toUpperCase();

              return (
                <button
                  key={peer.id}
                  onClick={() => onSelectPeer(peer)}
                  className={`w-full flex items-center gap-3 p-3 rounded-xl transition-all duration-150 ${
                    isSelected
                      ? 'bg-[#00c9a7]/10 border border-[#00c9a7]/20'
                      : 'hover:bg-[#141416] border border-transparent'
                  }`}
                >
                  <div className="relative flex-shrink-0">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold ${
                      isSelected ? 'bg-gradient-to-br from-[#00c9a7] to-[#007acc]' : 'bg-[#1e1e22]'
                    }`}>
                      {peerInitials}
                    </div>
                    {peer.is_online && (
                      <Circle className="absolute -bottom-0.5 -right-0.5 w-3 h-3 fill-[#22c55e] text-[#22c55e]" />
                    )}
                  </div>

                  <div className="flex-1 min-w-0 text-left">
                    <p className={`text-sm font-medium truncate ${isSelected ? 'text-[#00c9a7]' : 'text-white'}`}>
                      {peer.display_name}
                    </p>
                    <p className="text-[#5a5a6a] text-xs truncate">@{peer.username}</p>
                  </div>

                  {pendingCount > 0 && (
                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-[#00c9a7] text-black text-[10px] font-bold flex items-center justify-center">
                      {pendingCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      <div className="p-3 border-t border-[#1e1e22]">
        <div className="flex items-center gap-2.5 px-2 py-2">
          <div className="relative">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#00c9a7] to-[#007acc] flex items-center justify-center text-white text-xs font-bold">
              {initials}
            </div>
            <Circle className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 fill-[#22c55e] text-[#22c55e]" />
          </div>
          <div className="min-w-0">
            <p className="text-white text-sm font-medium truncate">{profile?.display_name}</p>
            <p className="text-[#5a5a6a] text-xs">Online</p>
          </div>
        </div>
      </div>
    </aside>
  );
}
