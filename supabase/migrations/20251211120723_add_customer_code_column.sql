/*
  # Add customer code to customers table

  1. Changes
    - Add `customer_code` column to `customers` table
      - Maximum 6 characters
      - Unique constraint to prevent duplicate codes
      - Required field (NOT NULL)
    - Update existing customers to have a default code based on first 6 chars of name
  
  2. Notes
    - Customer code is used to generate shipment codes
    - Format: CUSTOMER_CODE-YYYYMMDD for shipment codes
*/

-- Add customer_code column
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'customers' AND column_name = 'customer_code'
  ) THEN
    -- First add the column as nullable
    ALTER TABLE customers ADD COLUMN customer_code text;
    
    -- Update existing customers with a default code (first 6 uppercase letters of name, or pad with X)
    UPDATE customers 
    SET customer_code = UPPER(LEFT(REGEXP_REPLACE(name, '[^A-Za-z]', '', 'g'), 6))
    WHERE customer_code IS NULL;
    
    -- If code is less than 6 chars, pad with 'X'
    UPDATE customers
    SET customer_code = RPAD(customer_code, 6, 'X')
    WHERE LENGTH(customer_code) < 6;
    
    -- Now make it NOT NULL and add constraints
    ALTER TABLE customers 
      ALTER COLUMN customer_code SET NOT NULL,
      ADD CONSTRAINT customer_code_length CHECK (LENGTH(customer_code) <= 6 AND LENGTH(customer_code) > 0),
      ADD CONSTRAINT customer_code_unique UNIQUE (customer_code);
  END IF;
END $$;