/*
  # Add Foreign Key Indexes

  1. Purpose
    - Add indexes for all foreign key columns to improve query performance
    - Foreign keys without indexes can cause slow JOIN operations and cascade operations
  
  2. Performance Impact
    - Significantly improves JOIN query performance
    - Speeds up foreign key constraint checks
    - Improves performance of CASCADE operations
  
  3. Tables Affected
    - attendance: branch_id, recorded_by
    - branch_leaders: branch_id, member_id
    - communications: branch_id, sent_by
    - contributions: branch_id, recorded_by, verified_by
    - event_registrations: member_id
    - events: branch_id, created_by
    - members: branch_id, approved_by
    - pledges: member_id
    - sermons: branch_id, uploaded_by
    - tasks: user_id
*/

-- Attendance table foreign key indexes
CREATE INDEX IF NOT EXISTS idx_attendance_branch_id ON attendance(branch_id);
CREATE INDEX IF NOT EXISTS idx_attendance_recorded_by ON attendance(recorded_by);

-- Branch leaders table foreign key indexes
CREATE INDEX IF NOT EXISTS idx_branch_leaders_branch_id ON branch_leaders(branch_id);
CREATE INDEX IF NOT EXISTS idx_branch_leaders_member_id ON branch_leaders(member_id);

-- Communications table foreign key indexes
CREATE INDEX IF NOT EXISTS idx_communications_branch_id ON communications(branch_id);
CREATE INDEX IF NOT EXISTS idx_communications_sent_by ON communications(sent_by);

-- Contributions table foreign key indexes
CREATE INDEX IF NOT EXISTS idx_contributions_branch_id ON contributions(branch_id);
CREATE INDEX IF NOT EXISTS idx_contributions_recorded_by ON contributions(recorded_by);
CREATE INDEX IF NOT EXISTS idx_contributions_verified_by ON contributions(verified_by);

-- Event registrations table foreign key indexes
CREATE INDEX IF NOT EXISTS idx_event_registrations_member_id ON event_registrations(member_id);

-- Events table foreign key indexes
CREATE INDEX IF NOT EXISTS idx_events_branch_id ON events(branch_id);
CREATE INDEX IF NOT EXISTS idx_events_created_by ON events(created_by);

-- Members table foreign key indexes
CREATE INDEX IF NOT EXISTS idx_members_branch_id ON members(branch_id);
CREATE INDEX IF NOT EXISTS idx_members_approved_by ON members(approved_by);

-- Pledges table foreign key indexes
CREATE INDEX IF NOT EXISTS idx_pledges_member_id ON pledges(member_id);

-- Sermons table foreign key indexes
CREATE INDEX IF NOT EXISTS idx_sermons_branch_id ON sermons(branch_id);
CREATE INDEX IF NOT EXISTS idx_sermons_uploaded_by ON sermons(uploaded_by);

-- Tasks table foreign key indexes
CREATE INDEX IF NOT EXISTS idx_tasks_user_id ON tasks(user_id);
