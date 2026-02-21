# Requirements Document

## Introduction

RNEXPRO is a single-company construction project management system designed to streamline job tracking, daily logging, variation orders, scheduling, and Gantt chart visualization. The system serves four fixed roles with specific permissions and follows a strict job-centric architecture where all data must be associated with a job context. This document specifies the requirements to complete, stabilize, and align the partially-implemented system with its official Data Flow Diagram (DFD) to achieve production readiness.

## Technical Constraints

**Frontend:** React + React Router  
**Backend:** Supabase (Postgres + Auth + RLS)  
**Authentication:** Supabase Auth ONLY (no custom auth)  
**State Management:** React hooks only (no Redux unless already present)  
**Styling:** Existing project styling only (do not redesign UI)  
**Date Handling:** Use ISO 8601 dates consistently  
**UUIDs:** All IDs use UUID v4  
**No New Tables:** No new tables may be introduced without mapping to the DFD

## DFD Authority Rule

The provided Data Flow Diagram (DFD) is the single source of truth for this system. No data flow, table usage, or role permission may be implemented if it does not exist in the DFD. If implementation uncertainty arises, the implementer must ask for clarification rather than assume.

## Mandatory Table Mapping

Every page and feature must explicitly state:
- Which database table(s) it reads from
- Which table(s) it writes to
- Which role is allowed to perform each action
- How job_id is enforced at query and RLS level

Features without clear table mapping are considered incomplete.

## RLS Enforcement Rule

All role-based access must be enforced at the database level using Supabase RLS. Frontend checks are secondary and must never be the only protection. RLS logic must be explained in plain language for each sensitive table.

## Job Context Rule

job_id is treated as a required global context. Switching jobs must refresh all job-scoped data. No component may cache or reuse data from a previous job context. Sidebar navigation must preserve the active job context where applicable.

## No Assumptions Policy

The implementer must not invent:
- Default statuses
- Auto-generated data
- Fake KPIs
- Placeholder values

If data does not exist, the system must show an empty state.

## Edge Case Enforcement

All acceptance criteria must be implemented in actual logic. Redirects, permission blocks, and empty states must be functional, not conceptual. Infinite loading, silent failures, and console errors are considered critical defects.

## Glossary

- **System**: The RNEXPRO construction project management web application
- **Job**: A construction project with associated metadata (client, location, dates, status, progress)
- **Job_Member**: A user explicitly assigned to a job with specific access permissions
- **User_Group**: A company or organization that owns a set of users and jobs (multi-tenancy)
- **Daily_Log**: A time-stamped record of work activities, conditions, and incidents for a specific job
- **Working_Daily_Log**: Internal daily log for team use with full details
- **Final_Daily_Log**: Client-facing daily log version with curated content
- **SubCon_Log**: A daily log created by Sub-Contractors, viewable by Project Coordinators and Main-Contractors
- **Client_Log**: A daily log created by Project Coordinators, viewable by Clients and Main-Contractors
- **Variation_Order**: A formal request for changes to job scope, created by Main-Contractors and reviewed by Clients
- **Change_Order_Item**: A line item within a variation order specifying item, quantity, unit, and rate
- **Schedule**: A calendar-based view of tasks and milestones across jobs
- **Schedule_Event**: A calendar event with type (task, extension, client_update, milestone) and custom color
- **Gantt_Chart**: A timeline visualization of project tasks and dependencies
- **Vendor**: A supplier or subcontractor company with contact information
- **File_Description**: Metadata describing an uploaded file's purpose and content
- **Main_Contractor**: The primary role with full system access and creation privileges
- **Project_Coordinator**: Role responsible for coordinating between Sub-Contractors and Clients
- **Sub_Contractor**: Role responsible for executing work and creating SubCon logs
- **Client**: Role representing the project owner with review and approval privileges
- **Auth_User**: A Supabase authenticated user account
- **User_Profile**: Database record in the users table linked to an Auth_User
- **Job_Context**: The currently selected job that scopes all data operations
- **RLS**: Row Level Security policies in Supabase that enforce data access rules
- **DFD**: Data Flow Diagram defining the official system architecture and data flows

## Requirements

### Requirement 1: Authentication Flow Stabilization

**User Story:** As a user, I want a reliable authentication experience, so that I can access the system without errors or infinite loading states.

#### Acceptance Criteria

