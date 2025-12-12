/*
  # Add Debt Tracking to Items

  1. Changes
    - Add `debt_status` column to items table (pending/partial/paid)
    - Add `debt_paid_amount` column to track partial payments
    - Add `entrusted_payment` column for uy nhiệm chi
    - Add `debt_updated_at` column to track last debt update
    - Add `debt_notes` column for debt payment notes

  2. Purpose
    - Track receivables (công nợ phải thu) for revenue items
    - Track payables (công nợ phải trả) for expense items
    - Support partial payment tracking
    - Record entrusted payment information
*/

DO $$
BEGIN
  -- Add debt_status column if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'debt_status'
  ) THEN
    ALTER TABLE items ADD COLUMN debt_status text DEFAULT 'pending' CHECK (debt_status IN ('pending', 'partial', 'paid'));
  END IF;

  -- Add debt_paid_amount column if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'debt_paid_amount'
  ) THEN
    ALTER TABLE items ADD COLUMN debt_paid_amount decimal(15,2) DEFAULT 0;
  END IF;

  -- Add entrusted_payment column if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'entrusted_payment'
  ) THEN
    ALTER TABLE items ADD COLUMN entrusted_payment decimal(15,2) DEFAULT 0;
  END IF;

  -- Add debt_updated_at column if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'debt_updated_at'
  ) THEN
    ALTER TABLE items ADD COLUMN debt_updated_at timestamptz;
  END IF;

  -- Add debt_notes column if not exists
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'items' AND column_name = 'debt_notes'
  ) THEN
    ALTER TABLE items ADD COLUMN debt_notes text;
  END IF;
END $$;
