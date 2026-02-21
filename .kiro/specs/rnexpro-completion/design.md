# Design Document: RNEXPRO System Completion

## Overview

This design document specifies the technical approach to complete, stabilize, and align the RNEXPRO construction management system with its Data Flow Diagram (DFD). The system is a single-company, job-centric application built with React, TypeScript, React Router, and Supabase (PostgreSQL + Auth + RLS).

### Current State

The system has:
- Scaffolded pages and UI components
- Supabase connection established
- Partial authentication implementation
- Database schema defined with RLS policies
- Some pages with real data fetching (Dashboard, DailyLogsPage)
- Some pages with placeholder or incomplete logic (VariationOrderPage, SchedulePage, GanttChartPage)

### Target State

A production-ready system where:
- Authentication flow is stable and error-free
- All pages load real data from Supabase
- Job-centric architecture is enforced throughout
- Role-based permissions are implemented at both UI and database levels
- All routes are properly defined and validated
- Error handling is comprehensive
- UX is polished with proper loading states and empty states

## Architecture

### System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                         Browser                              │
│  ┌───────────────────────────────────────────────────────┐  │
│  │              React Application                        │  │
│  │  ┌─────────────────────────────────────────────────┐  │  │
│  │  │  AuthContext (Session + Profile Management)     │  │  │
│  │  └─────────────────────────────────────────────────┘  │  │
│  │  ┌─────────────────────────────────────────────────┐  │  │
│  │  │  React Router (Route Protection + Validation)   │  │  │
│  │  └─────────────────────────────────────────────────┘  │  │
│  │  ┌─────────────────────────────────────────────────┐  │  │
│  │  │  Pages (Dashboard, Jobs, Logs, VO, etc.)        │  │  │
│  │  └─────────────────────────────────────────────────┘  │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
                            │
                            │ HTTPS (Supabase Client)
                            ▼
┌─────────────────────────────────────────────────────────────┐
│                    Supabase Backend                          │
│  ┌───────────────────────────────────────────────────────┐  │
│  │  Auth Service (Session Management)                    │  │
│  └───────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────┐  │
│  │  PostgreSQL Database                                  │  │
│  │  - users, jobs, daily_logs, variation_orders         │  │
│  │  - schedules, gantt_charts, log_comments             │  │
│  │  - log_attachments                                    │  │
│  └───────────────────────────────────────────────────────┘  │
│  ┌───────────────────────────────────────────────────────┐  │
│  │  Row Level Security (RLS) Policies                    │  │
│  │  - Role-based access control                          │  │
│  │  - Job-scoped data isolation                          │  │
│  └───────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

### Data Flow Diagram Compliance

The system MUST follow the official DFD which defines:

1. **Process 1: Sub-Contractor Daily Log Creation**
   - Sub-Contractors create SubCon_Logs
   - Visible to: Sub-Contractor (own), Project Coordinator, Main-Contractor

2. **Process 2: Client Daily Log Creation**
   - Project Coordinators create Client_Logs
   - Visible to: Client, Project Coordinator, Main-Contractor

3. **Process 3: Variation Order Workflow**
   - Main-Contractor creates Variation Orders
   - Client accepts/declines
   - Others view read-only

4. **Process 4: Job Management**
   - Main-Contractor creates and manages jobs
   - All roles can view assigned jobs

5. **Process 5: Schedule Management**
   - Main-Contractor creates schedules
   - All roles view read-only

6. **Process 6: Gantt Chart Management**
   - Main-Contractor creates Gantt charts
   - All roles view read-only

### Job-Centric Architecture

Every feature requiring data MUST operate within a job context:

```
User → Select Job → Job Context Established → Feature Access Granted
```

**Job Context Flow:**
1. User navigates to a feature (e.g., /daily-logs)
2. System checks for job_id parameter
3. If missing: Redirect to job selection interface
4. If present: Validate job_id exists and user has access
5. If valid: Load job-scoped data
6. If invalid: Show error and redirect to selection

**Job Context Preservation:**
- URL parameter: `?job={job_id}`
- Switching jobs refreshes all job-scoped data
- No caching across job contexts
- Sidebar preserves active job context where applicable

## Components and Interfaces

### Authentication System

#### AuthContext Enhancement

**Current Issues:**
- Duplicate auth listeners causing AbortError
- Profile fetch blocking UI on token refresh
- No retry mechanism for failed profile fetch

**Solution:**

```typescript
// Enhanced AuthContext with optimization
interface AuthContextType {
  session: Session | null;
  user: UserProfile | null;
  authReady: boolean;  // True only when session AND profile loaded
  logout: () => Promise<void>;
  retryProfileFetch: () => Promise<void>;  // NEW: Manual retry
}

// Optimization: Track last processed user ID
const lastUserId = useRef<string | null>(null);

// On auth state change:
if (event === 'TOKEN_REFRESHED' && currentUserId === lastUserId.current) {
  // Skip profile refetch, use existing profile
  return;
}

// Only fetch profile for new users or SIGNED_IN events
```

**Table Mapping:**
- Reads: `users` table (profile data)
- Writes: `users` table (profile creation on first login)
- RLS: User can insert/update own profile only

#### Login Flow Fix

**Current Issue:**
- Login does not redirect to /dashboard

**Solution:**

```typescript
// In LoginPage.tsx
const handleLogin = async (email: string, password: string) => {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  
  if (error) {
    setError(error.message);
    return;
  }
  
  // Explicit redirect after successful login
  navigate('/dashboard', { replace: true });
};
```

**Route Protection:**
- All app routes wrapped in `<ProtectedRoute>`
- Unauthenticated users redirected to `/login`
- Auth state checked before rendering

### Routing System

#### Route Structure

```typescript
// Auth Routes (public)
/login
/register
/forgot-password
/verify-email

// App Routes (protected)
/dashboard
/jobs
/jobs/create                    // Main-Contractor only
/jobs/:jobId
/jobs/:jobId/logs/add

// Job-scoped routes (require job parameter)
/daily-logs                     // Job selection
/daily-logs?job={jobId}         // Job-scoped timeline
/daily-logs/:logId              // Log detail

/variation-orders               // Job selection
/variation-orders?job={jobId}   // Job-scoped VO list

/schedules                      // Job selection
/schedules?job={jobId}          // Job-scoped calendar

/gantt                          // Project list
/gantt/project/:projectId       // Project Gantt chart

/users                          // Main-Contractor only
/profile
/notifications

// Error Routes
/unauthorized
/404 (catch-all)
```

#### Route Validation Component

```typescript
// New component: JobContextValidator
interface JobContextValidatorProps {
  children: React.ReactNode;
  redirectTo?: string;
}

const JobContextValidator: React.FC<JobContextValidatorProps> = ({ 
  children, 
  redirectTo = '/daily-logs' 
}) => {
  const [searchParams] = useSearchParams();
  const jobId = searchParams.get('job');
  const [validating, setValidating] = useState(true);
  const [valid, setValid] = useState(false);
  
  useEffect(() => {
    if (!jobId) {
      setValidating(false);
      return;
    }
    
    // Validate job exists and user has access
    validateJobAccess(jobId).then(isValid => {
      setValid(isValid);
      setValidating(false);
    });
  }, [jobId]);
  
  if (!jobId) {
    // Show job selection interface
    return <JobSelectionInterface />;
  }
  
  if (validating) {
    return <LoadingStates.Page />;
  }
  
  if (!valid) {
    return <ErrorBanner message="Invalid job or access denied" />;
  }
  
  return <>{children}</>;
};
```

