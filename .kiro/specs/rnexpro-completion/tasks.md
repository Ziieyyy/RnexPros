# Implementation Plan: RNEXPRO System Completion

## Overview

This implementation plan breaks down the completion of the RNEXPRO construction management system into discrete, actionable tasks. The system is built with React, TypeScript, React Router, and Supabase. The implementation follows a job-centric architecture with strict role-based access control enforced at both UI and database levels.

The plan focuses on:
1. Stabilizing authentication flow
2. Enforcing job-centric architecture
3. Completing partially-implemented pages
4. Implementing missing features
5. Adding comprehensive error handling
6. Ensuring production readiness

## Tasks

- [x] 1. Stabilize Authentication System
  - [x] 1.1 Fix AuthContext to prevent duplicate listeners and optimize profile fetching
    - Implement ref tracking for last processed user ID
    - Skip profile refetch on TOKEN_REFRESHED events if user hasn't changed
    - Add retry mechanism for failed profile fetches
    - Ensure profile is fetched exactly once per session
    - _Requirements: 1.2, 1.3, 1.4, 1.6, 1.7_
  
  - [x] 1.2 Write property test for auth user profile existence
    - **Property 1: Auth User Profile Existence**
    - **Validates: Requirements 1.4**
  
  - [x] 1.3 Fix login redirect to /dashboard
    - Add explicit navigate('/dashboard', { replace: true }) after successful login
    - Test redirect behavior
    - _Requirements: 1.1_
  
  - [x] 1.4 Write unit tests for authentication error handling
    - Test profile fetch failure with retry
    - Test session restoration
    - Test duplicate listener prevention
    - _Requirements: 1.2, 1.5, 1.7_

- [x] 2. Implement Job Context Validation System
  - [x] 2.1 Create JobContextValidator component
    - Implement component that validates job_id from URL parameters
    - Add job existence and access validation
    - Show job selection interface when job_id is missing
    - Show error banner when job_id is invalid
    - Display loading state during validation
    - _Requirements: 2.2, 2.4, 2.5_
  
  - [x] 2.2 Write property test for job-scoped entity integrity
    - **Property 2: Job-Scoped Entity Integrity**
    - **Validates: Requirements 2.1, 2.3, 2.5, 7.1, 8.7, 9.6, 11.1, 11.8**
  
  - [x] 2.3 Write property test for page rendering without job context
    - **Property 3: Page Rendering Without Job Context**
    - **Validates: Requirements 3.6**
  
  - [x] 2.4 Create JobSelectionInterface component
    - Display list of active jobs with search functionality
    - Handle job selection and set job_id parameter
    - Show empty state when no jobs exist
    - _Requirements: 2.2_
  
  - [x] 2.5 Write unit tests for job context validation
    - Test missing job_id redirect
    - Test invalid job_id error handling
    - Test valid job_id success path
    - _Requirements: 2.2, 2.4, 2.5_

- [x] 3. Complete Dashboard Implementation
  - [x] 3.1 Implement real-time KPI data fetching
    - Fetch active jobs count from database
    - Fetch pending daily logs count
    - Fetch total users count
    - Calculate average job progress
    - Handle empty data gracefully
    - _Requirements: 4.1, 4.2, 4.5_
  
  - [x] 3.2 Implement recent projects list with correct navigation
    - Fetch recent projects from jobs table
    - Display job cards with all required fields
    - Add click handlers to navigate to /jobs/{job_id}
    - Show empty state when no projects exist
    - _Requirements: 4.3, 4.5_
  
  - [x] 3.3 Implement recent daily logs list with correct navigation
    - Fetch recent logs with job and user joins
    - Display log cards with all required fields
    - Add click handlers to navigate to log detail pages
    - Show empty state when no logs exist
    - _Requirements: 4.4, 4.5_
  
  - [x] 3.4 Write unit tests for dashboard data display
    - Test KPI calculations
    - Test empty states
    - Test navigation links
    - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_

- [x] 4. Checkpoint - Ensure authentication and dashboard work correctly
  - Ensure all tests pass, ask the user if questions arise.

