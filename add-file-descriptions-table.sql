-- Migration: Add file_descriptions table and update log_attachments
-- Task: 22.5
-- Requirements: 16.4

-- Create file_descriptions table
CREATE TABLE IF NOT EXISTS file_descriptions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  description TEXT,
  category VARCHAR(100),  -- e.g., 'photo', 'document', 'drawing'
  created_by UUID REFERENCES users(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add file_description_id and file_name columns to log_attachments
ALTER TABLE log_attachments 
  ADD COLUMN IF NOT EXISTS file_description_id UUID REFERENCES file_descriptions(id),
  ADD COLUMN IF NOT EXISTS file_name VARCHAR(255);

-- Enable Row Level Security on file_descriptions
ALTER TABLE file_descriptions ENABLE ROW LEVEL SECURITY;

-- RLS Policy: Users can view descriptions for files they can access
-- This inherits access from the parent log through log_attachments
CREATE POLICY "Users can view file descriptions for accessible logs"
  ON file_descriptions
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM log_attachments la
      JOIN daily_logs dl ON la.log_id = dl.id
      WHERE la.file_description_id = file_descriptions.id
      AND (
        -- Main-Contractor can see all logs in their group
        (auth.jwt() ->> 'role' = 'Main-Contractor' AND dl.job_id IN (
          SELECT id FROM jobs WHERE group_id = (
            SELECT group_id FROM users WHERE id = auth.uid()
          )
        ))
        -- Project Coordinator can see all SubCon_Logs and Client_Logs in their group
        OR (auth.jwt() ->> 'role' = 'Project Coordinator' AND dl.log_type IN ('subcon_log', 'client_log') AND dl.job_id IN (
          SELECT id FROM jobs WHERE group_id = (
            SELECT group_id FROM users WHERE id = auth.uid()
          )
        ))
        -- Sub-Contractor can see own SubCon_Logs
        OR (auth.jwt() ->> 'role' = 'Sub-Contractor' AND dl.log_type = 'subcon_log' AND dl.user_id = auth.uid())
        -- Client can see Client_Logs in their group
        OR (auth.jwt() ->> 'role' = 'Client' AND dl.log_type = 'client_log' AND dl.job_id IN (
          SELECT id FROM jobs WHERE group_id = (
            SELECT group_id FROM users WHERE id = auth.uid()
          )
        ))
      )
    )
  );

-- RLS Policy: Users can create descriptions for their uploads
CREATE POLICY "Users can create file descriptions"
  ON file_descriptions
  FOR INSERT
  WITH CHECK (created_by = auth.uid());

-- RLS Policy: Users can update their own descriptions
CREATE POLICY "Users can update own file descriptions"
  ON file_descriptions
  FOR UPDATE
  USING (created_by = auth.uid())
  WITH CHECK (created_by = auth.uid());

-- Create indexes for better query performance
CREATE INDEX IF NOT EXISTS idx_file_descriptions_created_by ON file_descriptions(created_by);
CREATE INDEX IF NOT EXISTS idx_log_attachments_file_description_id ON log_attachments(file_description_id);
CREATE INDEX IF NOT EXISTS idx_log_attachments_log_id ON log_attachments(log_id);

-- Add comment for documentation
COMMENT ON TABLE file_descriptions IS 'Stores metadata describing uploaded files purpose and content';
COMMENT ON COLUMN file_descriptions.category IS 'File category: photo, document, drawing, etc.';
COMMENT ON COLUMN log_attachments.file_description_id IS 'References file_descriptions table for file metadata';
COMMENT ON COLUMN log_attachments.file_name IS 'Original filename for display purposes';
