import { useState, useRef } from 'react';
import { Search, X, ArrowRight, Circle } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { Profile } from '../../types';
import { useAuth } from '../../contexts/AuthContext';

interface UserSearchProps {
  onSelectUser: (profile: Profile) => void;
  onClose: () => void;
}

export default function UserSearch({ onSelectUser, onClose }: UserSearchProps) {
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  async function search(q: string) {
    if (!q.trim() || !user) {
      setResults([]);
      setSearched(false);
      return;
    }

    setLoading(true);
    setSearched(true);

    const { data } = await supabase
      .from('profiles')
      .select('*')
      .ilike('username', `%${q.trim()}%`)
      .neq('id', user.id)
      .limit(10);

    setResults((data as Profile[]) ?? []);
    setLoading(false);
  }

  function handleInput(e: React.ChangeEvent<HTMLInputElement>) {
    const val = e.target.value;
    setQuery(val);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(val), 300);
  }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 px-4 bg-black/60 backdrop-blur-sm" onClick={onClose}>
      <div
        className="w-full max-w-md bg-[#0d0d0f] border border-[#1e1e22] rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[#1e1e22]">
          <Search className="w-5 h-5 text-[#00c9a7] flex-shrink-0" />
          <input
            autoFocus
            type="text"
            value={query}
            onChange={handleInput}
            placeholder="Search by username..."
            className="flex-1 bg-transparent text-white placeholder-[#4a4a5a] focus:outline-none text-sm"
          />
          <button
            onClick={onClose}
            className="w-7 h-7 flex items-center justify-center rounded-lg text-[#5a5a6a] hover:text-white hover:bg-[#1e1e22] transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-80 overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <div className="w-5 h-5 border-2 border-[#00c9a7]/30 border-t-[#00c9a7] rounded-full animate-spin" />
            </div>
          ) : results.length > 0 ? (
            <div className="p-2">
              {results.map((p) => (
                <button
                  key={p.id}
                  onClick={() => { onSelectUser(p); onClose(); }}
                  className="w-full flex items-center gap-3 p-3 rounded-xl hover:bg-[#141416] transition-all group"
                >
                  <div className="relative flex-shrink-0">
                    <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#00c9a7] to-[#007acc] flex items-center justify-center text-white text-sm font-bold">
                      {p.display_name.slice(0, 2).toUpperCase()}
                    </div>
                    {p.is_online && (
                      <Circle className="absolute -bottom-0.5 -right-0.5 w-3 h-3 fill-[#22c55e] text-[#22c55e]" />
                    )}
                  </div>
                  <div className="flex-1 text-left min-w-0">
                    <p className="text-white text-sm font-medium truncate">{p.display_name}</p>
                    <p className="text-[#5a5a6a] text-xs">@{p.username}</p>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#3a3a4a] group-hover:text-[#00c9a7] transition-colors" />
                </button>
              ))}
            </div>
          ) : searched ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <p className="text-[#5a5a6a] text-sm">No users found for "{query}"</p>
            </div>
          ) : (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <p className="text-[#4a4a5a] text-sm">Type a username to search</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
