/*
  # Update items and invoices schema

  1. Changes to `items` table
    - Drop `expense_type_id` column - no longer need expense type classification
    - Add `has_invoice` column (boolean) - indicates whether this item has an invoice
    
  2. Changes to `invoices` table
    - Add `invoice_type` column - distinguishes between 'input' (hóa đơn đầu vào) and 'output' (hóa đơn đầu ra)
    - Update to allow multiple invoices per item (one input, one output)
    
  3. Notes
    - Items can now have both input and output invoices
    - The has_invoice flag indicates whether invoices are required/exist for this item
*/

-- Drop expense_type_id from items table
ALTER TABLE items DROP COLUMN IF EXISTS expense_type_id;

-- Add has_invoice column to items table
ALTER TABLE items ADD COLUMN IF NOT EXISTS has_invoice boolean NOT NULL DEFAULT false;

-- Add invoice_type to invoices table
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS invoice_type text CHECK (invoice_type IN ('input', 'output'));