### Dashboard Page

**Table Mapping:**
- Reads: `jobs`, `daily_logs`, `users`, `schedules`
- Writes: None
- RLS: All users can view data (filtered by role in application logic)

**Data Requirements:**

```typescript
interface DashboardData {
  kpis: {
    activeJobsCount: number;        // FROM jobs WHERE status != 'completed'
    pendingDailyLogsCount: number;  // FROM daily_logs WHERE status = 'pending'
    totalUsersCount: number;        // FROM users
    averageJobProgress: number;     // AVG(progress) FROM jobs
  };
  recentProjects: Array<{
    id: string;
    title: string;
    client: string;
    status: string;
    progress: number;
  }>;  // FROM jobs ORDER BY created_at DESC LIMIT 5
  recentDailyLogs: Array<{
    id: string;
    jobName: string;
    date: string;
    createdBy: string;
    status: string;
  }>;  // FROM daily_logs JOIN jobs JOIN users ORDER BY date DESC LIMIT 5
}
```

**Implementation:**
- Use existing RPC function `get_dashboard_data()` with fallback to manual queries
- All KPIs must show real data (no placeholders)
- Empty states for lists with no data
- Clickable cards navigate to respective pages
- Refresh button to reload data

### Job Management Pages

#### Job List Page (JobListPage.tsx)

**Table Mapping:**
- Reads: `jobs` table
- Writes: None (viewing only)
- RLS: Main-Contractor sees all jobs, others see only assigned jobs

**Features:**
- Search by title, client, or location
- Filter by status (all, pending, in-progress, completed)
- Job cards display: title, client, location, status, progress, due date
- Click card to navigate to `/jobs/{jobId}`
- Main-Contractor sees "Create Job" button

**Current State:** Partially implemented, needs access control refinement

#### Job Creation Page (JobCreationPage.tsx)

**Table Mapping:**
- Reads: None
- Writes: `jobs` table
- RLS: Only Main-Contractor can insert

**Form Fields:**
- title (required)
- description (optional)
- client (required)
- location (required)
- start_date (required)
- end_date (required)
- status (default: 'pending')
- progress (default: 0)

**Validation:**
- All required fields must be filled
- end_date must be after start_date
- Progress must be 0-100

**Current State:** Needs completion and validation

#### Job Detail Page (JobDetailPage.tsx)

**Table Mapping:**
- Reads: `jobs`, `daily_logs`, `variation_orders`
- Writes: `jobs` (if Main-Contractor updates)
- RLS: Users see jobs they have access to

**Features:**
- Display full job details
- Show job progress with visual indicator
- List recent daily logs for this job
- List variation orders for this job
- Quick actions: Add Daily Log, Create VO (role-dependent)
- Edit job (Main-Contractor only)

**Current State:** Needs implementation

### Daily Log Management

#### Daily Logs Page (DailyLogsPage.tsx)

**Table Mapping:**
- Reads: `jobs`, `daily_logs`, `users`, `log_attachments`
- Writes: None (viewing only)
- RLS: Role-based visibility enforced

**Two-Phase Interface:**

**Phase 1: Job Selection**
- Display list of active jobs
- Search functionality
- Click job to set `?job={jobId}` parameter

**Phase 2: Job-Scoped Timeline**
- Display job summary card (title, client, location, status, progress)
- Timeline of daily logs for selected job
- Role-based filtering:
  - Sub-Contractor: Own SubCon_Logs only
  - Project Coordinator: All SubCon_Logs + Client_Logs
  - Main-Contractor: All logs
  - Client: Client_Logs only
- "Add Daily Log" button (Sub-Contractor, Project Coordinator only)
- "Change Job" button to return to selection

**Current State:** Well implemented, needs minor refinements

#### Add Daily Log Page (AddDailyLogPage.tsx)

**Table Mapping:**
- Reads: `jobs` (for job context)
- Writes: `daily_logs`, `log_attachments`
- RLS: Sub-Contractors create SubCon_Logs, Coordinators create Client_Logs

**Form Fields:**
- date (required, default: today)
- start_time, end_time (optional)
- workers_on_site (optional)
- weather_condition (optional)
- temperature, humidity (optional)
- summary / work_done (required)
- work_pending (optional)
- issues (array, optional)
- safety_incident (boolean)
- safety_details (if safety_incident true)
- photos (file upload, optional)
- log_type (auto-set based on role)
- status (default: 'pending')

**Logic:**
- Auto-set log_type: Sub-Contractor → 'subcon_log', Coordinator → 'client_log'
- Validate job_id exists
- Upload photos to Supabase Storage, store URLs in log_attachments
- Redirect to daily logs timeline after creation

**Current State:** Needs implementation

#### Daily Log Detail Page (DailyLogDetailPage.tsx)

**Table Mapping:**
- Reads: `daily_logs`, `log_comments`, `log_attachments`, `users`
- Writes: `log_comments` (if user can comment)
- RLS: Visibility based on log_type and user role

**Features:**
- Display full log details
- Show all attachments (photos)
- Display comments thread
- Add comment (if permitted)
- Comment permissions:
  - Client: Can comment on Client_Logs only
  - Project Coordinator: Can comment on all logs
  - Main-Contractor: Can comment on all logs
  - Sub-Contractor: Can comment on own SubCon_Logs

**Current State:** Needs implementation

### Variation Order Management

#### Variation Order Page (VariationOrderPage.tsx)

**Table Mapping:**
- Reads: `variation_orders`, `jobs`, `users`
- Writes: `variation_orders`
- RLS: Main-Contractor creates, Client reviews, others view

**Two-Phase Interface:**

**Phase 1: Job Selection** (if no job parameter)
- Display list of jobs
- Click job to set `?job={jobId}` parameter

**Phase 2: Job-Scoped VO List**
- Display all variation orders for selected job
- VO cards show: title, description, amount, status, requested_by, reviewed_by
- Status badges: pending (yellow), accepted (green), declined (red)

**Actions by Role:**
- Main-Contractor: Create, Edit, Delete (soft delete)
- Client: Accept, Decline (if status = pending)
- Others: View only

**Create/Edit Form:**
- title (required)
- description (required)
- amount (required, > 0)
- Auto-set: requested_by = current user, status = 'pending'

**Review Flow:**
- Client clicks Accept/Decline
- Confirmation modal
- Update status and set reviewed_by = current user

**Current State:** Partially implemented, needs job-scoped interface

### Schedule Management

#### Schedule Page (SchedulePage.tsx)

**Table Mapping:**
- Reads: `schedules`, `jobs`
- Writes: `schedules` (Main-Contractor only)
- RLS: Main-Contractor creates/edits, others view

**Features:**
- Monthly calendar view
- Navigation: Previous Month, Next Month, Today
- Project filter dropdown (filter by job)
- Task bars on calendar with color coding by status
- Click task to view details
- Main-Contractor: Create/Edit schedule items
- Others: Read-only view

**Schedule Item Fields:**
- name (required)
- job_id (required)
- start_date (required)
- end_date (required)
- status (pending, in-progress, completed)

**Current State:** Needs implementation

### Gantt Chart Management

#### Gantt Chart Page (GanttChartPage.tsx)

**Table Mapping:**
- Reads: `gantt_charts`, `jobs`
- Writes: `gantt_charts` (Main-Contractor only)
- RLS: Main-Contractor creates/edits, others view

**Features:**
- List of projects with Gantt chart links
- Click project to navigate to `/gantt/project/{projectId}`

**Current State:** Needs implementation

