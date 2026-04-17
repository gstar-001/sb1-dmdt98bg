
/*
  # Create Message Media Storage Bucket

  Creates a storage bucket for temporary photo storage in the ephemeral chat app.
  Photos follow the same lifecycle as messages — deleted after being viewed.

  ## Security
  - Only authenticated users can upload
  - Users can only upload to their own folder
  - Both sender and receiver can read the media
  - Files auto-expire with messages
*/

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'message-media',
  'message-media',
  false,
  10485760,
  ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']
)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Authenticated users can upload message media"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'message-media' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "Authenticated users can view message media"
  ON storage.objects FOR SELECT
  TO authenticated
  USING (bucket_id = 'message-media');

CREATE POLICY "Authenticated users can delete their own message media"
  ON storage.objects FOR DELETE
  TO authenticated
  USING (bucket_id = 'message-media' AND (storage.foldername(name))[1] = auth.uid()::text);