- [x] 5. Complete Job Management Features
  - [x] 5.1 Implement job creation form with validation
    - Create form with all required fields (title, client, location, start_date, end_date)
    - Add validation for required fields
    - Validate end_date is after start_date
    - Validate progress is 0-100
    - Restrict access to Main-Contractor role only
    - _Requirements: 5.1, 5.2, 5.8_
  
  - [x] 5.2 Write property test for required job fields validation
    - **Property 7: Required Job Fields Validation**
    - **Validates: Requirements 5.1**
  
  - [x] 5.3 Write property test for job creation role restriction
    - **Property 8: Job Creation Role Restriction**
    - **Validates: Requirements 5.8, 11.5**
  
  - [x] 5.4 Write property test for job progress bounds
    - **Property 4: Job Progress Bounds**
    - **Validates: Requirements 5.3**
  
  - [x] 5.5 Implement job search functionality
    - Add search input with debouncing (300ms)
    - Filter jobs by title or client (case-insensitive)
    - Update displayed jobs in real-time
    - _Requirements: 5.5_
  
  - [x] 5.6 Write property test for job search correctness
    - **Property 5: Job Search Correctness**
    - **Validates: Requirements 5.5**
  
  - [x] 5.7 Implement job status filter
    - Add status filter dropdown (all, pending, active, completed, on-hold)
    - Filter jobs by selected status
    - Update displayed jobs in real-time
    - _Requirements: 5.6_
  
  - [x] 5.8 Write property test for job status filter correctness
    - **Property 6: Job Status Filter Correctness**
    - **Validates: Requirements 5.6**
  
  - [x] 5.9 Implement job detail page
    - Display full job details with progress indicator
    - List recent daily logs for the job
    - List variation orders for the job
    - Add quick action buttons (Add Daily Log, Create VO) with role checks
    - Add edit functionality for Main-Contractor
    - _Requirements: 5.4, 5.7_
  
  - [x] 5.10 Write unit tests for job management features
    - Test form validation errors
    - Test search and filter combinations
    - Test role-based access to create/edit
    - _Requirements: 5.1, 5.5, 5.6, 5.8_

- [x] 6. Checkpoint - Ensure job management features work correctly
  - Ensure all tests pass, ask the user if questions arise.

- [x] 7. Complete Daily Log Management
  - [x] 7.1 Wrap DailyLogsPage with JobContextValidator
    - Add JobContextValidator to show job selection when job_id is missing
    - Display job-scoped timeline when job_id is present
    - Add "Change Job" button to return to selection
    - _Requirements: 6.1, 6.2_
  
  - [x] 7.2 Implement role-based log filtering
    - Filter logs based on user role and log_type
    - Sub-Contractor: Show only own SubCon_Logs
    - Project Coordinator: Show all SubCon_Logs and Client_Logs
    - Main-Contractor: Show all logs
    - Client: Show only Client_Logs
    - _Requirements: 6.5, 6.6, 6.7, 6.8, 6.11, 6.12_
  
  - [x] 7.3 Write property test for log type assignment by role
    - **Property 9: Log Type Assignment by Role**
    - **Validates: Requirements 6.3, 6.4**
  
  - [x] 7.4 Write property test for role-based log visibility
    - **Property 10: Role-Based Log Visibility**
    - **Validates: Requirements 6.5, 6.6, 6.7, 6.8, 6.11, 6.12, 11.3, 11.4**
  
  - [x] 7.5 Write property test for Main-Contractor log creation restriction
    - **Property 11: Main-Contractor Log Creation Restriction**
    - **Validates: Requirements 6.9**
  
  - [x] 7.6 Implement Add Daily Log page
    - Create form with all required fields (date, summary, etc.)
    - Auto-set log_type based on user role (Sub-Contractor → subcon_log, Coordinator → client_log)
    - Validate job_id exists before allowing creation
    - Implement photo upload to Supabase Storage
    - Store photo URLs in log_attachments table
    - Redirect to daily logs timeline after creation
    - Block Main-Contractors from creating logs
    - _Requirements: 6.3, 6.4, 6.9_
  
  - [x] 7.7 Implement Daily Log Detail page
    - Display full log details with all fields
    - Show all attachments (photos) with lightbox
    - Display comments thread
    - Implement add comment functionality with role-based permissions
    - Client: Can comment on Client_Logs only
    - Project Coordinator and Main-Contractor: Can comment on all logs
    - Sub-Contractor: Can comment on own SubCon_Logs
    - _Requirements: 6.10_
  
  - [x] 7.8 Write property test for client comment restriction
    - **Property 12: Client Comment Restriction**
    - **Validates: Requirements 6.10**
  
  - [x] 7.9 Write unit tests for daily log features
    - Test log creation form validation
    - Test photo upload
    - Test comment permissions
    - Test role-based filtering
    - _Requirements: 6.3, 6.4, 6.5, 6.6, 6.7, 6.8, 6.9, 6.10, 6.11, 6.12_

- [x] 8. Checkpoint - Ensure daily log features work correctly
  - Ensure all tests pass, ask the user if questions arise.

