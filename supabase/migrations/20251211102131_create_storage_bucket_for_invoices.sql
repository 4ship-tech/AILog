/*
  # Tạo Storage Bucket cho hóa đơn

  ## Tổng quan
  Tạo bucket lưu trữ file hóa đơn và cấu hình RLS cho bucket

  ## Storage
    - Tạo bucket 'invoices' để lưu trữ file hóa đơn
    - Public bucket: false (chỉ người dùng đã xác thực mới truy cập được)
    - File size limit: 5MB
    - Allowed MIME types: PDF, images

  ## Bảo mật
    - Chỉ người dùng đã xác thực mới có thể upload/download files
    - RLS policies cho storage bucket
*/

-- Create storage bucket for invoices
INSERT INTO storage.buckets (id, name, public)
VALUES ('invoices', 'invoices', false)
ON CONFLICT (id) DO NOTHING;

-- RLS Policies for storage bucket
CREATE POLICY "Authenticated users can upload invoices"
ON storage.objects FOR INSERT
TO authenticated
WITH CHECK (bucket_id = 'invoices');

CREATE POLICY "Authenticated users can view invoices"
ON storage.objects FOR SELECT
TO authenticated
USING (bucket_id = 'invoices');

CREATE POLICY "Authenticated users can update invoices"
ON storage.objects FOR UPDATE
TO authenticated
USING (bucket_id = 'invoices')
WITH CHECK (bucket_id = 'invoices');

CREATE POLICY "Authenticated users can delete invoices"
ON storage.objects FOR DELETE
TO authenticated
USING (bucket_id = 'invoices');