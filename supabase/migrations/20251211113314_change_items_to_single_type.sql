/*
  # Change items table to use single type instead of dual amounts

  1. Changes to `items` table
    - Drop `profit` column first (depends on expense_amount and revenue_amount)
    - Drop `expense_amount` column
    - Drop `revenue_amount` column
    - Add `type` column (expense or revenue) - determines the nature of this item
    - Add `amount` column - single amount field replacing expense_amount and revenue_amount
    
  2. Notes
    - Each item now has ONE type: either expense or revenue
    - The amount field stores the single amount for this item
    - Detailed breakdown is handled by item_lines table which can have mixed types
    - Profit calculations should be done at the item_lines level or aggregated from lines
*/

-- Drop profit column first (it depends on expense_amount and revenue_amount)
ALTER TABLE items DROP COLUMN IF EXISTS profit;

-- Drop old amount columns
ALTER TABLE items DROP COLUMN IF EXISTS expense_amount;
ALTER TABLE items DROP COLUMN IF EXISTS revenue_amount;

-- Add new columns
ALTER TABLE items ADD COLUMN IF NOT EXISTS type text DEFAULT 'expense' CHECK (type IN ('expense', 'revenue'));
ALTER TABLE items ADD COLUMN IF NOT EXISTS amount numeric DEFAULT 0;