/*
  # Add created_by field to items table

  ## Changes
    - Add `created_by` column to `items` table to track who created each item
    - Add foreign key constraint referencing auth.users
    - Add index for better query performance

  ## Notes
    - This allows tracking which user created each item
    - Field is optional (nullable) to support existing data
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'created_by'
  ) THEN
    ALTER TABLE items ADD COLUMN created_by uuid REFERENCES auth.users(id);
    CREATE INDEX IF NOT EXISTS idx_items_created_by ON items(created_by);
  END IF;
END $$;