#### Project Gantt Page (ProjectGanttPage.tsx)

**Table Mapping:**
- Reads: `gantt_charts`, `jobs`
- Writes: `gantt_charts` (Main-Contractor only)
- RLS: Main-Contractor creates/edits, others view

**Features:**
- Timeline visualization with task bars
- Task bars show: name, start_date, end_date, progress
- Dependency lines between tasks
- Main-Contractor: Create/Edit tasks
- Others: Read-only view

**Gantt Chart Data Structure:**
```typescript
interface GanttChartData {
  id: string;
  job_id: string;
  name: string;
  data: {
    tasks: Array<{
      id: string;
      name: string;
      start_date: string;
      end_date: string;
      progress: number;
      dependencies: string[];  // Array of task IDs
    }>;
  };
  created_by: string;
  created_at: string;
  updated_at: string;
}
```

**Current State:** Needs implementation

### User Management

#### User Management Page (UserManagementPage.tsx)

**Table Mapping:**
- Reads: `users`
- Writes: `users` (role updates only)
- RLS: Main-Contractor only

**Features:**
- List all users with: name, email, role badge
- Role badges with distinct colors:
  - Main-Contractor: Red
  - Project Coordinator: Blue
  - Sub-Contractor: Green
  - Client: Purple
- Edit role button (opens modal)
- No delete user functionality
- Role dropdown restricted to 4 fixed roles

**Edit Role Modal:**
- Display user name and current role
- Dropdown with 4 role options
- Confirm button
- Validation: Prevent role escalation bugs

**Current State:** Needs implementation

## Data Models

### Database Tables

All tables are defined in `database-schema.sql`. Key tables:

#### user_group
```sql
id UUID PRIMARY KEY
name VARCHAR(255)  -- Company/organization name
created_at TIMESTAMP
```

#### users
```sql
id UUID PRIMARY KEY
group_id UUID REFERENCES user_group(id)  -- Multi-tenancy
name VARCHAR(255)
role VARCHAR(50)  -- 'Main-Contractor', 'Project Coordinator', 'Sub-Contractor', 'Client'
password_hash VARCHAR(255)  -- bcrypt hashed password
created_at TIMESTAMP
```

#### jobs
```sql
id UUID PRIMARY KEY
group_id UUID REFERENCES user_group(id)  -- Multi-tenancy
schedule_id UUID REFERENCES schedules(id)
owner_id UUID REFERENCES users(id)  -- Client owner (separate from team members)
title VARCHAR(255)
description TEXT
client VARCHAR(255)
location VARCHAR(500)
start_date DATE
end_date DATE
status VARCHAR(50)  -- 'pending', 'in-progress', 'completed', 'on-hold'
progress INTEGER  -- 0-100
bgColor VARCHAR(7)  -- Hex color for schedule events (e.g., '#FF5733')
team_size INTEGER
total_logs INTEGER
last_log_date DATE
created_at TIMESTAMP
```

#### job_members
```sql
id UUID PRIMARY KEY
job_id UUID REFERENCES jobs(id) ON DELETE CASCADE
user_id UUID REFERENCES users(id) ON DELETE CASCADE
role VARCHAR(50)  -- Role in this job context
assigned_at TIMESTAMP
assigned_by UUID REFERENCES users(id)
UNIQUE(job_id, user_id)
```

#### daily_logs
```sql
id UUID PRIMARY KEY
job_id UUID REFERENCES jobs(id) ON DELETE CASCADE  -- REQUIRED
user_id UUID REFERENCES users(id)
date DATE
start_time TIME
end_time TIME
workers_on_site INTEGER
weather_condition VARCHAR(100)
temperature VARCHAR(20)
humidity VARCHAR(20)
summary TEXT
safety_incident BOOLEAN
safety_details TEXT
work_items JSONB
materials_used JSONB
equipment JSONB
issues JSONB
safety_incidents JSONB
photos JSONB
scope INTEGER[]  -- Array of scope categories (0-6)
other_scope TEXT  -- Required if scope contains 6
viewed_by UUID[]  -- Array of user IDs who viewed this log
is_final BOOLEAN DEFAULT FALSE  -- True for Final_Daily_Log, False for Working
parent_log_id UUID REFERENCES daily_logs(id)  -- Links Final to Working version
status VARCHAR(50)  -- 'draft', 'pending', 'approved', 'rejected'
approved_by UUID REFERENCES users(id)
approved_at TIMESTAMP
log_type VARCHAR(50)  -- 'subcon_log', 'client_log', 'general'
created_at TIMESTAMP
updated_at TIMESTAMP
```

#### variation_orders
```sql
id UUID PRIMARY KEY
job_id UUID REFERENCES jobs(id) ON DELETE CASCADE  -- REQUIRED
title VARCHAR(255)
description TEXT
requested_by UUID REFERENCES users(id)
reviewed_by UUID REFERENCES users(id)
status VARCHAR(50)  -- 'pending', 'accepted', 'declined'
amount DECIMAL(10, 2)  -- Calculated from line items
created_at TIMESTAMP
updated_at TIMESTAMP
```

#### changeorder_item
```sql
id UUID PRIMARY KEY
variation_order_id UUID REFERENCES variation_orders(id) ON DELETE CASCADE
item VARCHAR(255)  -- Description of the item
qty DECIMAL(10, 2)  -- Quantity
unit VARCHAR(50)  -- Unit of measurement (e.g., 'sqft', 'linear ft', 'each')
rate DECIMAL(10, 2)  -- Rate per unit
total DECIMAL(10, 2) GENERATED ALWAYS AS (qty * rate) STORED  -- Calculated
created_at TIMESTAMP
```

#### schedules
```sql
id UUID PRIMARY KEY
job_id UUID REFERENCES jobs(id) ON DELETE CASCADE
name VARCHAR(255)
start_date DATE
end_date DATE
event_type VARCHAR(50)  -- 'task', 'extension', 'client_update', 'milestone'
status VARCHAR(50)  -- 'active', 'in-progress', 'completed'
created_at TIMESTAMP
```

#### gantt_charts
```sql
id UUID PRIMARY KEY
job_id UUID REFERENCES jobs(id) ON DELETE CASCADE  -- REQUIRED
name VARCHAR(255)
data JSONB  -- Contains tasks array with dependencies
created_by UUID REFERENCES users(id)
created_at TIMESTAMP
updated_at TIMESTAMP
```

#### log_comments
```sql
id UUID PRIMARY KEY
log_id UUID REFERENCES daily_logs(id) ON DELETE CASCADE
user_id UUID REFERENCES users(id)
comment TEXT
edited BOOLEAN DEFAULT FALSE
created_at TIMESTAMP
updated_at TIMESTAMP
```

#### log_attachments
```sql
id UUID PRIMARY KEY
log_id UUID REFERENCES daily_logs(id) ON DELETE CASCADE
file_url TEXT
file_name VARCHAR(255)
file_description_id UUID REFERENCES file_descriptions(id)
created_at TIMESTAMP
```

#### file_descriptions
```sql
id UUID PRIMARY KEY
description TEXT
category VARCHAR(100)  -- 'photo', 'document', 'drawing', etc.
created_by UUID REFERENCES users(id)
created_at TIMESTAMP
```

#### vendor
```sql
id UUID PRIMARY KEY
group_id UUID REFERENCES user_group(id)  -- Multi-tenancy
name VARCHAR(255)
contact_person VARCHAR(255)
email VARCHAR(255)
phone VARCHAR(50)
address TEXT
notes TEXT
created_at TIMESTAMP
updated_at TIMESTAMP
```

