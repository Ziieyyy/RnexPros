# Client Updates in Schedule Calendar - Implementation Guide

## Overview

This document explains how Client Updates are integrated into the RNEXPRO Schedule calendar system, following the job-centric architecture with proper access control.

## What is a Client Update?

A **Client Update** is a dated, client-facing project status report that includes:
- Update date
- Progress status (On Track, Ahead, Delayed, At Risk)
- Executive summary
- Optional photos

## Architecture Design

### Database Structure

```sql
-- Client Updates table
client_updates (
  id UUID PRIMARY KEY,
  job_id UUID REFERENCES jobs(id),
  created_by UUID REFERENCES users(id),
  update_date DATE,
  progress_status VARCHAR(50), -- 'on_track', 'delayed', 'ahead', 'at_risk'
  executive_summary TEXT,
  created_at TIMESTAMP,
  updated_at TIMESTAMP
)

-- Photos table
client_update_photos (
  id UUID PRIMARY KEY,
  update_id UUID REFERENCES client_updates(id),
  file_url TEXT,
  caption TEXT,
  created_at TIMESTAMP
)
```

### Calendar Event Model

Client Updates are treated as **1-day calendar events**:

```typescript
type CalendarEvent = {
  id: string
  job_id: string
  start_date: Date  // Same as update_date
  end_date: Date    // Same as update_date
  event_type: 'client_update' | 'task' | 'milestone' | 'extension'
  title: string
  description: string
  status: string
}
```

## Access Control

### Who Can See Client Updates?

| Role | Can View | Can Create | Can Edit Own | Can Delete Own |
|------|----------|------------|--------------|----------------|
| Main-Contractor | ✅ All | ✅ Yes | ✅ Yes | ✅ Yes |
| Project Coordinator | ✅ Assigned Jobs | ✅ Yes | ✅ Yes | ✅ Yes |
| Client | ✅ Assigned Jobs | ❌ No | ❌ No | ❌ No |
| Sub-Contractor | ✅ Assigned Jobs | ❌ No | ❌ No | ❌ No |

### RLS Policies

**View Policy**:
```sql
CREATE POLICY "Users can view client updates for assigned jobs" ON client_updates
FOR SELECT TO authenticated
USING (
  (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
  OR
  EXISTS (
    SELECT 1 FROM job_members 
    WHERE job_members.job_id = client_updates.job_id 
    AND job_members.user_id = auth.uid()
  )
);
```

**Create Policy**:
```sql
CREATE POLICY "Authorized roles can create client updates" ON client_updates
FOR INSERT TO authenticated
WITH CHECK (
  (SELECT role FROM users WHERE id = auth.uid()) IN ('Main-Contractor', 'Project Coordinator')
  AND
  (
    (SELECT role FROM users WHERE id = auth.uid()) = 'Main-Contractor'
    OR
    EXISTS (
      SELECT 1 FROM job_members 
      WHERE job_members.job_id = client_updates.job_id 
      AND job_members.user_id = auth.uid()
    )
  )
);
```

## Schedule Integration

### How Client Updates Appear

1. **Calendar Display**:
   - Appears on the update_date
   - Blue color badge (distinct from tasks)
   - Icon: 📘 FileText
   - Title: "Client Update - [Status]"

2. **Visual Hierarchy**:
   ```
   Purple: Long-term tasks
   Teal: Short tasks
   Blue: Client Updates ← NEW
   Yellow: Other tasks
   ```

3. **Interaction**:
   - Click to view full details
   - Hover shows summary preview
   - Modal opens with complete information

### Calendar Event Fetching

```typescript
// Fetch all calendar events for a month
const events = await clientUpdateUtils.fetchClientUpdatesForMonth(
  jobId,
  year,
  month
);

// Transform to calendar format
const calendarEvents = events.map(update => ({
  id: update.id,
  name: `Client Update - ${update.progress_status}`,
  startDate: new Date(update.update_date),
  endDate: new Date(update.update_date),
  category: 'client_update',
  data: update // Store full data for modal
}));
```

## Frontend Implementation