- [x] 9. Complete Variation Order Management
  - [x] 9.1 Wrap VariationOrderPage with JobContextValidator
    - Add JobContextValidator to show job selection when job_id is missing
    - Display job-scoped VO list when job_id is present
    - Add "Change Job" button to return to selection
    - _Requirements: 7.1_
  
  - [x] 9.2 Implement variation order list display
    - Fetch all variation orders for selected job
    - Display VO cards with title, description, amount, status, requested_by, reviewed_by
    - Add status badges with colors (pending: yellow, accepted: green, declined: red)
    - _Requirements: 7.9_
  
  - [x] 9.3 Implement variation order creation form
    - Create form with required fields (title, description, amount)
    - Validate amount > 0
    - Auto-set requested_by to current user and status to 'pending'
    - Restrict access to Main-Contractor role only
    - _Requirements: 7.2, 7.3_
  
  - [x] 9.4 Write property test for variation order initial status
    - **Property 13: Variation Order Initial Status**
    - **Validates: Requirements 7.2**
  
  - [x] 9.5 Write property test for variation order creation role restriction
    - **Property 15: Variation Order Creation Role Restriction**
    - **Validates: Requirements 11.6**
  
  - [x] 9.6 Implement variation order review workflow
    - Add Accept/Decline buttons for Clients on pending VOs
    - Show confirmation modal before accepting/declining
    - Update status and set reviewed_by on review
    - Allow Clients to add comments when reviewing
    - Restrict review actions to Client role only
    - _Requirements: 7.4, 7.5, 7.6, 7.7_
  
  - [x] 9.7 Write property test for variation order status transition
    - **Property 14: Variation Order Status Transition**
    - **Validates: Requirements 7.5, 7.6**
  
  - [x] 9.8 Write property test for variation order review role restriction
    - **Property 16: Variation Order Review Role Restriction**
    - **Validates: Requirements 11.7**
  
  - [x] 9.9 Implement read-only view for Sub-Contractors and Project Coordinators
    - Display VOs without action buttons for these roles
    - Show status and review information
    - _Requirements: 7.8_
  
  - [x] 9.10 Write unit tests for variation order features
    - Test creation form validation
    - Test review workflow
    - Test role-based access to actions
    - _Requirements: 7.1, 7.2, 7.3, 7.4, 7.5, 7.6, 7.7, 7.8, 7.9_

- [x] 10. Checkpoint - Ensure variation order features work correctly
  - Ensure all tests pass, ask the user if questions arise.

- [x] 11. Implement Schedule Management
  - [x] 11.1 Wrap SchedulePage with JobContextValidator
    - Add JobContextValidator to show job selection when job_id is missing
    - Display job-scoped calendar when job_id is present
    - _Requirements: 8.7_
  
  - [x] 11.2 Implement monthly calendar view
    - Display calendar grid with days of the month
    - Add navigation controls (Previous Month, Next Month, Today)
    - Highlight current day
    - _Requirements: 8.1, 8.2_
  
  - [x] 11.3 Implement project filter dropdown
    - Add dropdown to filter tasks by job
    - Update displayed tasks when filter changes
    - _Requirements: 8.3_
  
  - [x] 11.4 Display task bars on calendar
    - Fetch schedule items for selected job
    - Render task bars with color coding by status
    - Position bars on correct dates
    - Handle multi-day tasks spanning multiple cells
    - _Requirements: 8.4_
  
  - [x] 11.5 Implement task detail modal
    - Show task details when user clicks on a task bar
    - Display name, dates, status, and description
    - _Requirements: 8.8_
  
  - [x] 11.6 Implement schedule item creation and editing for Main-Contractors
    - Add "Create Task" button for Main-Contractors
    - Create form with required fields (name, job_id, start_date, end_date, status)
    - Add edit functionality for existing tasks
    - Restrict to Main-Contractor role only
    - _Requirements: 8.6, 8.7_
  
  - [x] 11.7 Implement read-only view for non-Main-Contractors
    - Hide create/edit buttons for other roles
    - Display tasks in view-only mode
    - _Requirements: 8.5_
  
  - [x] 11.8 Write unit tests for schedule features
    - Test calendar navigation
    - Test task filtering
    - Test role-based access to create/edit
    - _Requirements: 8.1, 8.2, 8.3, 8.4, 8.5, 8.6, 8.7, 8.8_

- [x] 12. Implement Gantt Chart Management
  - [x] 12.1 Implement Gantt Chart list page
    - Display list of projects with Gantt chart links
    - Add search functionality
    - Show empty state when no Gantt charts exist
    - _Requirements: 9.1_
  
  - [x] 12.2 Implement Project Gantt page
    - Fetch Gantt chart data for selected project
    - Display timeline visualization with task bars
    - Show task names, start dates, end dates, and progress
    - Render dependency lines between tasks
    - _Requirements: 9.2, 9.3, 9.7_
  
  - [x] 12.3 Implement Gantt chart creation and editing for Main-Contractors
    - Add "Create Gantt Chart" button for Main-Contractors
    - Create form to add tasks with dependencies
    - Add edit functionality for existing charts
    - Store data in gantt_charts table with job_id reference
    - Restrict to Main-Contractor role only
    - _Requirements: 9.4, 9.6_
  
  - [x] 12.4 Implement read-only view for non-Main-Contractors
    - Hide create/edit buttons for other roles
    - Display Gantt charts in view-only mode
    - _Requirements: 9.5_
  
  - [x] 12.5 Write unit tests for Gantt chart features
    - Test chart rendering
    - Test dependency visualization
    - Test role-based access to create/edit
    - _Requirements: 9.1, 9.2, 9.3, 9.4, 9.5, 9.6, 9.7_