### RLS Policies

All RLS policies are defined in `database-schema.sql`. Key policies:

**user_group:**
- All authenticated users can view their own group
- Only system admins can create/update groups

**users:**
- Users can view users in their own group only
- Users can insert/update own profile only
- Group isolation enforced at RLS level

**jobs:**
- Users can view jobs in their own group only
- Main-Contractors can create/update jobs in their group
- Job membership checked for non-Main-Contractors
- Group_id automatically set from user's group on creation

**job_members:**
- Users can view members of jobs they have access to
- Main-Contractors can assign/remove users
- Group isolation inherited from job

**daily_logs:**
- Visibility based on log_type, user role, AND group_id
- SubCon_Logs: Sub-Contractor (own), Coordinator, Main-Contractor (same group)
- Client_Logs: Client, Coordinator, Main-Contractor (same group)
- Sub-Contractors can create SubCon_Logs
- Coordinators can create Client_Logs
- Users can update own logs
- Group isolation enforced

**variation_orders:**
- All roles can view (within same group)
- Only Main-Contractor can create/update
- Only Client can review (accept/decline)
- Group isolation enforced

**changeorder_item:**
- Visibility inherited from parent variation_order
- Only Main-Contractor can create/update/delete
- Cascading delete when variation_order deleted

**schedules:**
- All roles can view (within same group)
- Only Main-Contractor can create/update
- Cascading delete when job deleted
- Group isolation enforced

**gantt_charts:**
- All roles can view (within same group)
- Only Main-Contractor can create/update
- Cascading delete when job deleted
- Group isolation enforced

**log_comments:**
- Visibility based on parent log access
- Users can comment on logs they can access
- Users can update/delete own comments within 15 minutes
- Main-Contractors can delete any comment
- Group isolation inherited from log

**log_attachments:**
- Visibility based on parent log access
- Users can attach files to logs they created
- Group isolation inherited from log
- Cascading delete when log deleted

**file_descriptions:**
- Users can view descriptions for files they can access
- Users can create descriptions for their uploads
- Group isolation enforced

**vendor:**
- All roles can view vendors in their group
- Only Main-Contractors can create/update/delete vendors
- Group isolation enforced

## Enhanced Features Design

### Group-Based Multi-Tenancy

**Architecture:**

```
User Group (Company A)
├── Users (Company A employees)
├── Jobs (Company A projects)
│   ├── Daily Logs
│   ├── Variation Orders
│   ├── Schedules
│   └── Gantt Charts
└── Vendors (Company A suppliers)

User Group (Company B)
├── Users (Company B employees)
├── Jobs (Company B projects)
│   ├── Daily Logs
│   ├── Variation Orders
│   ├── Schedules
│   └── Gantt Charts
└── Vendors (Company B suppliers)
```

**Implementation:**

1. **Session Management:**
```typescript
interface AuthSession {
  user_id: string;
  group_id: string;  // Added for multi-tenancy
  role: string;
}
```

2. **Query Filtering:**
```typescript
// All queries automatically filtered by group_id via RLS
const jobs = await supabase
  .from('jobs')
  .select('*');  // RLS automatically adds: WHERE group_id = current_user.group_id
```

3. **Data Creation:**
```typescript
// Group_id automatically set from user's group
const newJob = await supabase
  .from('jobs')
  .insert([{
    title: 'New Project',
    // group_id set automatically by RLS/trigger
  }]);
```

**Table Mapping:**
- Reads: `user_group`, `users`, `jobs`, `vendors`
- Writes: All tables (group_id set automatically)
- RLS: Group isolation enforced on all tables

### Enhanced Daily Log Features

**Scope Tracking:**

```typescript
interface DailyLogScope {
  scope: number[];  // Array of 0-6
  other_scope?: string;  // Required if 6 is in scope array
}

const scopeCategories = {
  0: 'Excavation',
  1: 'Concrete',
  2: 'Framing',
  3: 'MEP (Mechanical, Electrical, Plumbing)',
  4: 'Finishes',
  5: 'Landscaping',
  6: 'Other'
};
```

**View Tracking:**

```typescript
// Track who viewed the log
const markLogAsViewed = async (logId: string, userId: string) => {
  await supabase.rpc('add_log_viewer', {
    log_id: logId,
    viewer_id: userId
  });
};

// Query viewed_by array
const { data } = await supabase
  .from('daily_logs')
  .select('viewed_by, users!viewed_by(name)')
  .eq('id', logId);
```

**Working vs Final Logs:**

```typescript
interface DailyLog {
  id: string;
  is_final: boolean;  // False = Working, True = Final
  parent_log_id?: string;  // Links Final to Working
  // ... other fields
}

// Create Final version from Working
const createFinalLog = async (workingLogId: string) => {
  const { data: workingLog } = await supabase
    .from('daily_logs')
    .select('*')
    .eq('id', workingLogId)
    .single();
  
  // Curate content for client
  const finalLog = {
    ...workingLog,
    id: undefined,  // New ID
    is_final: true,
    parent_log_id: workingLogId,
    log_type: 'client_log',
    // Remove internal notes, sensitive info, etc.
  };
  
  await supabase.from('daily_logs').insert([finalLog]);
};
```

**File Descriptions:**

```typescript
interface FileWithDescription {
  file_url: string;
  file_name: string;
  description: string;
  category: string;
}

// Upload with description
const uploadFileWithDescription = async (file: File, description: string, category: string) => {
  // 1. Upload file to storage
  const { data: fileData } = await supabase.storage
    .from('daily-logs')
    .upload(`FDL${logId}_${descId}_${file.name}`, file);
  
  // 2. Create description
  const { data: descData } = await supabase
    .from('file_descriptions')
    .insert([{ description, category }])
    .select()
    .single();
  
  // 3. Create attachment with description reference
  await supabase
    .from('log_attachments')
    .insert([{
      log_id: logId,
      file_url: fileData.path,
      file_name: file.name,
      file_description_id: descData.id
    }]);
};
```

**Table Mapping:**
- Reads: `daily_logs`, `file_descriptions`, `log_attachments`, `users`
- Writes: `daily_logs`, `file_descriptions`, `log_attachments`
- RLS: Group isolation + log visibility rules

### Schedule Enhancements

**Custom Colors:**

```typescript
interface Job {
  id: string;
  bgColor: string;  // Hex color (e.g., '#FF5733')
  // ... other fields
}

interface ScheduleEvent {
  id: string;
  job_id: string;
  event_type: 'task' | 'extension' | 'client_update' | 'milestone';
  // ... other fields
}

// Render event with job's color
const renderEvent = (event: ScheduleEvent, job: Job) => {
  return (
    <div style={{ backgroundColor: job.bgColor }}>
      {event.name}
    </div>
  );
};
```

**Event Types:**

```typescript
const eventTypeIcons = {
  task: '📋',
  extension: '⏰',
  client_update: '📢',
  milestone: '🎯'
};

const eventTypeColors = {
  task: 'blue',
  extension: 'orange',
  client_update: 'purple',
  milestone: 'green'
};
```

**Drag-to-Update:**

```typescript
// Using react-big-calendar or similar
const handleEventDrop = async (event: ScheduleEvent, start: Date, end: Date) => {
  await supabase
    .from('schedules')
    .update({
      start_date: start.toISOString(),
      end_date: end.toISOString()
    })
    .eq('id', event.id);
};
```

**XML Export:**

