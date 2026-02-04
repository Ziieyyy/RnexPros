-- Add new columns to jobs table to support the Create Job form
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS reference_no TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS project_type TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS contract_price NUMERIC DEFAULT 0;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS project_manager TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS client_name TEXT; -- Existing 'client' column might be used, but this is specific
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS client_ic TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS client_phone TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS client_email TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS address_street TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS address_city TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS address_postcode TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS address_state TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS property_type TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS square_meters NUMERIC DEFAULT 0;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS specification TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS project_file_url TEXT;
ALTER TABLE jobs ADD COLUMN IF NOT EXISTS access_control JSONB DEFAULT '[]'::jsonb;

-- Ensure client column matches client_name if preferred, or keep separate
-- For now we add specific columns to be safe.