- [x] 13. Checkpoint - Ensure schedule and Gantt chart features work correctly
  - Ensure all tests pass, ask the user if questions arise.

- [x] 14. Implement User Management
  - [x] 14.1 Create User Management page with role restriction
    - Restrict access to Main-Contractor role only
    - Display access denied message for other roles
    - _Requirements: 10.1_
  
  - [x] 14.2 Write property test for user management access restriction
    - **Property 17: User Management Access Restriction**
    - **Validates: Requirements 10.1**
  
  - [x] 14.3 Implement user list display
    - Fetch all users from users table
    - Display user cards with name, email, and role badge
    - Add distinct colors for role badges (Main-Contractor: red, Coordinator: blue, Sub-Contractor: green, Client: purple)
    - _Requirements: 10.2, 10.7_
  
  - [x] 14.4 Implement edit role functionality
    - Add "Edit Role" button on each user card
    - Create modal with role dropdown (4 fixed roles only)
    - Validate role selection
    - Prevent users from changing their own role
    - Update user role in database
    - _Requirements: 10.3, 10.4, 10.6_
  
  - [x] 14.5 Write property test for role value restriction
    - **Property 18: Role Value Restriction**
    - **Validates: Requirements 10.4**
  
  - [x] 14.6 Write property test for self-role-change prevention
    - **Property 19: Self-Role-Change Prevention**
    - **Validates: Requirements 10.6**
  
  - [x] 14.5 Ensure no delete user functionality
    - Verify no delete buttons exist
    - Ensure database constraints prevent deletion
    - _Requirements: 10.5_
  
  - [x] 14.7 Write unit tests for user management features
    - Test role editing
    - Test self-role-change prevention
    - Test access restriction
    - _Requirements: 10.1, 10.2, 10.3, 10.4, 10.5, 10.6, 10.7_

- [x] 15. Implement Comprehensive Error Handling
  - [x] 15.1 Implement error handling for missing job_id
    - Add redirect to job selection when job_id is missing
    - Display clear message to user
    - _Requirements: 13.1_
  
  - [x] 15.2 Implement error handling for API failures
    - Add error banners with error messages
    - Add retry buttons for failed API calls
    - Ensure no silent failures
    - _Requirements: 13.2, 13.5_
  
  - [x] 15.3 Implement empty state handling
    - Add empty state messages for all lists and tables
    - Display appropriate messages when no data exists
    - _Requirements: 13.3_
  
  - [x] 15.4 Prevent infinite loading states
    - Add timeout handling for all async operations
    - Display error message after timeout
    - _Requirements: 13.4_
  
  - [x] 15.5 Implement permission denied handling
    - Display permission denied messages for unauthorized actions
    - Add redirect to appropriate pages
    - _Requirements: 13.6_
  
  - [x] 15.6 Implement network error handling
    - Display network error messages
    - Add retry buttons for network failures
    - _Requirements: 13.7_
  
  - [x] 15.7 Write property test for edge case handling
    - **Property 22: Edge Case Handling**
    - **Validates: Requirements 14.8**
  
  - [x] 15.8 Write unit tests for error handling
    - Test missing job_id redirect
    - Test API failure error display
    - Test empty state display
    - Test permission denied handling
    - _Requirements: 13.1, 13.2, 13.3, 13.4, 13.5, 13.6, 13.7_

- [x] 16. Implement RLS Policy Validation
  - [x] 16.1 Write property test for job-scoped data isolation
    - **Property 20: Job-Scoped Data Isolation**
    - **Validates: Requirements 11.2**
  
  - [x] 16.2 Write integration tests for RLS policies
    - Test cross-job data leakage prevention
    - Test SubCon_Log visibility restrictions
    - Test Client_Log visibility restrictions
    - Test job creation restrictions
    - Test variation order creation restrictions
    - Test variation order review restrictions
    - Test foreign key constraints
    - _Requirements: 11.1, 11.2, 11.3, 11.4, 11.5, 11.6, 11.7, 11.8_

