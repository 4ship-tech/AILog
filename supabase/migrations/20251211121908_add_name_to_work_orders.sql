/*
  # Add name column to work_orders table

  1. Changes
    - Add `name` column to `work_orders` table
      - Type: text
      - Not null with default empty string
      - Purpose: Store the order name/title

  2. Notes
    - Existing records will have empty name by default
    - This allows users to give meaningful names to work orders
*/

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'work_orders' AND column_name = 'name'
  ) THEN
    ALTER TABLE work_orders ADD COLUMN name text NOT NULL DEFAULT '';
  END IF;
END $$;
