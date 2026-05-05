/*
  # Add "Other" Contribution Type

  ## Summary
  This migration adds "other" as a valid contribution type to accommodate miscellaneous contributions that don't fit into the predefined categories.

  ## Changes
  1. Updates the contribution type constraint to include "other"

  ## Existing Contribution Types
  - tithe (Tithes)
  - offering
  - donation
  - passover_cloth (Passover Cloths)
  - passover_show (Passover Show)
  - atonement_cloth (Atonement Cloths)
  - atonement_show (Atonement Show)
  - purim (Purim)
  - yearly_goal (Yearly Goal)
  - funeral (Funeral)
  - wedding (Wedding)
  - building (Building Fund)
  - other (Other) - NEW

  ## Security Impact
  No security changes. RLS policies remain unchanged.
*/

-- Drop existing constraint
ALTER TABLE contributions DROP CONSTRAINT IF EXISTS contributions_type_check;

-- Add updated constraint with "other" type
ALTER TABLE contributions 
  ADD CONSTRAINT contributions_type_check 
  CHECK (type IN (
    'tithe', 
    'offering', 
    'donation', 
    'passover_cloth', 
    'passover_show', 
    'atonement_cloth', 
    'atonement_show', 
    'purim', 
    'yearly_goal', 
    'funeral', 
    'wedding', 
    'building',
    'other'
  ));