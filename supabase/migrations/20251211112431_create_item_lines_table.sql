/*
  # Create item_lines table for detailed line items

  1. New Tables
    - `item_lines`
      - `id` (uuid, primary key) - Unique identifier for each line item
      - `item_id` (uuid, foreign key) - Reference to parent item
      - `description` (text) - Description of the line item
      - `quantity` (numeric) - Quantity of the line item
      - `unit_price` (numeric) - Unit price of the line item
      - `type` (text) - Type: 'expense' or 'revenue'
      - `vat_included` (boolean) - Whether VAT is included
      - `vat_percentage` (numeric) - VAT percentage (e.g., 10 for 10%)
      - `created_at` (timestamptz) - Timestamp when created
      - `created_by` (uuid, foreign key) - User who created this line

  2. Security
    - Enable RLS on `item_lines` table
    - Add policy for authenticated users to view line items
    - Add policy for authenticated users to insert their own line items
    - Add policy for authenticated users to update their own line items
    - Add policy for authenticated users to delete their own line items

  3. Indexes
    - Add index on item_id for faster queries
    - Add index on created_by for user-based queries
*/

CREATE TABLE IF NOT EXISTS item_lines (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  item_id uuid NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  description text NOT NULL,
  quantity numeric NOT NULL DEFAULT 1,
  unit_price numeric NOT NULL DEFAULT 0,
  type text NOT NULL CHECK (type IN ('expense', 'revenue')),
  vat_included boolean NOT NULL DEFAULT false,
  vat_percentage numeric NOT NULL DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  created_by uuid REFERENCES auth.users(id)
);

-- Indexes
CREATE INDEX IF NOT EXISTS item_lines_item_id_idx ON item_lines(item_id);
CREATE INDEX IF NOT EXISTS item_lines_created_by_idx ON item_lines(created_by);

-- Enable RLS
ALTER TABLE item_lines ENABLE ROW LEVEL SECURITY;

-- Policies for SELECT
CREATE POLICY "Authenticated users can view item lines"
  ON item_lines FOR SELECT
  TO authenticated
  USING (true);

-- Policies for INSERT
CREATE POLICY "Authenticated users can create item lines"
  ON item_lines FOR INSERT
  TO authenticated
  WITH CHECK (auth.uid() = created_by);

-- Policies for UPDATE
CREATE POLICY "Users can update their own item lines"
  ON item_lines FOR UPDATE
  TO authenticated
  USING (auth.uid() = created_by)
  WITH CHECK (auth.uid() = created_by);

-- Policies for DELETE
CREATE POLICY "Users can delete their own item lines"
  ON item_lines FOR DELETE
  TO authenticated
  USING (auth.uid() = created_by);