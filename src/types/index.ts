export interface Profile {
  id: string;
  username: string;
  display_name: string;
  phone_number?: string;
  avatar_url?: string;
  is_online: boolean;
  last_seen: string;
  public_key?: string;
  created_at: string;
}

export interface Message {
  id: string;
  sender_id: string;
  receiver_id: string;
  content?: string;
  iv?: string;
  media_url?: string;
  media_path?: string;
  message_type: 'text' | 'photo';
  status: 'sent' | 'delivered' | 'opened' | 'deleted';
  opened_at?: string;
  expires_at?: string;
  created_at: string;
  sender?: Profile;
  receiver?: Profile;
  decryptedContent?: string;
  timeRemaining?: number;
}

export interface CallSignal {
  id: string;
  caller_id: string;
  receiver_id: string;
  call_type: 'audio' | 'video';
  signal_type: 'offer' | 'answer' | 'ice-candidate' | 'end' | 'reject' | 'busy';
  signal_data?: RTCSessionDescriptionInit | RTCIceCandidateInit | null;
  created_at: string;
}

export interface ActiveCall {
  callId: string;
  peerId: string;
  peerProfile: Profile;
  callType: 'audio' | 'video';
  direction: 'incoming' | 'outgoing';
  status: 'ringing' | 'connecting' | 'active' | 'ended';
  startedAt?: Date;
}

export interface ConversationPreview {
  user: Profile;
  pendingCount: number;
  lastActivity: string;
}
