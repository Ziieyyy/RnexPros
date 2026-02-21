-- Migration: Add schedule_items table for storing individual schedule tasks
-- This table stores the actual tasks/items that appear on the schedule calendar

CREATE TABLE IF NOT EXISTS schedule_items (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  job_id UUID NOT NULL REFERENCES jobs(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  description TEXT,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  status VARCHAR(50) DEFAULT 'pending' CHECK (status IN ('pending', 'in-progress', 'completed')),
  created_by UUID REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add index for efficient querying by job_id and date range
CREATE INDEX IF NOT EXISTS idx_schedule_items_job_id ON schedule_items(job_id);
CREATE INDEX IF NOT EXISTS idx_schedule_items_dates ON schedule_items(start_date, end_date);

-- RLS Policies for schedule_items
ALTER TABLE schedule_items ENABLE ROW LEVEL SECURITY;

-- Policy: All authenticated users can view schedule items
CREATE POLICY "schedule_items_select_policy" ON schedule_items
  FOR SELECT
  USING (auth.uid() IS NOT NULL);

-- Policy: Only Main-Contractors can insert schedule items
CREATE POLICY "schedule_items_insert_policy" ON schedule_items
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role = 'Main-Contractor'
    )
  );

-- Policy: Only Main-Contractors can update schedule items
CREATE POLICY "schedule_items_update_policy" ON schedule_items
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role = 'Main-Contractor'
    )
  );

-- Policy: Only Main-Contractors can delete schedule items
CREATE POLICY "schedule_items_delete_policy" ON schedule_items
  FOR DELETE
  USING (
    EXISTS (
      SELECT 1 FROM users
      WHERE users.id = auth.uid()
      AND users.role = 'Main-Contractor'
    )
  );

-- Add trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_schedule_items_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER schedule_items_updated_at_trigger
  BEFORE UPDATE ON schedule_items
  FOR EACH ROW
  EXECUTE FUNCTION update_schedule_items_updated_at();
