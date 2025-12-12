/*
  # Thêm cột lưu chứng từ thanh toán vào bảng items

  1. Thay đổi
    - Thêm cột `payment_proof_url` vào bảng `items` để lưu đường dẫn file chứng từ
    - Cột này sẽ lưu path của file trong storage bucket 'invoices'
  
  2. Mục đích
    - Lưu trữ chứng từ thanh toán (hóa đơn, biên lai, ảnh chuyển khoản, v.v.)
    - Phục vụ cho tính năng cập nhật công nợ với yêu cầu upload chứng từ
*/

-- Add payment proof column to items table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'payment_proof_url'
  ) THEN
    ALTER TABLE items ADD COLUMN payment_proof_url text;
  END IF;
END $$;