- [x] 17. Implement UI/UX Polish
  - [x] 17.1 Replace all spinner loaders with skeleton loaders
    - Identify all loading states
    - Replace with appropriate skeleton components
    - _Requirements: 12.1, 12.2_
  
  - [x] 17.2 Ensure all empty states are implemented
    - Audit all lists and tables
    - Add empty state messages where missing
    - _Requirements: 12.3_
  
  - [x] 17.3 Verify sidebar navigation consistency
    - Ensure all navigation items are present (Dashboard, Schedules, Gantt Chart, Projects, Daily Log, Variation Order, User Management, Logout)
    - Display company name (RNEXPRO) in header
    - Display current user name and role
    - _Requirements: 12.4, 12.5, 12.6_
  
  - [x] 17.4 Test mobile responsiveness
    - Test all pages on mobile devices
    - Ensure sidebar collapses to hamburger menu
    - Ensure tables scroll horizontally
    - Ensure forms stack vertically
    - Verify touch-friendly button sizes
    - _Requirements: 12.7_
  
  - [x] 17.5 Eliminate console errors
    - Audit all pages for console errors
    - Fix all errors and warnings
    - _Requirements: 12.8_
  
  - [x] 17.6 Implement error banners for API failures
    - Add error banner component
    - Display actionable error messages
    - Add retry functionality
    - _Requirements: 12.9, 12.10_
  
  - [x] 17.7 Write unit tests for UI components
    - Test skeleton loaders
    - Test empty states
    - Test error banners
    - Test sidebar navigation
    - _Requirements: 12.1, 12.2, 12.3, 12.4, 12.5, 12.6, 12.9, 12.10_

- [x] 18. Checkpoint - Ensure error handling and UI polish are complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 19. Production Readiness Verification
  - [x] 19.1 Remove all placeholder content
    - Audit all pages for placeholder text or mock data
    - Replace with real data or empty states
    - _Requirements: 14.1_
  
  - [x] 19.2 Verify all routes are defined and functional
    - Test all route paths
    - Ensure no undefined or broken routes
    - _Requirements: 14.2_
  
  - [x] 19.3 Verify role permissions on all pages and actions
    - Test each role's access to each page
    - Test each role's ability to perform each action
    - Ensure RLS policies are enforced
    - _Requirements: 14.3_
  
  - [x] 19.4 Write property test for role-based page access
    - **Property 21: Role-Based Page Access**
    - **Validates: Requirements 14.3**
  
  - [x] 19.5 Verify DFD compliance
    - Review all data flows against DFD
    - Ensure no unauthorized data flows exist
    - _Requirements: 14.4_
  
  - [x] 19.6 Verify all pages are connected and navigable
    - Test navigation between all pages
    - Ensure no dead ends or broken links
    - _Requirements: 14.5_
  
  - [x] 19.7 Verify consistent styling and branding
    - Audit all pages for styling consistency
    - Ensure RNEXPRO branding is consistent
    - _Requirements: 14.6_
  
  - [x] 19.8 Verify no console errors on any page
    - Load each page and check console
    - Fix any remaining errors
    - _Requirements: 14.7_
  
  - [x] 19.9 Verify edge case handling
    - Test empty data scenarios
    - Test missing parameters
    - Test invalid IDs
    - Ensure graceful handling
    - _Requirements: 14.8_
  
  - [x] 19.10 Write integration tests for critical user flows
    - Test authentication flow (login → dashboard)
    - Test job creation flow
    - Test daily log creation flow
    - Test variation order workflow
    - Test role-based data visibility
    - Test job-scoped navigation
    - _Requirements: 14.1, 14.2, 14.3, 14.4, 14.5, 14.6, 14.7, 14.8_

- [x] 20. Final Checkpoint - Production readiness verification complete
  - Ensure all tests pass, ask the user if questions arise.

- [x] 21. Implement Group-Based Multi-Tenancy
  - [x] 21.1 Create user_group table and update users table with group_id
    - Add migration script for user_group table
    - Add group_id column to users table
    - Add group_id column to jobs table
    - Add group_id column to vendor table
    - Create indexes on group_id columns
    - _Requirements: 15.1, 15.2_
  
  - [x] 21.2 Update RLS policies for group isolation
    - Update all table RLS policies to filter by group_id
    - Ensure users can only access data in their group
    - Add trigger to auto-set group_id on data creation
    - _Requirements: 15.3, 15.4, 15.6_
  
  - [x] 21.3 Write property test for group data isolation
    - **Property 23: Group Data Isolation**
    - **Validates: Requirements 15.4, 15.6**
  
  - [x] 21.4 Update AuthContext to include group_id in session
    - Fetch user's group_id on login
    - Store group_id in session state
    - Pass group_id to all data queries
    - _Requirements: 15.5_
  
  - [x] 21.5 Write unit tests for multi-tenancy
    - Test group isolation in queries
    - Test auto-set group_id on creation
    - Test cross-group access denial
    - _Requirements: 15.1, 15.2, 15.3, 15.4, 15.5, 15.6, 15.7_