```typescript
const exportToMSProject = async (jobId: string) => {
  const { data: events } = await supabase
    .from('schedules')
    .select('*')
    .eq('job_id', jobId);
  
  const xml = generateMSProjectXML(events);
  downloadFile(xml, `project_${jobId}.xml`, 'application/xml');
};

const generateMSProjectXML = (events: ScheduleEvent[]) => {
  return `<?xml version="1.0" encoding="UTF-8"?>
<Project xmlns="http://schemas.microsoft.com/project">
  <Tasks>
    ${events.map(e => `
    <Task>
      <UID>${e.id}</UID>
      <Name>${e.name}</Name>
      <Start>${e.start_date}</Start>
      <Finish>${e.end_date}</Finish>
    </Task>
    `).join('')}
  </Tasks>
</Project>`;
};
```

**Table Mapping:**
- Reads: `schedules`, `jobs`
- Writes: `schedules`
- RLS: Group isolation + job membership

### Change Order Line Items

**Data Structure:**

```typescript
interface VariationOrder {
  id: string;
  job_id: string;
  title: string;
  description: string;
  amount: number;  // Calculated from line items
  line_items: ChangeOrderItem[];
}

interface ChangeOrderItem {
  id: string;
  variation_order_id: string;
  item: string;
  qty: number;
  unit: string;
  rate: number;
  total: number;  // qty * rate (calculated column)
}
```

**Transactional Creation:**

```typescript
const createVariationOrderWithItems = async (
  orderData: Partial<VariationOrder>,
  items: Partial<ChangeOrderItem>[]
) => {
  // Use transaction to ensure atomicity
  const { data: order, error: orderError } = await supabase
    .from('variation_orders')
    .insert([orderData])
    .select()
    .single();
  
  if (orderError) throw orderError;
  
  // Insert line items
  const itemsWithOrderId = items.map(item => ({
    ...item,
    variation_order_id: order.id
  }));
  
  const { error: itemsError } = await supabase
    .from('changeorder_item')
    .insert(itemsWithOrderId);
  
  if (itemsError) {
    // Rollback: delete the order
    await supabase.from('variation_orders').delete().eq('id', order.id);
    throw itemsError;
  }
  
  // Calculate and update total
  const total = items.reduce((sum, item) => sum + (item.qty! * item.rate!), 0);
  await supabase
    .from('variation_orders')
    .update({ amount: total })
    .eq('id', order.id);
  
  return order;
};
```

**PDF Generation:**

```typescript
import jsPDF from 'jspdf';
import 'jspdf-autotable';

const generateVariationOrderPDF = async (orderId: string) => {
  const { data: order } = await supabase
    .from('variation_orders')
    .select(`
      *,
      job:jobs(title, client),
      line_items:changeorder_item(*)
    `)
    .eq('id', orderId)
    .single();
  
  const doc = new jsPDF();
  
  // Header
  doc.setFontSize(18);
  doc.text('Variation Order', 14, 20);
  doc.setFontSize(12);
  doc.text(`Project: ${order.job.title}`, 14, 30);
  doc.text(`Client: ${order.job.client}`, 14, 37);
  doc.text(`VO #: ${order.id.substring(0, 8)}`, 14, 44);
  
  // Line items table
  doc.autoTable({
    startY: 55,
    head: [['Item', 'Qty', 'Unit', 'Rate', 'Total']],
    body: order.line_items.map(item => [
      item.item,
      item.qty,
      item.unit,
      `$${item.rate.toFixed(2)}`,
      `$${item.total.toFixed(2)}`
    ]),
    foot: [['', '', '', 'Total:', `$${order.amount.toFixed(2)}`]]
  });
  
  doc.save(`VO_${order.id}.pdf`);
};
```

**Table Mapping:**
- Reads: `variation_orders`, `changeorder_item`, `jobs`
- Writes: `variation_orders`, `changeorder_item`
- RLS: Group isolation + job membership

### File Management System

**Naming Conventions:**

```typescript
const generateFileName = (type: 'job' | 'dailylog', ids: any, originalName: string) => {
  if (type === 'job') {
    return `FP${ids.jobId}_${originalName}`;
  } else if (type === 'dailylog') {
    return `FDL${ids.dailylogId}_${ids.descriptionId}_${originalName}`;
  }
};
```

**Dropzone Integration:**

```typescript
import Dropzone from 'react-dropzone';

const FileUploadZone = ({ onUpload }: { onUpload: (files: File[]) => void }) => {
  return (
    <Dropzone
      onDrop={onUpload}
      accept={{
        'image/*': ['.png', '.jpg', '.jpeg'],
        'application/pdf': ['.pdf'],
        'application/msword': ['.doc', '.docx']
      }}
      maxSize={10 * 1024 * 1024}  // 10MB
    >
      {({ getRootProps, getInputProps, isDragActive }) => (
        <div {...getRootProps()} className="dropzone">
          <input {...getInputProps()} />
          {isDragActive ? (
            <p>Drop files here...</p>
          ) : (
            <p>Drag files here or click to browse</p>
          )}
        </div>
      )}
    </Dropzone>
  );
};
```

**File Validation:**

```typescript
const validateFile = (file: File): { valid: boolean; error?: string } => {
  const allowedTypes = [
    'image/png',
    'image/jpeg',
    'image/jpg',
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ];
  
  if (!allowedTypes.includes(file.type)) {
    return { valid: false, error: 'File type not allowed' };
  }
  
  if (file.size > 10 * 1024 * 1024) {
    return { valid: false, error: 'File size exceeds 10MB' };
  }
  
  return { valid: true };
};
```

**Table Mapping:**
- Reads: `log_attachments`, `file_descriptions`
- Writes: `log_attachments`, `file_descriptions`, Supabase Storage
- RLS: Group isolation + log visibility

### Vendor Management

**Data Structure:**

```typescript
interface Vendor {
  id: string;
  group_id: string;
  name: string;
  contact_person: string;
  email: string;
  phone: string;
  address?: string;
  notes?: string;
  created_at: string;
  updated_at: string;
}
```

**CRUD Operations:**

```typescript
// Create vendor
const createVendor = async (vendorData: Partial<Vendor>) => {
  const { data, error } = await supabase
    .from('vendor')
    .insert([vendorData])
    .select()
    .single();
  
  if (error) throw error;
  return data;
};

// Search vendors
const searchVendors = async (query: string) => {
  const { data, error } = await supabase
    .from('vendor')
    .select('*')
    .or(`name.ilike.%${query}%,contact_person.ilike.%${query}%`)
    .order('name');
  
  if (error) throw error;
  return data;
};
```

**UI Component:**

```typescript
const VendorManagementPage = () => {
  const [vendors, setVendors] = useState<Vendor[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  
  // Fetch vendors with search
  useEffect(() => {
    if (searchQuery) {
      searchVendors(searchQuery).then(setVendors);
    } else {
      fetchAllVendors().then(setVendors);
    }
  }, [searchQuery]);
  
  return (
    <div>
      <input
        type="text"
        placeholder="Search vendors..."
        value={searchQuery}
        onChange={(e) => setSearchQuery(e.target.value)}
      />
      <VendorList vendors={vendors} />
    </div>
  );
};
```

**Table Mapping:**
- Reads: `vendor`
- Writes: `vendor` (Main-Contractor only)
- RLS: Group isolation

### Security Enhancements

**Password Hashing:**

```typescript
import bcrypt from 'bcryptjs';

const hashPassword = async (password: string): Promise<string> => {
  const saltRounds = 10;
  return await bcrypt.hash(password, saltRounds);
};

const verifyPassword = async (password: string, hash: string): Promise<boolean> => {
  return await bcrypt.compare(password, hash);
};

// On user registration
const registerUser = async (email: string, password: string, name: string) => {
  const passwordHash = await hashPassword(password);
  
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        name,
        password_hash: passwordHash  // Store in user metadata
      }
    }
  });
  
  if (error) throw error;
  return data;
};
```

**CSRF Protection:**

```typescript
// Generate CSRF token on login
const generateCSRFToken = (): string => {
  return crypto.randomUUID();
};

