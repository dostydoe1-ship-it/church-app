/*
  # Create Profile Pictures Storage Bucket

  1. Storage Bucket
    - Create 'profile-pictures' bucket for member photos
    - Set size limit to 5MB per file
    - Allow image types only

  2. Security
    - Users can upload their own profile pictures
    - Super Admins and Admin Assistants can upload pictures for any member
    - All authenticated users can view profile pictures
*/

-- Create storage bucket for profile pictures
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'profile-pictures',
  'profile-pictures',
  true,
  5242880, -- 5MB
  ARRAY['image/jpeg', 'image/jpg', 'image/png', 'image/webp', 'image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- Allow authenticated users to upload their own profile picture
CREATE POLICY "Users can upload own profile picture"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'profile-pictures' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- Allow users to update their own profile picture
CREATE POLICY "Users can update own profile picture"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'profile-pictures' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- Allow users to delete their own profile picture
CREATE POLICY "Users can delete own profile picture"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'profile-pictures' AND
    (storage.foldername(name))[1] = auth.uid()::text
  );

-- Allow Super Admins and Admin Assistants to upload any profile picture
CREATE POLICY "Admins can upload any profile picture"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'profile-pictures' AND
    (is_super_admin() OR is_admin_assistant())
  );

-- Allow Super Admins and Admin Assistants to update any profile picture
CREATE POLICY "Admins can update any profile picture"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'profile-pictures' AND
    (is_super_admin() OR is_admin_assistant())
  );

-- Public read access for profile pictures (since bucket is public)
CREATE POLICY "Anyone can view profile pictures"
  ON storage.objects
  FOR SELECT
  TO public
  USING (bucket_id = 'profile-pictures');