1. WHEN a user successfully logs in, THE System SHALL redirect to /dashboard
2. WHEN authentication state changes, THE System SHALL prevent duplicate auth listeners (AbortError)
3. WHEN a session is established, THE System SHALL fetch the user profile exactly once per session
4. WHEN an Auth_User logs in, THE System SHALL ensure a corresponding User_Profile exists in the database
5. IF User_Profile fetch fails, THEN THE System SHALL display an error message and allow retry
6. WHEN a user's session token refreshes, THE System SHALL NOT block the UI with loading states
7. WHEN a user returns to the application, THE System SHALL restore the session without re-fetching the profile unnecessarily

### Requirement 2: Job-Centric Architecture Enforcement

**User Story:** As a system architect, I want all features to require a job context, so that data integrity is maintained according to the DFD.

#### Acceptance Criteria

1. THE System SHALL require a job_id for all data operations on Daily_Logs, Variation_Orders, Schedules, and Gantt_Charts
2. WHEN a user accesses a feature without a job_id, THE System SHALL redirect to a job selection interface
3. THE System SHALL NOT allow creation of Daily_Logs, Variation_Orders, Schedules, or Gantt_Charts without a valid job_id
4. WHEN a job_id is invalid or missing from the URL, THE System SHALL redirect safely to the job selection page
5. THE System SHALL validate job_id existence before loading any job-scoped data

### Requirement 3: Routing Integrity

**User Story:** As a user, I want consistent and predictable URLs, so that I can navigate the system reliably.

#### Acceptance Criteria

1. THE System SHALL use the route pattern /jobs/{job_id} for job detail pages
2. THE System SHALL use the route pattern /daily-logs?job={job_id} for job-scoped daily log timelines
3. THE System SHALL use the route pattern /variation-orders?job={job_id} for job-scoped variation orders
4. THE System SHALL use the route pattern /schedules?job={job_id} for job-scoped schedules
5. WHEN a route parameter is missing, THE System SHALL redirect to an appropriate selection or list page
6. THE System SHALL NOT render pages with undefined or null job_id values

### Requirement 4: Dashboard Implementation

**User Story:** As a user, I want a dashboard with real data and KPIs, so that I can quickly assess system status.

#### Acceptance Criteria

1. THE System SHALL display KPI cards showing: Active Jobs count, Pending Logs count, Total Users count, and Average Job Progress percentage
2. THE System SHALL fetch KPI data from the database in real-time
3. THE System SHALL display a list of recent projects with correct navigation links to job detail pages
4. THE System SHALL display a list of recent daily logs with correct navigation links to log detail pages
5. WHEN no data exists, THE System SHALL display appropriate empty state messages
6. THE System SHALL NOT display placeholder or mock data on the dashboard

### Requirement 5: Job Management

**User Story:** As a Main-Contractor, I want to create and manage jobs, so that I can organize construction projects.

#### Acceptance Criteria

1. WHEN a Main-Contractor creates a job, THE System SHALL require: title, client, location, start_date, end_date
2. THE System SHALL allow Main-Contractors to set job status (pending, active, completed, on-hold)
3. THE System SHALL calculate and display job progress as a percentage (0-100)
4. THE System SHALL display job cards with: name, client, location, status, progress percentage, and due date
5. THE System SHALL provide search functionality to filter jobs by title or client
6. THE System SHALL provide status filter functionality to filter jobs by status
7. WHEN a user clicks a job card, THE System SHALL navigate to the job detail page at /jobs/{job_id}
8. THE System SHALL restrict job creation to Main-Contractor role only

### Requirement 6: Daily Log Management with Role-Based Access

**User Story:** As a user with a specific role, I want to create and view daily logs according to my permissions, so that project activities are properly documented.

#### Acceptance Criteria

1. WHEN a user accesses /daily-logs without a job parameter, THE System SHALL display a job selection interface
2. WHEN a user accesses /daily-logs?job={job_id}, THE System SHALL display a timeline of logs for that job
3. WHEN a Sub-Contractor creates a log, THE System SHALL set log_type to 'subcon_log'
4. WHEN a Project Coordinator creates a log, THE System SHALL set log_type to 'client_log'
5. WHEN a Sub-Contractor views logs, THE System SHALL display only their own SubCon_Logs
6. WHEN a Project Coordinator views logs, THE System SHALL display all SubCon_Logs and Client_Logs for the selected job
7. WHEN a Main-Contractor views logs, THE System SHALL display all log types for the selected job
8. WHEN a Client views logs, THE System SHALL display only Client_Logs for the selected job
9. THE System SHALL prevent Main-Contractors from creating daily logs directly
10. THE System SHALL allow Clients to comment on Client_Logs only
11. THE System SHALL prevent Sub-Contractors from viewing Client_Logs
12. THE System SHALL prevent Clients from viewing SubCon_Logs