// Store in session
sessionStorage.setItem('csrf_token', generateCSRFToken());

// Include in all state-changing requests
const makeSecureRequest = async (url: string, data: any) => {
  const csrfToken = sessionStorage.getItem('csrf_token');
  
  return await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-CSRF-Token': csrfToken || ''
    },
    body: JSON.stringify(data)
  });
};
```

**SQL Injection Prevention:**

```typescript
// ALWAYS use parameterized queries (Supabase does this automatically)
// GOOD:
const { data } = await supabase
  .from('jobs')
  .select('*')
  .eq('id', jobId);  // Parameterized

// BAD (never do this):
// const { data } = await supabase.rpc('raw_query', {
//   query: `SELECT * FROM jobs WHERE id = '${jobId}'`  // SQL injection risk!
// });
```

**Input Sanitization:**

```typescript
import DOMPurify from 'dompurify';

const sanitizeInput = (input: string): string => {
  return DOMPurify.sanitize(input, {
    ALLOWED_TAGS: [],  // Strip all HTML
    ALLOWED_ATTR: []
  });
};

// Use before storing user input
const createJob = async (jobData: any) => {
  const sanitized = {
    ...jobData,
    title: sanitizeInput(jobData.title),
    description: sanitizeInput(jobData.description),
    client: sanitizeInput(jobData.client)
  };
  
  await supabase.from('jobs').insert([sanitized]);
};
```

**Rate Limiting:**

```typescript
// Using a rate limiting library
import rateLimit from 'express-rate-limit';

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,  // 15 minutes
  max: 5,  // 5 attempts
  message: 'Too many login attempts, please try again later'
});

// Apply to login endpoint
app.post('/api/login', loginLimiter, async (req, res) => {
  // Login logic
});
```

**Security Event Logging:**

```typescript
interface SecurityEvent {
  event_type: 'failed_login' | 'permission_denied' | 'suspicious_activity';
  user_id?: string;
  ip_address: string;
  details: string;
  timestamp: string;
}

const logSecurityEvent = async (event: SecurityEvent) => {
  await supabase.from('security_logs').insert([event]);
  
  // Alert on critical events
  if (event.event_type === 'suspicious_activity') {
    await sendSecurityAlert(event);
  }
};
```

**Table Mapping:**
- Reads: `users`, `security_logs`
- Writes: `users`, `security_logs`
- RLS: Admin-only access to security_logs

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system—essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Auth User Profile Existence

*For any* authenticated user in the system, there must exist a corresponding user profile in the users table with matching ID.

**Validates: Requirements 1.4**

### Property 2: Job-Scoped Entity Integrity

*For any* Daily_Log, Variation_Order, Schedule, or Gantt_Chart entity, the job_id field must reference a valid existing job in the jobs table.

**Validates: Requirements 2.1, 2.3, 2.5, 7.1, 8.7, 9.6, 11.1, 11.8**

### Property 3: Page Rendering Without Job Context

*For any* page that requires a job context, if the job_id parameter is undefined or null, the page must not render and must redirect to a job selection interface.

**Validates: Requirements 3.6**

### Property 4: Job Progress Bounds

*For any* job in the system, the progress value must be within the range 0-100 inclusive.

**Validates: Requirements 5.3**

### Property 5: Job Search Correctness

*For any* search query and set of jobs, all returned results must contain the search query in either the title or client field (case-insensitive).

**Validates: Requirements 5.5**

### Property 6: Job Status Filter Correctness

*For any* status filter value and set of jobs, all returned results must have a status matching the filter value.

**Validates: Requirements 5.6**

### Property 7: Required Job Fields Validation

*For any* job creation attempt, if any of the required fields (title, client, location, start_date, end_date) are missing or empty, the operation must be rejected with a validation error.

**Validates: Requirements 5.1**

### Property 8: Job Creation Role Restriction

*For any* attempt to create a job, the operation must succeed only if the user role is 'Main-Contractor'.

**Validates: Requirements 5.8, 11.5**

### Property 9: Log Type Assignment by Role

*For any* daily log created by a Sub-Contractor, the log_type must be set to 'subcon_log', and for any daily log created by a Project Coordinator, the log_type must be set to 'client_log'.

**Validates: Requirements 6.3, 6.4**

### Property 10: Role-Based Log Visibility

*For any* daily log and user role combination:
- Sub-Contractors can view only their own SubCon_Logs
- Project Coordinators can view all SubCon_Logs and Client_Logs
- Main-Contractors can view all log types
- Clients can view only Client_Logs

**Validates: Requirements 6.5, 6.6, 6.7, 6.8, 6.11, 6.12, 11.3, 11.4**

### Property 11: Main-Contractor Log Creation Restriction

*For any* attempt to create a daily log by a Main-Contractor, the operation must be rejected or blocked.

**Validates: Requirements 6.9**

### Property 12: Client Comment Restriction

*For any* attempt by a Client to comment on a log, the operation must succeed only if the log type is 'client_log'.

**Validates: Requirements 6.10**

### Property 13: Variation Order Initial Status

*For any* variation order created by a Main-Contractor, the initial status must be set to 'pending'.

**Validates: Requirements 7.2**

### Property 14: Variation Order Status Transition

*For any* variation order reviewed by a Client, if accepted, the status must be 'accepted' and reviewed_by must be set to the Client's ID; if declined, the status must be 'declined' and reviewed_by must be set to the Client's ID.

**Validates: Requirements 7.5, 7.6**

### Property 15: Variation Order Creation Role Restriction

*For any* attempt to create a variation order, the operation must succeed only if the user role is 'Main-Contractor'.

**Validates: Requirements 11.6**

### Property 16: Variation Order Review Role Restriction

*For any* attempt to accept or decline a variation order, the operation must succeed only if the user role is 'Client'.

**Validates: Requirements 11.7**

### Property 17: User Management Access Restriction

*For any* attempt to access the user management page, the operation must succeed only if the user role is 'Main-Contractor'.

**Validates: Requirements 10.1**

### Property 18: Role Value Restriction

*For any* user role update operation, the new role value must be one of the four fixed roles: 'Main-Contractor', 'Project Coordinator', 'Sub-Contractor', or 'Client'.

**Validates: Requirements 10.4**

### Property 19: Self-Role-Change Prevention

*For any* attempt by a user to change their own role, the operation must be rejected or blocked.

**Validates: Requirements 10.6**

### Property 20: Job-Scoped Data Isolation

*For any* two distinct jobs J1 and J2, and any user with access to J1 but not J2, querying data for J2 must return no results or an access denied error.

**Validates: Requirements 11.2**

### Property 21: Role-Based Page Access

*For any* page with role restrictions and any user role, access to the page must be granted only if the user's role is in the allowed roles list for that page.

**Validates: Requirements 14.3**

### Property 22: Edge Case Handling

*For any* edge case scenario (empty data, missing parameters, invalid IDs), the system must handle it gracefully by displaying appropriate error messages or empty states without crashing or failing silently.

**Validates: Requirements 14.8**

### Property 23: Group Data Isolation

*For any* two distinct user groups G1 and G2, and any user U1 belonging to G1, querying data belonging to G2 must return no results or an access denied error.

**Validates: Requirements 15.4, 15.6**

### Property 24: Scope Category Validation

*For any* daily log with scope category 6 (Other) selected, the other_scope text field must be non-empty.

**Validates: Requirements 16.2**

### Property 25: Line Item Total Calculation

*For any* change order line item with quantity Q and rate R, the calculated total must equal Q * R.

**Validates: Requirements 18.3**

### Property 26: Variation Order Total Calculation

*For any* variation order with N line items, the total amount must equal the sum of all line item totals.

**Validates: Requirements 18.4**

### Property 27: File Naming Convention Compliance

*For any* uploaded file, the stored filename must follow the convention FP{job_id}_{filename} for job files or FDL{dailylog_id}_{description_id}_{filename} for daily log files.

**Validates: Requirements 19.1, 19.2**

### Property 28: File Upload Validation

*For any* file upload attempt, if the file type is not in the allowed list or the file size exceeds the limit, the upload must be rejected with a validation error.

**Validates: Requirements 19.6, 21.4**

### Property 29: Password Hash Security

*For any* user password, the stored password_hash must be a bcrypt hash with minimum 10 salt rounds, and the original password must never be stored in plain text.

**Validates: Requirements 21.1**

### Property 30: Cascading Delete Integrity

*For any* job deletion, all associated schedules, daily logs, variation orders, and job members must be automatically deleted.

**Validates: Requirements 22.1, 22.2, 22.3, 22.4**

### Property 31: Comment Edit Time Window

*For any* comment, if the current time is more than 15 minutes after the comment's creation time, the user must not be able to edit the comment (unless they are a Main-Contractor).

**Validates: Requirements 24.3**

### Property 32: Owner Access Guarantee

*For any* job with an assigned owner_id, the owner must have access to view the job regardless of job membership status.

**Validates: Requirements 23.4**

## Error Handling

### Error Categories

The system must handle four categories of errors:

1. **Authentication Errors**
   - Failed login attempts
   - Session expiration
   - Profile fetch failures
   - Token refresh failures

2. **Authorization Errors**
   - Insufficient permissions for actions
   - Access to restricted pages
   - Cross-job data access attempts

3. **Validation Errors**
   - Missing required fields
   - Invalid data formats
   - Out-of-range values
   - Invalid foreign key references

4. **Network Errors**
   - API call failures
   - Timeout errors
   - Connection errors

### Error Handling Patterns

#### Authentication Errors

```typescript
// Profile fetch failure
try {
  const profile = await fetchUserProfile(userId);
  setUser(profile);
} catch (error) {
  setError('Failed to load your profile. Please try again.');
  setShowRetryButton(true);
}

