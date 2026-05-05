/*
  # Add PayPal Payment Method

  1. Changes
    - Add 'PayPal' as a payment method option to the contributions table
    - This allows members to record PayPal donations
  
  2. Notes
    - Uses DO block to safely alter the check constraint
    - Does not affect existing data
*/

DO $$
BEGIN
  -- Drop existing check constraint
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'contributions_payment_method_check'
    AND table_name = 'contributions'
  ) THEN
    ALTER TABLE contributions DROP CONSTRAINT contributions_payment_method_check;
  END IF;

  -- Add new check constraint with PayPal included
  ALTER TABLE contributions ADD CONSTRAINT contributions_payment_method_check
    CHECK (payment_method = ANY (ARRAY['Cash'::text, 'Bank Transfer'::text, 'Card'::text, 'PayPal'::text, 'Other'::text]));
END $$;