### 1. Schedule Page Updates

**File**: `src/pages/SchedulePage.tsx`

**Key Changes**:
- Added `clientUpdates` state
- Fetch updates when month changes
- Merge updates with existing tasks
- Handle click to open modal
- Show "Create Client Update" button for authorized roles

```typescript
// Fetch client updates for current month
useEffect(() => {
  if (job_id) {
    fetchClientUpdates();
  }
}, [job_id, currentDate]);

// Combine tasks and client updates
const allDayEvents = [...daysTasks, ...clientUpdateTasks];
```

### 2. Client Update Modal

**File**: `src/components/client-updates/ClientUpdateModal.tsx`

**Features**:
- Create new client update
- View existing update (read-only for non-creators)
- Edit own update
- Delete own update
- Display photos
- Show creator information

**Usage**:
```tsx
<ClientUpdateModal
  isOpen={isModalOpen}
  onClose={handleModalClose}
  jobId={job_id}
  update={selectedUpdate}
  onSuccess={handleModalSuccess}
/>
```

### 3. Utility Functions

**File**: `src/lib/supabase-client-updates.ts`

**Key Functions**:
```typescript
// Fetch updates for a job
fetchClientUpdatesByJob(jobId: string): Promise<ClientUpdate[]>

// Fetch updates for a specific month
fetchClientUpdatesForMonth(jobId: string, year: number, month: number): Promise<ClientUpdate[]>

// Create new update
createClientUpdate(data: {...}): Promise<ClientUpdate>

// Update existing
updateClientUpdate(updateId: string, data: {...}): Promise<ClientUpdate>

// Delete update
deleteClientUpdate(updateId: string): Promise<void>

// Helper functions
getProgressStatusColor(status: string): string
getProgressStatusLabel(status: string): string
```

## User Workflows

### Creating a Client Update

1. **Main-Contractor or Project Coordinator**:
   - Navigate to Schedule page for a job
   - Click "Client Update" button
   - Fill in form:
     - Update Date
     - Progress Status
     - Executive Summary
   - Click "Create Update"

2. **Result**:
   - Update appears on calendar on the specified date
   - Blue badge with status
   - Visible to all assigned users

### Viewing a Client Update

1. **Any Assigned User**:
   - Navigate to Schedule page
   - See blue badges on calendar
   - Click on badge
   - Modal opens with full details

2. **Information Shown**:
   - Update date
   - Progress status (color-coded badge)
   - Executive summary
   - Photos (if any)
   - Creator name and role
   - Creation timestamp

### Editing a Client Update

1. **Creator Only**:
   - Click on own client update
   - Modal opens in edit mode
   - Modify fields
   - Click "Update"

2. **Non-Creators**:
   - Modal opens in view-only mode
   - No edit/delete buttons shown

## Progress Status Colors

```typescript
const statusColors = {
  on_track: 'bg-green-600',    // Green - Good
  ahead: 'bg-blue-600',         // Blue - Excellent
  delayed: 'bg-orange-600',     // Orange - Warning
  at_risk: 'bg-red-600',        // Red - Critical
};
```

## Database View for Unified Events

For future extensibility, a view combines all calendar event types:

```sql
CREATE VIEW job_calendar_events AS
SELECT 
  cu.id,
  cu.job_id,
  cu.update_date as start_date,
  cu.update_date as end_date,
  'client_update' as event_type,
  CONCAT('Client Update - ', cu.progress_status) as title,
  cu.executive_summary as description,
  cu.progress_status as status,
  cu.created_by,
  cu.created_at
FROM client_updates cu

UNION ALL

-- Future: Add milestones, extensions, etc.
SELECT ...
FROM other_event_types;
```

## Migration Steps

### 1. Apply SQL Migration

```bash
psql -U your_user -d your_database -f add-client-updates-table.sql
```

This creates:
- `client_updates` table
- `client_update_photos` table
- RLS policies
- Indexes
- `job_calendar_events` view

### 2. Install Frontend Dependencies

No new dependencies required. Uses existing:
- React
- Supabase client
- shadcn/ui components

### 3. Test Access Control