### Requirement 7: Variation Order Workflow

**User Story:** As a Main-Contractor or Client, I want to manage variation orders through a structured workflow, so that scope changes are properly tracked and approved.

#### Acceptance Criteria

1. THE System SHALL require a job_id for all variation order operations
2. WHEN a Main-Contractor creates a variation order, THE System SHALL set status to 'pending'
3. THE System SHALL allow Main-Contractors to specify: title, description, and amount for variation orders
4. WHEN a Client views a variation order, THE System SHALL display Accept and Decline action buttons
5. WHEN a Client accepts a variation order, THE System SHALL update status to 'accepted' and record reviewed_by
6. WHEN a Client declines a variation order, THE System SHALL update status to 'declined' and record reviewed_by
7. THE System SHALL allow Clients to add comments when accepting or declining variation orders
8. WHEN a Sub-Contractor or Project Coordinator views variation orders, THE System SHALL display read-only access
9. THE System SHALL display variation order status with visual indicators (pending, accepted, declined)

### Requirement 8: Schedule Management

**User Story:** As a user, I want to view project schedules in a calendar format, so that I can track tasks and milestones.

#### Acceptance Criteria

1. THE System SHALL display schedules in a monthly calendar view
2. THE System SHALL provide navigation controls: Previous Month, Next Month, and Today
3. THE System SHALL provide a project filter dropdown to filter tasks by job
4. THE System SHALL display task bars on the calendar with color coding by status
5. WHEN a non-Main-Contractor views schedules, THE System SHALL display read-only access
6. WHEN a Main-Contractor views schedules, THE System SHALL allow creation and editing of schedule items
7. THE System SHALL require a job_id for all schedule items
8. THE System SHALL display task details when a user clicks on a task bar

### Requirement 9: Gantt Chart Visualization

**User Story:** As a user, I want to view project timelines in a Gantt chart, so that I can understand task dependencies and progress.

#### Acceptance Criteria

1. THE System SHALL display a list of projects with Gantt chart links
2. WHEN a user selects a project, THE System SHALL display a Gantt chart timeline visualization
3. THE System SHALL display task bars with start dates, end dates, and progress indicators
4. THE System SHALL allow Main-Contractors to create and edit Gantt charts
5. THE System SHALL allow all roles to view Gantt charts in read-only mode
6. THE System SHALL store Gantt chart data in the gantt_charts table with job_id reference
7. THE System SHALL display task dependencies as connecting lines between task bars

### Requirement 10: User Management

**User Story:** As a Main-Contractor, I want to manage user accounts and roles, so that I can control system access.

#### Acceptance Criteria

1. THE System SHALL restrict user management access to Main-Contractor role only
2. THE System SHALL display a list of all users with: name, email, and role badge
3. THE System SHALL allow Main-Contractors to edit user roles
4. THE System SHALL restrict role changes to the four fixed roles: Main-Contractor, Project Coordinator, Sub-Contractor, Client
5. THE System SHALL NOT allow deletion of user accounts
6. THE System SHALL prevent role escalation bugs where users can assign themselves higher privileges
7. THE System SHALL display role badges with distinct visual styling for each role

### Requirement 11: Database and RLS Policy Alignment

**User Story:** As a system administrator, I want database policies aligned with the DFD, so that data access is properly controlled.

#### Acceptance Criteria

1. THE System SHALL enforce that all Daily_Logs, Variation_Orders, Schedules, and Gantt_Charts reference a valid job_id
2. THE System SHALL enforce RLS policies that prevent cross-job data leakage
3. THE System SHALL enforce RLS policies that restrict SubCon_Log visibility to Sub-Contractors, Project Coordinators, and Main-Contractors
4. THE System SHALL enforce RLS policies that restrict Client_Log visibility to Clients, Project Coordinators, and Main-Contractors
5. THE System SHALL enforce RLS policies that allow only Main-Contractors to create jobs
6. THE System SHALL enforce RLS policies that allow only Main-Contractors to create variation orders
7. THE System SHALL enforce RLS policies that allow only Clients to accept or decline variation orders
8. THE System SHALL enforce foreign key constraints on all job_id references

