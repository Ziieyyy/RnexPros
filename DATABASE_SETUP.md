# RNEXPRO Database Setup Guide

## Overview
This guide explains how to set up the Supabase database for the RNEXPRO Construction Management System.

## Prerequisites
- Supabase account (free tier available)
- The Supabase project URL and API key (provided)

## Database Schema

The database consists of 5 main tables:

### 1. users
- `id` (UUID) - Primary key
- `name` (VARCHAR) - User's full name
- `role` (VARCHAR) - User role (admin, coordinator, subcontractor, client)
- `created_at` (TIMESTAMP) - Record creation timestamp

### 2. schedules
- `id` (UUID) - Primary key
- `name` (VARCHAR) - Schedule name
- `status` (VARCHAR) - Schedule status
- `created_at` (TIMESTAMP) - Record creation timestamp

### 3. jobs
- `id` (UUID) - Primary key
- `schedule_id` (UUID) - Foreign key to schedules
- `title` (VARCHAR) - Job title
- `description` (TEXT) - Job description
- `client` (VARCHAR) - Client name
- `location` (VARCHAR) - Job location
- `start_date` (DATE) - Project start date
- `end_date` (DATE) - Project end date
- `status` (VARCHAR) - Job status
- `progress` (INTEGER) - Completion percentage
- `team_size` (INTEGER) - Number of team members
- `total_logs` (INTEGER) - Total daily logs count
- `last_log_date` (DATE) - Date of last log entry
- `created_at` (TIMESTAMP) - Record creation timestamp

### 4. daily_logs
- `id` (UUID) - Primary key
- `job_id` (UUID) - Foreign key to jobs
- `user_id` (UUID) - Foreign key to users
- `date` (DATE) - Log date
- `start_time` (TIME) - Work start time
- `end_time` (TIME) - Work end time
- `workers_on_site` (INTEGER) - Number of workers
- `weather_condition` (VARCHAR) - Weather conditions
- `temperature` (VARCHAR) - Temperature
- `humidity` (VARCHAR) - Humidity level
- `summary` (TEXT) - Daily summary
- `safety_incident` (BOOLEAN) - Safety incident flag
- `safety_details` (TEXT) - Safety incident details
- `work_items` (JSONB) - Work completed items
- `materials_used` (JSONB) - Materials used
- `equipment` (JSONB) - Equipment used
- `issues` (JSONB) - Issues encountered
- `safety_incidents` (JSONB) - Safety incidents
- `photos` (JSONB) - Photo URLs
- `status` (VARCHAR) - Log status (draft, pending, approved, rejected)
- `approved_by` (UUID) - Foreign key to users (approver)
- `approved_at` (TIMESTAMP) - Approval timestamp
- `created_at` (TIMESTAMP) - Record creation timestamp
- `updated_at` (TIMESTAMP) - Record update timestamp

### 5. log_attachments
- `id` (UUID) - Primary key
- `log_id` (UUID) - Foreign key to daily_logs
- `file_url` (TEXT) - File URL
- `created_at` (TIMESTAMP) - Record creation timestamp

## Setup Instructions

### 1. Create Supabase Project
1. Go to [Supabase Dashboard](https://app.supabase.com/)
2. Create a new project
3. Note your project URL and API key

### 2. Execute Database Schema
1. In your Supabase project, go to the SQL editor
2. Copy and paste the contents of `database-schema.sql`
3. Run the SQL script

### 3. Configure Environment Variables
The application is already configured with your Supabase credentials:
- `VITE_SUPABASE_URL`: Your Supabase project URL
- `VITE_SUPABASE_ANON_KEY`: Your Supabase anonymous key

### 4. Enable Authentication (Optional)
For production use, you may want to enable Supabase Auth:
1. Go to Authentication → Settings
2. Configure your preferred authentication providers
3. Update the RLS policies as needed

## Row Level Security (RLS) Policies

The following RLS policies are implemented:

- **Users**: Can view all users
- **Schedules**: Can view all schedules
- **Jobs**: Can view all jobs
- **Daily Logs**: 
  - Can create their own logs
  - Can view all logs
  - Can update their own logs
- **Log Attachments**: Can manage attachments for their own logs

## Testing the Integration

1. Start the application: `bun run dev`
2. Navigate to the dashboard to see real data
3. Go to the jobs page to view job listings
4. View daily logs for any job
5. Try creating a new daily log

## Sample Data

To populate the database with sample data, you can use the Supabase dashboard or create a separate seed script.

## Troubleshooting

### Common Issues:
1. **Connection errors**: Verify your Supabase URL and API key
2. **Permission errors**: Check that RLS policies are enabled
3. **Empty data**: Ensure you've created some sample records in the database

### Debugging:
- Check browser console for JavaScript errors
- Check Supabase dashboard for database errors
- Verify network requests in browser dev tools

## Next Steps

Once the basic integration is working:
1. Add user authentication
2. Implement file upload functionality
3. Add more sophisticated filtering and search
4. Implement real-time updates using Supabase Realtime
5. Add reporting and analytics features