// Retry mechanism
const retryProfileFetch = async () => {
  setError(null);
  setLoading(true);
  try {
    const profile = await fetchUserProfile(userId);
    setUser(profile);
  } catch (error) {
    setError('Failed to load your profile. Please try again.');
  } finally {
    setLoading(false);
  }
};
```

#### Authorization Errors

```typescript
// Page-level protection
if (user?.role !== 'Main-Contractor') {
  return (
    <div className="text-center py-12">
      <h2 className="text-xl font-semibold">Access Denied</h2>
      <p className="text-muted-foreground mt-2">
        You don't have permission to access this page.
      </p>
      <Button onClick={() => navigate('/dashboard')} className="mt-4">
        Return to Dashboard
      </Button>
    </div>
  );
}

// Action-level protection
const handleCreateJob = async () => {
  if (user?.role !== 'Main-Contractor') {
    toast.error('Only Main-Contractors can create jobs');
    return;
  }
  // Proceed with creation
};
```

#### Validation Errors

```typescript
// Form validation
const validateJobForm = (data: JobFormData): Record<string, string> => {
  const errors: Record<string, string> = {};
  
  if (!data.title?.trim()) {
    errors.title = 'Title is required';
  }
  if (!data.client?.trim()) {
    errors.client = 'Client is required';
  }
  if (!data.location?.trim()) {
    errors.location = 'Location is required';
  }
  if (!data.start_date) {
    errors.start_date = 'Start date is required';
  }
  if (!data.end_date) {
    errors.end_date = 'End date is required';
  }
  if (data.start_date && data.end_date && new Date(data.end_date) < new Date(data.start_date)) {
    errors.end_date = 'End date must be after start date';
  }
  
  return errors;
};

// Display validation errors
{errors.title && (
  <p className="text-sm text-destructive mt-1">{errors.title}</p>
)}
```

#### Network Errors

```typescript
// API call with error handling
const fetchJobs = async () => {
  setLoading(true);
  setError(null);
  
  try {
    const { data, error } = await supabase
      .from('jobs')
      .select('*')
      .order('created_at', { ascending: false });
    
    if (error) throw error;
    
    setJobs(data || []);
  } catch (err: any) {
    console.error('Error fetching jobs:', err);
    setError('Unable to load jobs. Please try again.');
  } finally {
    setLoading(false);
  }
};

// Error banner with retry
{error && (
  <div className="border border-destructive/30 bg-destructive/10 text-destructive rounded-lg p-4 flex items-center justify-between">
    <p className="font-medium">{error}</p>
    <Button variant="outline" size="sm" onClick={fetchJobs}>
      Retry
    </Button>
  </div>
)}
```

### Error State Components

#### Empty States

```typescript
// Empty state for lists
<EmptyState
  type="jobs"
  title="No projects found"
  description="Create your first job to get started."
  actionLabel="Create Job"
  onAction={() => navigate('/jobs/create')}
/>

// Empty state for filtered results
<EmptyState
  type="general"
  title="No results found"
  description="Try adjusting your search or filters."
/>
```

#### Loading States

```typescript
// Skeleton loaders (NOT spinners)
<LoadingStates.CardsGrid />  // For job cards
<LoadingStates.Table />      // For tables
<LoadingStates.Dashboard />  // For dashboard
<LoadingStates.Page />       // For full page
```

#### Error Banners

```typescript
// Error banner component
<div className="border border-destructive/30 bg-destructive/10 text-destructive rounded-lg p-4">
  <div className="flex items-start gap-3">
    <AlertCircle size={20} className="flex-shrink-0 mt-0.5" />
    <div className="flex-1">
      <p className="font-medium">{errorTitle}</p>
      <p className="text-sm mt-1">{errorMessage}</p>
    </div>
    {onRetry && (
      <Button variant="outline" size="sm" onClick={onRetry}>
        Retry
      </Button>
    )}
  </div>
</div>
```

### Redirect Strategies

#### Missing Job Context

```typescript
// In job-scoped pages
useEffect(() => {
  if (!jobId) {
    // Redirect to job selection
    navigate('/daily-logs', { replace: true });
  }
}, [jobId, navigate]);
```

#### Invalid Job ID

```typescript
// After job validation
if (!jobExists) {
  toast.error('Job not found or access denied');
  navigate('/daily-logs', { replace: true });
}
```

#### Unauthorized Access

```typescript
// In RoleProtectedRoute
if (!allowedRoles.includes(user?.role)) {
  navigate('/unauthorized', { replace: true });
}
```

## Testing Strategy

### Dual Testing Approach

The system requires both unit testing and property-based testing for comprehensive coverage:

**Unit Tests:**
- Specific examples demonstrating correct behavior
- Edge cases (empty strings, boundary values, null/undefined)
- Error conditions (network failures, validation errors)
- Integration points between components
- UI interactions (button clicks, form submissions, navigation)

**Property-Based Tests:**
- Universal properties that hold for all inputs
- Role-based access control across all roles
- Data filtering and search correctness
- Validation rules across all entities
- State transitions and invariants

### Property-Based Testing Configuration

**Library:** Use `fast-check` for TypeScript/JavaScript property-based testing

**Configuration:**
- Minimum 100 iterations per property test
- Each test must reference its design document property
- Tag format: `// Feature: rnexpro-completion, Property {number}: {property_text}`

