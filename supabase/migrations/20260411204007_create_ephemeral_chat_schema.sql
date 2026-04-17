
/*
  # Ephemeral Chat App Schema

  ## Overview
  Creates the complete database schema for a one-time, self-destructing chat application.
  All message data is stored temporarily and auto-deleted after being read.

  ## New Tables

  ### 1. profiles
  Stores user account information.
  - id: UUID linked to auth.users
  - username: Unique identifier for user discovery (required)
  - display_name: Friendly display name
  - phone_number: Optional, for contact discovery
  - avatar_url: Optional profile photo
  - is_online: Real-time online status
  - last_seen: Last activity timestamp
  - public_key: ECDH public key for E2EE key exchange

  ### 2. messages
  Stores ephemeral messages — deleted after recipient reads them.
  - sender_id / receiver_id: Participants
  - content: Encrypted message content (ciphertext only)
  - iv: AES-GCM initialization vector
  - media_url: Temporary URL for photo messages
  - media_path: Storage path for cleanup
  - message_type: 'text' or 'photo'
  - status: sent → delivered → opened → deleted
  - opened_at: When recipient first viewed the message
  - expires_at: Auto-calculated deletion time (based on length)

  ### 3. call_signals
  Stores WebRTC signaling data for peer-to-peer calls.
  - Very short-lived, deleted after call ends
  - signal_type: offer, answer, ice-candidate, end, reject
  - signal_data: WebRTC SDP/ICE data (JSONB)

  ## Security
  - RLS enabled on all tables
  - Users can only access their own data
  - Messages only accessible to sender and receiver
  - Call signals only accessible to caller and receiver

  ## Notes
  - No message history is retained after deletion
  - The messages table is designed for minimal retention
  - All content is encrypted client-side before storage
*/

-- ==================== PROFILES ====================

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username text UNIQUE NOT NULL,
  display_name text NOT NULL,
  phone_number text UNIQUE,
  avatar_url text,
  is_online boolean DEFAULT false,
  last_seen timestamptz DEFAULT now(),
  public_key text,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users can view any profile for discovery"
  ON profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can insert own profile"
  ON profiles FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can update own profile"
  ON profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

CREATE POLICY "Users can delete own profile"
  ON profiles FOR DELETE
  TO authenticated
  USING (auth.uid() = id);

-- Index for username search
CREATE INDEX IF NOT EXISTS profiles_username_idx ON profiles (username);
CREATE INDEX IF NOT EXISTS profiles_phone_idx ON profiles (phone_number);

-- ==================== MESSAGES ====================

CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  content text,
  iv text,
  media_url text,
  media_path text,
  message_type text NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'photo')),
  status text NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'delivered', 'opened', 'deleted')),
  opened_at timestamptz,
  expires_at timestamptz,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Sender can insert messages"
  ON messages FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = sender_id);

CREATE POLICY "Participants can view their messages"
  ON messages FOR SELECT
  TO authenticated
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "Participants can update message status"
  ON messages FOR UPDATE
  TO authenticated
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id)
  WITH CHECK (auth.uid() = sender_id OR auth.uid() = receiver_id);

CREATE POLICY "Participants can delete messages"
  ON messages FOR DELETE
  TO authenticated
  USING (auth.uid() = sender_id OR auth.uid() = receiver_id);

-- Indexes for real-time queries
CREATE INDEX IF NOT EXISTS messages_receiver_id_idx ON messages (receiver_id, created_at);
CREATE INDEX IF NOT EXISTS messages_sender_id_idx ON messages (sender_id, created_at);
CREATE INDEX IF NOT EXISTS messages_status_idx ON messages (status);

-- ==================== CALL SIGNALS ====================

CREATE TABLE IF NOT EXISTS call_signals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  caller_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  receiver_id uuid NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
  call_type text NOT NULL CHECK (call_type IN ('audio', 'video')),
  signal_type text NOT NULL CHECK (signal_type IN ('offer', 'answer', 'ice-candidate', 'end', 'reject', 'busy')),
  signal_data jsonb,
  created_at timestamptz DEFAULT now()
);

ALTER TABLE call_signals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Callers can insert signals"
  ON call_signals FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = caller_id OR auth.uid() = receiver_id);

CREATE POLICY "Participants can view call signals"
  ON call_signals FOR SELECT
  TO authenticated
  USING (auth.uid() = caller_id OR auth.uid() = receiver_id);

CREATE POLICY "Participants can update call signals"
  ON call_signals FOR UPDATE
  TO authenticated
  USING (auth.uid() = caller_id OR auth.uid() = receiver_id)
  WITH CHECK (auth.uid() = caller_id OR auth.uid() = receiver_id);

CREATE POLICY "Participants can delete call signals"
  ON call_signals FOR DELETE
  TO authenticated
  USING (auth.uid() = caller_id OR auth.uid() = receiver_id);

CREATE INDEX IF NOT EXISTS call_signals_receiver_idx ON call_signals (receiver_id, created_at);
CREATE INDEX IF NOT EXISTS call_signals_caller_idx ON call_signals (caller_id, created_at);

-- Enable realtime on all tables
ALTER PUBLICATION supabase_realtime ADD TABLE profiles;
ALTER PUBLICATION supabase_realtime ADD TABLE messages;
ALTER PUBLICATION supabase_realtime ADD TABLE call_signals;