- [ ] 22. Implement Enhanced Daily Log Features
  - [x] 22.1 Add scope tracking fields to daily_logs table
    - Add scope INTEGER[] column
    - Add other_scope TEXT column
    - Add viewed_by UUID[] column
    - Add is_final BOOLEAN column
    - Add parent_log_id UUID column
    - Create migration script
    - _Requirements: 16.1, 16.2, 16.3, 16.5_
  
  - [x] 22.2 Implement scope selection UI with multi-select
    - Create scope category checkboxes (0-6)
    - Show other_scope text field when category 6 selected
    - Validate other_scope is filled when category 6 selected
    - _Requirements: 16.1, 16.2_
  
  - [x] 22.3 Write property test for scope category validation
    - **Property 24: Scope Category Validation**
    - **Validates: Requirements 16.2**
  
  - [x] 22.4 Implement view tracking functionality
    - Track user views in viewed_by array
    - Display list of users who viewed the log
    - Update viewed_by on log detail page load
    - _Requirements: 16.3_
  
  - [x] 22.5 Create file_descriptions table and update log_attachments
    - Add file_descriptions table
    - Add file_description_id to log_attachments
    - Add file_name column to log_attachments
    - Create migration script
    - _Requirements: 16.4_
  
  - [x] 22.6 Implement file description UI
    - Add description input field to file upload
    - Display descriptions alongside file links
    - Allow editing descriptions
    - _Requirements: 16.4, 19.7_
  
  - [x] 22.7 Implement Working vs Final log workflow
    - Add "Create Final Version" button for Project Coordinators
    - Create Final log from Working log with curated content
    - Link Final to Working via parent_log_id
    - Display both versions with clear labels
    - _Requirements: 16.5, 16.6, 16.7_
  
  - [ ] 22.8 Write unit tests for enhanced daily log features
    - Test scope validation
    - Test view tracking
    - Test file descriptions
    - Test Working/Final workflow
    - _Requirements: 16.1, 16.2, 16.3, 16.4, 16.5, 16.6, 16.7_

- [ ] 23. Implement Schedule Enhancements
  - [ ] 23.1 Add bgColor field to jobs table
    - Add bgColor VARCHAR(7) column to jobs
    - Set default color for existing jobs
    - Create migration script
    - _Requirements: 17.1, 17.2_
  
  - [ ] 23.2 Add event_type field to schedules table
    - Add event_type VARCHAR(50) column
    - Add job_id foreign key to schedules
    - Update existing schedules with default type
    - Create migration script
    - _Requirements: 17.3_
  
  - [ ] 23.3 Implement color picker for job creation/editing
    - Add color picker component to job form
    - Store selected color in bgColor field
    - Display color preview
    - _Requirements: 17.1, 17.2_
  
  - [ ] 23.4 Update schedule rendering to use job colors
    - Fetch job bgColor for each schedule event
    - Apply bgColor to event rendering
    - Add event type icons
    - _Requirements: 17.4_
  
  - [ ] 23.5 Implement drag-to-update functionality
    - Add drag handlers to schedule events
    - Update start_date and end_date on drop
    - Show visual feedback during drag
    - _Requirements: 17.5_
  
  - [ ] 23.6 Implement XML export for Microsoft Project
    - Create XML generation function
    - Format data according to MS Project schema
    - Add "Export to XML" button
    - Download generated XML file
    - _Requirements: 17.6, 17.7_
  
  - [ ] 23.7 Write unit tests for schedule enhancements
    - Test color rendering
    - Test event type display
    - Test drag-to-update
    - Test XML export format
    - _Requirements: 17.1, 17.2, 17.3, 17.4, 17.5, 17.6, 17.7_

- [ ] 24. Implement Change Order Line Items
  - [ ] 24.1 Create changeorder_item table
    - Add changeorder_item table with fields: item, qty, unit, rate, total
    - Add foreign key to variation_orders
    - Add calculated column for total (qty * rate)
    - Create migration script
    - _Requirements: 18.1, 18.2_
  
  - [ ] 24.2 Write property test for line item total calculation
    - **Property 25: Line Item Total Calculation**
    - **Validates: Requirements 18.3**
  
  - [ ] 24.3 Write property test for variation order total calculation
    - **Property 26: Variation Order Total Calculation**
    - **Validates: Requirements 18.4**
  
  - [ ] 24.4 Implement line item management UI
    - Create line item form with fields: item, qty, unit, rate
    - Display line items table with calculated totals
    - Add/remove line items dynamically
    - Calculate and display variation order total
    - _Requirements: 18.2, 18.3, 18.4_
  
  - [ ] 24.5 Implement transactional creation/update
    - Wrap variation order and line items in transaction
    - Rollback on error
    - Update variation order total after line item changes
    - _Requirements: 18.5_
  
  - [ ] 24.6 Implement PDF generation with line items
    - Install jsPDF and jspdf-autotable
    - Create PDF template with line items table
    - Include calculated totals
    - Add "Download PDF" button
    - _Requirements: 18.6, 18.7_
  
  - [ ] 24.7 Write unit tests for change order line items
    - Test line item CRUD operations
    - Test total calculations
    - Test transactional integrity
    - Test PDF generation
    - _Requirements: 18.1, 18.2, 18.3, 18.4, 18.5, 18.6, 18.7_

