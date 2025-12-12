/*
  # Add status column to items table

  1. Changes
    - Add `status` column to `items` table with enum values
    - Default status is 'pending'
    - Possible values: pending, in_progress, completed, cancelled

  2. Status meanings
    - pending: Chờ xử lý
    - in_progress: Đang thực hiện
    - completed: Hoàn thành
    - cancelled: Đã hủy
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'status'
  ) THEN
    ALTER TABLE items ADD COLUMN status text DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled'));
  END IF;
END $$;