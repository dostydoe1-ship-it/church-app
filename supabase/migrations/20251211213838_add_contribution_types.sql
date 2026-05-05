/*
  # Add new contribution types

  1. Changes
    - Update contributions table CHECK constraint to include new types:
      - funeral
      - building (Building Fund)
      - passover
      - yearly_goal (Yearly Goal)
      - wedding (Member Wedding)
*/

-- Drop the existing constraint and add new one with additional types
ALTER TABLE contributions DROP CONSTRAINT IF EXISTS contributions_type_check;

ALTER TABLE contributions 
  ADD CONSTRAINT contributions_type_check 
  CHECK (type IN ('tithe', 'offering', 'donation', 'funeral', 'building', 'passover', 'yearly_goal', 'wedding'));