**Test Cases**:

1. **Main-Contractor**:
   - ✅ Can create client updates
   - ✅ Can view all updates
   - ✅ Can edit own updates
   - ✅ Can delete own updates

2. **Project Coordinator** (assigned to Job A):
   - ✅ Can create updates for Job A
   - ✅ Can view updates for Job A
   - ✅ Can edit own updates
   - ❌ Cannot see updates for Job B

3. **Client** (assigned to Job A):
   - ✅ Can view updates for Job A
   - ❌ Cannot create updates
   - ❌ Cannot edit updates
   - ❌ Cannot see updates for Job B

4. **Sub-Contractor** (assigned to Job A):
   - ✅ Can view updates for Job A
   - ❌ Cannot create updates
   - ❌ Cannot see updates for Job B

## Example Queries

### Fetch Updates for Current Month

```typescript
import { clientUpdateUtils } from '@/lib/supabase-client-updates';

const updates = await clientUpdateUtils.fetchClientUpdatesForMonth(
  jobId,
  2024,
  11 // December (0-indexed)
);
```

### Create New Update

```typescript
const newUpdate = await clientUpdateUtils.createClientUpdate({
  job_id: 'job-uuid',
  created_by: user.id,
  update_date: '2024-12-15',
  progress_status: 'on_track',
  executive_summary: 'Project is progressing well. All milestones met this week.',
});
```

### Get Calendar Events

```typescript
// Get all events for a date range
const events = await clientUpdateUtils.fetchCalendarEvents(
  jobId,
  '2024-12-01',
  '2024-12-31'
);

// Events include client updates and can be extended with other types
```

## Future Enhancements

### 1. Additional Event Types

Extend the calendar to include:
- **Milestones**: Project milestones with completion status
- **Extensions**: Timeline extensions with approval workflow
- **Inspections**: Scheduled inspections with results
- **Deliverables**: Delivery dates with status

### 2. Filtering

Add filter dropdown:
```typescript
<Select value={eventFilter} onValueChange={setEventFilter}>
  <SelectItem value="all">All Events</SelectItem>
  <SelectItem value="client_updates">Client Updates</SelectItem>
  <SelectItem value="tasks">Tasks</SelectItem>
  <SelectItem value="milestones">Milestones</SelectItem>
</Select>
```

### 3. Export Functionality

Allow exporting client updates:
- PDF report generation
- Email to stakeholders
- Calendar export (iCal format)

### 4. Notifications

Notify stakeholders when:
- New client update is posted
- Status changes to "At Risk" or "Delayed"
- Monthly summary of updates

## Best Practices

### ✅ DO:

- Create client updates regularly (weekly or bi-weekly)
- Use clear, concise executive summaries
- Set accurate progress status
- Include relevant photos
- Update status promptly when issues arise

### ❌ DON'T:

- Create updates with future dates (confusing)
- Use vague status descriptions
- Include sensitive internal information
- Create duplicate updates for the same date
- Forget to update status when conditions change

## Troubleshooting

### Client Updates Not Appearing

1. **Check job assignment**:
   ```sql
   SELECT * FROM job_members WHERE user_id = 'your-user-id';
   ```

2. **Verify RLS policies**:
   ```sql
   SELECT * FROM client_updates WHERE job_id = 'your-job-id';
   ```

3. **Check date range**:
   - Ensure update_date is within the displayed month

### Cannot Create Update

1. **Check user role**:
   - Must be Main-Contractor or Project Coordinator

2. **Verify job assignment**:
   - Must be assigned to the job (except Main-Contractors)

3. **Check RLS policies**:
   - Ensure policies are applied correctly

## Summary

Client Updates are now fully integrated into the Schedule calendar:

✅ Database tables created with proper RLS
✅ Frontend components for create/view/edit
✅ Calendar display with distinct styling
✅ Job membership access control enforced
✅ Modal interface for detailed view
✅ Role-based permissions implemented
✅ Extensible architecture for future event types

The system maintains RNEXPRO's job-centric architecture while providing a clean, intuitive interface for client-facing project updates.