- [ ] 25. Implement File Management System
  - [ ] 25.1 Implement file naming convention functions
    - Create generateFileName function for job files (FP{job_id}_{filename})
    - Create generateFileName function for daily log files (FDL{dailylog_id}_{description_id}_{filename})
    - Apply naming convention on all file uploads
    - _Requirements: 19.1, 19.2_
  
  - [ ] 25.2 Write property test for file naming convention compliance
    - **Property 27: File Naming Convention Compliance**
    - **Validates: Requirements 19.1, 19.2**
  
  - [ ] 25.3 Integrate Dropzone.js for file uploads
    - Install react-dropzone
    - Create FileUploadZone component
    - Configure accepted file types
    - Configure max file size
    - _Requirements: 19.5_
  
  - [ ] 25.4 Implement file validation
    - Validate file type against allowed list
    - Validate file size (max 10MB)
    - Display validation errors
    - Prevent upload of invalid files
    - _Requirements: 19.6, 21.4_
  
  - [ ] 25.5 Write property test for file upload validation
    - **Property 28: File Upload Validation**
    - **Validates: Requirements 19.6, 21.4**
  
  - [ ] 25.6 Write unit tests for file management
    - Test file naming conventions
    - Test file validation
    - Test Dropzone integration
    - Test file description storage
    - _Requirements: 19.1, 19.2, 19.3, 19.4, 19.5, 19.6, 19.7_

- [ ] 26. Implement Vendor Management
  - [ ] 26.1 Create vendor table
    - Add vendor table with fields: name, contact_person, email, phone, address, notes
    - Add group_id for multi-tenancy
    - Create indexes
    - Create migration script
    - _Requirements: 20.1, 20.2_
  
  - [ ] 26.2 Implement vendor CRUD operations
    - Create vendor creation form
    - Implement vendor list view
    - Implement vendor editing
    - Implement vendor deletion (Main-Contractor only)
    - _Requirements: 20.3, 20.4_
  
  - [ ] 26.3 Implement vendor search and filter
    - Add search input for name and contact person
    - Implement search functionality
    - Display filtered results
    - _Requirements: 20.5, 20.6_
  
  - [ ] 26.4 Write unit tests for vendor management
    - Test vendor CRUD operations
    - Test role-based access control
    - Test search functionality
    - Test group isolation
    - _Requirements: 20.1, 20.2, 20.3, 20.4, 20.5, 20.6_

- [ ] 27. Implement Security Enhancements
  - [ ] 27.1 Implement password hashing with bcrypt
    - Install bcryptjs
    - Create hashPassword function (10 salt rounds minimum)
    - Create verifyPassword function
    - Update user registration to hash passwords
    - Update login to verify hashed passwords
    - _Requirements: 21.1_
  
  - [ ] 27.2 Write property test for password hash security
    - **Property 29: Password Hash Security**
    - **Validates: Requirements 21.1**
  
  - [ ] 27.3 Implement CSRF protection
    - Generate CSRF token on login
    - Store token in session
    - Include token in all state-changing requests
    - Validate token on server side
    - _Requirements: 21.2_
  
  - [ ] 27.4 Ensure parameterized queries (already done by Supabase)
    - Audit all database queries
    - Ensure no raw SQL with string interpolation
    - Document parameterized query usage
    - _Requirements: 21.3_
  
  - [ ] 27.5 Implement input sanitization
    - Install DOMPurify
    - Create sanitizeInput function
    - Apply sanitization to all user input before storage
    - _Requirements: 21.5_
  
  - [ ] 27.6 Implement rate limiting on auth endpoints
    - Install express-rate-limit or similar
    - Configure rate limiter (5 attempts per 15 minutes)
    - Apply to login endpoint
    - Display rate limit error message
    - _Requirements: 21.6_
  
  - [ ] 27.7 Implement security event logging
    - Create security_logs table
    - Log failed login attempts
    - Log permission denials
    - Log suspicious activity
    - _Requirements: 21.7_
  
  - [ ] 27.8 Write unit tests for security features
    - Test password hashing
    - Test CSRF protection
    - Test input sanitization
    - Test rate limiting
    - Test security logging
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.5, 21.6, 21.7_

- [ ] 28. Implement Cascading Operations
  - [ ] 28.1 Add cascading delete constraints to database
    - Update foreign key constraints with ON DELETE CASCADE
    - Apply to schedules, daily_logs, variation_orders, job_members
    - Create migration script
    - _Requirements: 22.1, 22.2, 22.3, 22.4, 22.5_
  
  - [ ] 28.2 Write property test for cascading delete integrity
    - **Property 30: Cascading Delete Integrity**
    - **Validates: Requirements 22.1, 22.2, 22.3, 22.4**
  
  - [ ] 28.3 Implement job deletion confirmation dialog
    - Create confirmation modal
    - Display warning about cascading effects
    - List entities that will be deleted
    - Require explicit confirmation
    - _Requirements: 22.6_
  
  - [ ] 28.4 Write unit tests for cascading operations
    - Test job deletion cascades to schedules
    - Test job deletion cascades to daily logs
    - Test job deletion cascades to variation orders
    - Test job deletion cascades to job members
    - _Requirements: 22.1, 22.2, 22.3, 22.4, 22.5, 22.6_