### Requirement 12: User Experience and Quality

**User Story:** As a user, I want a polished and responsive interface, so that I can work efficiently on any device.

#### Acceptance Criteria

1. THE System SHALL display skeleton loaders during data fetching operations
2. THE System SHALL NOT display spinner loaders
3. THE System SHALL display empty state messages when no data exists for any list or table
4. THE System SHALL display a consistent sidebar with navigation items: Dashboard, Schedules, Gantt Chart, Projects, Daily Log, Variation Order, User Management, Logout
5. THE System SHALL display company name (RNEXPRO) in the sidebar header
6. THE System SHALL display the current user's name and role in the sidebar
7. THE System SHALL be responsive and functional on mobile devices
8. THE System SHALL NOT log errors to the browser console in production mode
9. THE System SHALL NOT fail silently when errors occur
10. THE System SHALL display error banners with actionable messages when API calls fail

### Requirement 13: Error Handling and Resilience

**User Story:** As a user, I want clear error messages and safe fallbacks, so that I understand what went wrong and how to proceed.

#### Acceptance Criteria

1. IF a job_id is missing from a route, THEN THE System SHALL redirect to the job selection page
2. IF an API call fails, THEN THE System SHALL display an error banner with the error message
3. IF no data is returned from an API call, THEN THE System SHALL display an empty state message
4. THE System SHALL NOT display infinite loading states
5. THE System SHALL NOT fail silently without user notification
6. WHEN a user lacks permission for an action, THE System SHALL display a permission denied message
7. WHEN a network error occurs, THE System SHALL display a retry button

### Requirement 14: Production Readiness

**User Story:** As a system owner, I want a production-ready system, so that it can be deployed to real users.

#### Acceptance Criteria

1. THE System SHALL NOT contain placeholder content in any page
2. THE System SHALL NOT have undefined or broken routes
3. THE System SHALL respect role permissions on all pages and actions
4. THE System SHALL follow the DFD strictly for all data flows
5. THE System SHALL have all pages connected and navigable
6. THE System SHALL have consistent styling and branding throughout
7. THE System SHALL load all pages without console errors
8. THE System SHALL handle edge cases gracefully (empty data, missing parameters, invalid IDs)

### Requirement 15: Group-Based Multi-Tenancy

**User Story:** As a system administrator, I want to support multiple companies using the same system, so that each company's data is isolated from others.

#### Acceptance Criteria

1. THE System SHALL store a group_id for each user representing their company
2. THE System SHALL store a group_id for each job representing the owning company
3. THE System SHALL filter all queries by the current user's group_id
4. THE System SHALL prevent users from accessing data belonging to other groups
5. THE System SHALL include group_id in session management
6. THE System SHALL enforce group isolation at the RLS policy level
7. WHEN a user creates a job, THE System SHALL automatically set the job's group_id to the user's group_id

### Requirement 16: Enhanced Daily Log Features

**User Story:** As a project coordinator, I want enhanced daily log capabilities, so that I can track work scope and manage client-facing versions.

#### Acceptance Criteria

1. THE System SHALL support scope tracking with multi-select categories (0: Excavation, 1: Concrete, 2: Framing, 3: MEP, 4: Finishes, 5: Landscaping, 6: Other)
2. WHEN scope category 6 (Other) is selected, THE System SHALL require an other_scope text field
3. THE System SHALL track which users have viewed each daily log
4. THE System SHALL support file descriptions for each attachment
5. THE System SHALL support two versions of daily logs: Working (internal) and Final (client-facing)
6. WHEN a working log is finalized, THE System SHALL create a Final_Daily_Log version
7. THE System SHALL allow Project Coordinators to curate which content appears in Final_Daily_Logs

### Requirement 17: Schedule Enhancements

**User Story:** As a Main-Contractor, I want enhanced schedule features, so that I can better visualize and manage project timelines.

#### Acceptance Criteria

1. THE System SHALL support custom background colors for each job's schedule events
2. THE System SHALL store a bgColor field for each job
3. THE System SHALL support event types: task, extension, client_update, milestone
4. THE System SHALL display schedule events with their job's custom color
5. THE System SHALL support drag-to-update functionality for schedule events
6. THE System SHALL support XML export for Microsoft Project integration
7. WHEN exporting to XML, THE System SHALL format data according to Microsoft Project schema

