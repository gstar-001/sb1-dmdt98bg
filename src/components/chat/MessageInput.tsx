import { useRef, useState, ChangeEvent, FormEvent } from 'react';
import { Send, ImagePlus, X } from 'lucide-react';

interface MessageInputProps {
  onSend: (text: string, file?: File) => Promise<void>;
  disabled?: boolean;
}

export default function MessageInput({ onSend, disabled }: MessageInputProps) {
  const [text, setText] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  function handleFileChange(e: ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    const url = URL.createObjectURL(f);
    setPreview(url);
  }

  function removeFile() {
    setFile(null);
    if (preview) URL.revokeObjectURL(preview);
    setPreview(null);
    if (fileRef.current) fileRef.current.value = '';
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  }

  async function handleSubmit(e?: FormEvent) {
    e?.preventDefault();
    if ((!text.trim() && !file) || sending || disabled) return;
    setSending(true);
    try {
      await onSend(text.trim(), file ?? undefined);
      setText('');
      removeFile();
      if (textareaRef.current) textareaRef.current.style.height = 'auto';
    } finally {
      setSending(false);
    }
  }

  function handleTextChange(e: ChangeEvent<HTMLTextAreaElement>) {
    setText(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 120) + 'px';
  }

  return (
    <div className="p-4 border-t border-[#1e1e22] bg-[#0d0d0f]">
      {preview && (
        <div className="relative inline-block mb-3">
          <img src={preview} alt="Preview" className="h-20 w-20 rounded-lg object-cover border border-[#1e1e22]" />
          <button
            onClick={removeFile}
            className="absolute -top-2 -right-2 w-5 h-5 bg-red-500 rounded-full flex items-center justify-center hover:bg-red-400 transition-colors"
          >
            <X className="w-3 h-3 text-white" />
          </button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          disabled={disabled || sending}
          className="flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-xl bg-[#141416] border border-[#1e1e22] text-[#6b6b80] hover:text-[#00c9a7] hover:border-[#00c9a7]/40 transition-all duration-200 disabled:opacity-40"
        >
          <ImagePlus className="w-5 h-5" />
        </button>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={handleFileChange} />

        <div className="flex-1 relative">
          <textarea
            ref={textareaRef}
            value={text}
            onChange={handleTextChange}
            onKeyDown={handleKeyDown}
            placeholder="Type a message..."
            disabled={disabled || sending}
            rows={1}
            className="w-full bg-[#141416] border border-[#1e1e22] rounded-xl px-4 py-2.5 text-white placeholder-[#3a3a4a] focus:outline-none focus:border-[#00c9a7]/50 transition-colors text-sm resize-none leading-relaxed disabled:opacity-40"
            style={{ minHeight: '42px', maxHeight: '120px' }}
          />
        </div>

        <button
          type="button"
          onClick={() => handleSubmit()}
          disabled={(!text.trim() && !file) || sending || disabled}
          className="flex-shrink-0 w-10 h-10 flex items-center justify-center rounded-xl bg-gradient-to-br from-[#00c9a7] to-[#007acc] text-white hover:opacity-90 transition-all duration-200 disabled:opacity-30 disabled:cursor-not-allowed shadow-lg shadow-[#00c9a7]/20"
        >
          {sending ? (
            <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
          ) : (
            <Send className="w-4 h-4" />
          )}
        </button>
      </div>
      <p className="text-[#3a3a4a] text-[10px] mt-2 text-center">Messages are encrypted and auto-delete after reading</p>
    </div>
  );
}