- [ ] 29. Implement Owner Assignment
  - [ ] 29.1 Add owner_id field to jobs table
    - Add owner_id UUID column referencing users
    - Create migration script
    - _Requirements: 23.1_
  
  - [ ] 29.2 Implement owner assignment UI
    - Add owner selection dropdown to job form
    - Filter dropdown to show only Client role users
    - Display current owner on job detail page
    - Allow Main-Contractors to change owner
    - _Requirements: 23.2, 23.3, 23.5_
  
  - [ ] 29.3 Update RLS policies for owner access
    - Allow job owners to view their assigned jobs
    - Update job visibility policy to include owner_id check
    - _Requirements: 23.4_
  
  - [ ] 29.4 Write property test for owner access guarantee
    - **Property 32: Owner Access Guarantee**
    - **Validates: Requirements 23.4**
  
  - [ ] 29.5 Write unit tests for owner assignment
    - Test owner assignment
    - Test owner access to jobs
    - Test owner vs member distinction
    - _Requirements: 23.1, 23.2, 23.3, 23.4, 23.5_

- [ ] 30. Enhance Comment System
  - [ ] 30.1 Update log_comments table
    - Add edited BOOLEAN column
    - Add updated_at TIMESTAMP column
    - Create migration script
    - _Requirements: 24.3, 24.4_
  
  - [ ] 30.2 Implement comment editing with time window
    - Add "Edit" button to own comments
    - Check if within 15-minute window
    - Disable edit after 15 minutes (except Main-Contractors)
    - Mark comment as edited
    - _Requirements: 24.3_
  
  - [ ] 30.3 Write property test for comment edit time window
    - **Property 31: Comment Edit Time Window**
    - **Validates: Requirements 24.3**
  
  - [ ] 30.4 Implement comment deletion
    - Add "Delete" button to own comments
    - Allow Main-Contractors to delete any comment
    - Show confirmation dialog
    - _Requirements: 24.4, 24.5_
  
  - [ ] 30.5 Implement comment notifications
    - Send notification to log creator when comment added
    - Display notification badge
    - Mark notifications as read
    - _Requirements: 24.6_
  
  - [ ] 30.6 Implement threaded comments
    - Add parent_comment_id to log_comments
    - Display replies indented under parent
    - Add "Reply" button to comments
    - _Requirements: 24.1_
  
  - [ ] 30.7 Write unit tests for enhanced comment system
    - Test comment editing with time window
    - Test comment deletion permissions
    - Test threaded comments
    - Test notifications
    - _Requirements: 24.1, 24.2, 24.3, 24.4, 24.5, 24.6, 24.7_

- [ ] 31. Final Integration and Testing
  - [ ] 31.1 Run all property tests
    - Execute all 32 property tests
    - Ensure minimum 100 iterations each
    - Fix any failing tests
    - _Requirements: All_
  
  - [ ] 31.2 Run all unit tests
    - Execute complete unit test suite
    - Ensure 80%+ code coverage
    - Fix any failing tests
    - _Requirements: All_
  
  - [ ] 31.3 Perform integration testing
    - Test multi-tenancy isolation
    - Test enhanced daily log workflow
    - Test change order with line items
    - Test file management system
    - Test vendor management
    - Test security features
    - _Requirements: All_
  
  - [ ] 31.4 Perform security audit
    - Verify password hashing
    - Verify CSRF protection
    - Verify SQL injection prevention
    - Verify file upload validation
    - Verify rate limiting
    - _Requirements: 21.1, 21.2, 21.3, 21.4, 21.5, 21.6, 21.7_
  
  - [ ] 31.5 Update documentation
    - Document new features
    - Update API documentation
    - Update user guide
    - Document security measures
    - _Requirements: All_

- [ ] 32. Final Checkpoint - All enhancements complete
  - Ensure all tests pass, ask the user if questions arise.

## Notes

- Tasks marked with `*` are optional and can be skipped for faster MVP
- Each task references specific requirements for traceability
- Checkpoints ensure incremental validation at key milestones
- Property tests validate universal correctness properties (minimum 100 iterations each)
- Unit tests validate specific examples, edge cases, and error conditions
- All property tests must use fast-check library and include the tag format: `// Feature: rnexpro-completion, Property {number}: {property_text}`
- The system must strictly follow the DFD for all data flows
- Job-centric architecture must be enforced throughout
- Role-based access control must be implemented at both UI and database levels
- All pages must handle errors gracefully with clear user feedback
- No placeholder or mock data should remain in the final implementation