### Requirement 18: Change Order Line Items

**User Story:** As a Main-Contractor, I want to track line items within variation orders, so that I can provide detailed cost breakdowns.

#### Acceptance Criteria

1. THE System SHALL support a changeorder_item table for line item tracking
2. THE System SHALL require item, qty, unit, and rate fields for each line item
3. THE System SHALL calculate line item totals as qty * rate
4. THE System SHALL calculate variation order totals as the sum of all line item totals
5. THE System SHALL enforce transactional integrity when creating/updating line items
6. THE System SHALL support PDF generation for variation orders with line items
7. WHEN generating PDFs, THE System SHALL include all line items with calculated totals

### Requirement 19: File Management System

**User Story:** As a user, I want a structured file management system, so that I can organize and describe project files.

#### Acceptance Criteria

1. THE System SHALL use naming convention FP{job_id}_{filename} for job files
2. THE System SHALL use naming convention FDL{dailylog_id}_{description_id}_{filename} for daily log files
3. THE System SHALL support file descriptions for all uploaded files
4. THE System SHALL store file descriptions in a separate file_descriptions table
5. THE System SHALL integrate with Dropzone.js for file uploads
6. THE System SHALL validate file types and sizes before upload
7. THE System SHALL display file descriptions alongside file links

### Requirement 20: Vendor Management

**User Story:** As a Main-Contractor, I want to manage vendor information, so that I can track suppliers and subcontractors.

#### Acceptance Criteria

1. THE System SHALL provide a vendor table for supplier management
2. THE System SHALL require vendor name, contact person, email, and phone fields
3. THE System SHALL allow Main-Contractors to create, update, and delete vendors
4. THE System SHALL allow all roles to view vendors
5. THE System SHALL support searching vendors by name or contact person
6. THE System SHALL display vendor information in a list view with search and filter

### Requirement 21: Security Enhancements

**User Story:** As a system administrator, I want enhanced security measures, so that user data and system integrity are protected.

#### Acceptance Criteria

1. THE System SHALL hash all passwords using bcrypt with minimum 10 salt rounds
2. THE System SHALL implement CSRF protection on all state-changing operations
3. THE System SHALL use parameterized queries for all database operations to prevent SQL injection
4. THE System SHALL validate file uploads for type, size, and content
5. THE System SHALL sanitize all user input before storage
6. THE System SHALL implement rate limiting on authentication endpoints
7. THE System SHALL log all security-relevant events (failed logins, permission denials)

### Requirement 22: Cascading Operations

**User Story:** As a Main-Contractor, I want cascading delete operations, so that removing a job cleans up all related data.

#### Acceptance Criteria

1. WHEN a job is deleted, THE System SHALL automatically delete all associated schedules
2. WHEN a job is deleted, THE System SHALL automatically delete all associated daily logs
3. WHEN a job is deleted, THE System SHALL automatically delete all associated variation orders
4. WHEN a job is deleted, THE System SHALL automatically delete all associated job members
5. THE System SHALL enforce cascading deletes at the database level using foreign key constraints
6. THE System SHALL display a confirmation dialog before deleting jobs, warning about cascading effects

### Requirement 23: Owner Assignment

**User Story:** As a Main-Contractor, I want to assign job owners separately from internal users, so that I can distinguish between client contacts and team members.

#### Acceptance Criteria

1. THE System SHALL support an owner_id field on jobs referencing a user with Client role
2. THE System SHALL allow Main-Contractors to assign job owners
3. THE System SHALL display the job owner prominently on job detail pages
4. THE System SHALL allow job owners to access their assigned jobs regardless of job membership
5. THE System SHALL distinguish between owner assignment and team member assignment in the UI

### Requirement 24: Comment System for Daily Logs

**User Story:** As a user, I want to comment on daily logs, so that I can provide feedback and ask questions.

#### Acceptance Criteria

1. THE System SHALL support threaded comments on daily logs
2. THE System SHALL display commenter name, role, and timestamp for each comment
3. THE System SHALL allow users to edit their own comments within 15 minutes of posting
4. THE System SHALL allow users to delete their own comments
5. THE System SHALL allow Main-Contractors to delete any comment
6. THE System SHALL send notifications to log creators when comments are added
7. THE System SHALL respect log visibility rules for comment access
