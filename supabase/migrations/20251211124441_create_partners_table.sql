/*
  # Create Partners Management System

  1. New Tables
    - `partners`
      - `id` (uuid, primary key) - Unique identifier
      - `name` (text) - Partner name
      - `partner_code` (text, unique) - Partner code for easy reference
      - `email` (text) - Contact email
      - `phone` (text) - Contact phone number
      - `address` (text) - Partner address
      - `tax_id` (text) - Tax identification number
      - `bank_account` (text) - Bank account info
      - `notes` (text) - Additional notes
      - `created_at` (timestamptz) - Record creation time
      - `updated_at` (timestamptz) - Record last update time
  
  2. Updates to Existing Tables
    - `items`
      - Add `partner_id` (uuid, foreign key) - Reference to partner for expense items
  
  3. Security
    - Enable RLS on `partners` table
    - Add policies for authenticated users to manage partners
    - Ensure partner information is accessible when querying items

  4. Important Notes
    - Partner is optional for items (can be NULL)
    - Only expense items should have a partner assigned
    - Partner code should be unique for easy lookup
*/

-- Create partners table
CREATE TABLE IF NOT EXISTS partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  partner_code text UNIQUE NOT NULL,
  email text,
  phone text,
  address text,
  tax_id text,
  bank_account text,
  notes text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

-- Add partner_id to items table
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'partner_id'
  ) THEN
    ALTER TABLE items ADD COLUMN partner_id uuid REFERENCES partners(id) ON DELETE SET NULL;
  END IF;
END $$;

-- Enable RLS on partners
ALTER TABLE partners ENABLE ROW LEVEL SECURITY;

-- Policies for partners table
CREATE POLICY "Authenticated users can view partners"
  ON partners FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can create partners"
  ON partners FOR INSERT
  TO authenticated
  WITH CHECK (true);

CREATE POLICY "Authenticated users can update partners"
  ON partners FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Authenticated users can delete partners"
  ON partners FOR DELETE
  TO authenticated
  USING (true);

-- Create index for faster lookups
CREATE INDEX IF NOT EXISTS idx_partners_partner_code ON partners(partner_code);
CREATE INDEX IF NOT EXISTS idx_items_partner_id ON items(partner_id);