**Example Property Test:**

```typescript
import fc from 'fast-check';
import { describe, it, expect } from 'vitest';

describe('Property 3: Job Progress Bounds', () => {
  // Feature: rnexpro-completion, Property 3: For any job, progress must be 0-100
  it('should clamp job progress to 0-100 range', () => {
    fc.assert(
      fc.property(
        fc.record({
          title: fc.string({ minLength: 1 }),
          client: fc.string({ minLength: 1 }),
          location: fc.string({ minLength: 1 }),
          progress: fc.integer({ min: -1000, max: 1000 }),
        }),
        (jobData) => {
          const job = createJob(jobData);
          expect(job.progress).toBeGreaterThanOrEqual(0);
          expect(job.progress).toBeLessThanOrEqual(100);
        }
      ),
      { numRuns: 100 }
    );
  });
});
```

### Unit Testing Patterns

**Component Testing:**

```typescript
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import JobCard from '@/components/JobCard';

describe('JobCard', () => {
  it('should display job details correctly', () => {
    const job = {
      id: '123',
      title: 'Test Project',
      client: 'Test Client',
      location: 'Test Location',
      status: 'in-progress',
      progress: 75,
    };
    
    render(<JobCard job={job} />);
    
    expect(screen.getByText('Test Project')).toBeInTheDocument();
    expect(screen.getByText('Test Client')).toBeInTheDocument();
    expect(screen.getByText('75%')).toBeInTheDocument();
  });
  
  it('should navigate to job detail on click', () => {
    const navigate = vi.fn();
    const job = { id: '123', title: 'Test' };
    
    render(<JobCard job={job} navigate={navigate} />);
    
    fireEvent.click(screen.getByText('View Job'));
    expect(navigate).toHaveBeenCalledWith('/jobs/123');
  });
});
```

**API Integration Testing:**

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import { supabase } from '@/lib/supabase';

describe('Job API', () => {
  beforeEach(async () => {
    // Clean up test data
    await supabase.from('jobs').delete().neq('id', '00000000-0000-0000-0000-000000000000');
  });
  
  it('should create a job with valid data', async () => {
    const jobData = {
      title: 'Test Job',
      client: 'Test Client',
      location: 'Test Location',
      start_date: '2024-01-01',
      end_date: '2024-12-31',
      status: 'pending',
      progress: 0,
    };
    
    const { data, error } = await supabase
      .from('jobs')
      .insert(jobData)
      .select()
      .single();
    
    expect(error).toBeNull();
    expect(data).toMatchObject(jobData);
  });
  
  it('should reject job creation without required fields', async () => {
    const jobData = {
      title: 'Test Job',
      // Missing required fields
    };
    
    const { error } = await supabase
      .from('jobs')
      .insert(jobData);
    
    expect(error).not.toBeNull();
  });
});
```

### Test Coverage Requirements

**Minimum Coverage:**
- Unit tests: 80% code coverage
- Property tests: All 22 correctness properties implemented
- Integration tests: All critical user flows (login, create job, create log, create VO)
- E2E tests: Happy path for each role

**Critical Paths to Test:**
1. Authentication flow (login → dashboard)
2. Job creation flow (Main-Contractor only)
3. Daily log creation flow (Sub-Contractor → SubCon_Log, Coordinator → Client_Log)
4. Variation order workflow (Main-Contractor create → Client review)
5. Role-based data visibility (all roles, all log types)
6. Job-scoped navigation (select job → view data → change job)

## Implementation Notes

### Technology Stack Constraints

- **Frontend:** React 18+ with TypeScript
- **Routing:** React Router v6
- **State Management:** React hooks only (useState, useEffect, useContext)
- **Styling:** Existing Tailwind CSS + shadcn/ui components
- **Backend:** Supabase (PostgreSQL + Auth + RLS)
- **Authentication:** Supabase Auth only
- **Date Handling:** ISO 8601 format consistently
- **IDs:** UUID v4 for all entities

### Database Constraints

- No new tables without DFD mapping
- All job-scoped entities must have job_id foreign key
- RLS policies must enforce role-based access
- Foreign key constraints must be enforced
- No soft deletes (use status fields instead)

### Code Quality Standards

- No console errors in production
- No silent failures (all errors must be surfaced to user)
- No placeholder or mock data
- No undefined or null route parameters
- Consistent error handling patterns
- Skeleton loaders (not spinners)
- Empty states for all lists
- Loading states for all async operations

### Performance Considerations

- Minimize profile refetches (cache per session)
- Debounce search inputs (300ms)
- Paginate large lists (50 items per page)
- Lazy load images and attachments
- Optimize Supabase queries (select only needed fields)
- Use indexes on frequently queried fields (job_id, user_id, date)

### Security Considerations

- All sensitive operations protected by RLS
- Frontend role checks are secondary (RLS is primary)
- No client-side role escalation possible
- Session tokens stored securely (httpOnly cookies)
- File uploads validated (type, size)
- SQL injection prevented (parameterized queries)
- XSS prevented (React escaping)

### Accessibility Considerations

- All interactive elements keyboard accessible
- Proper ARIA labels on form fields
- Focus management on modals and dialogs
- Color contrast meets WCAG AA standards
- Screen reader friendly error messages
- Semantic HTML structure

### Mobile Responsiveness

- Sidebar collapses to hamburger menu on mobile
- Tables scroll horizontally on small screens
- Forms stack vertically on mobile
- Touch-friendly button sizes (min 44x44px)
- Floating action buttons for primary actions
- Bottom navigation for key features

## Deployment Considerations

### Environment Variables

```env
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

### Build Process

```bash
# Install dependencies
pnpm install

# Run tests
pnpm test

# Build for production
pnpm build

# Preview production build
pnpm preview
```

### Production Checklist

- [ ] All environment variables configured
- [ ] Database migrations applied
- [ ] RLS policies enabled and tested
- [ ] All tests passing
- [ ] No console errors
- [ ] Performance metrics acceptable (LCP < 2.5s, FID < 100ms, CLS < 0.1)
- [ ] Accessibility audit passed
- [ ] Security audit passed
- [ ] Mobile responsiveness verified
- [ ] Cross-browser testing completed (Chrome, Firefox, Safari, Edge)

### Monitoring and Logging

- Use Supabase dashboard for database monitoring
- Track authentication errors and failures
- Monitor API response times
- Log critical errors to external service (e.g., Sentry)
- Track user actions for analytics (e.g., job creation, log submission)

### Backup and Recovery

- Supabase automatic backups enabled
- Regular database exports (weekly)
- Disaster recovery plan documented
- Rollback strategy for failed deployments

## Conclusion

This design document provides a comprehensive technical specification for completing the RNEXPRO construction management system. The implementation must strictly follow the DFD, enforce job-centric architecture, implement role-based access control at both UI and database levels, and provide a polished, production-ready user experience.

All correctness properties must be validated through property-based testing, and all critical user flows must be covered by integration tests. The system must handle errors gracefully, provide clear feedback to users, and maintain data integrity through database constraints and RLS policies.
