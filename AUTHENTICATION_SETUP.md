# RNEXPRO Authentication Setup Guide

## Overview
This guide explains how to set up Supabase Authentication for the RNEXPRO Construction Management System.

## Prerequisites
- Supabase project with database tables created
- Supabase Auth enabled (free tier available)

## Authentication Implementation

### 1. Supabase Auth Configuration
The application is configured to use Supabase Auth with:
- Session persistence enabled
- Auto-refresh tokens
- URL-based session detection

### 2. Authentication Flow

#### Login Process:
1. User enters email and password
2. Supabase `signInWithPassword()` authenticates credentials
3. On successful login:
   - Session is stored locally
   - User profile is synced with database
   - User is redirected to dashboard

#### Session Management:
- Sessions persist across browser restarts
- Tokens automatically refresh
- Auth state is restored on page refresh

#### Logout Process:
- Supabase `signOut()` clears session
- User is redirected to login page
- All local auth data is cleared

### 3. User Profile Sync

The system automatically handles user profile creation and synchronization:

**First Login:**
- Checks if user profile exists in `users` table
- If not found, creates new profile with:
  - `id`: Matches Supabase auth user ID
  - `name`: Derived from email (before @ symbol)
  - `role`: Defaults to 'subcontractor'
  - `email`: From auth user

**Subsequent Logins:**
- Fetches existing profile from database
- Updates frontend state with user data

### 4. Route Protection

All application routes (except auth pages) are protected:
- Unauthenticated users are redirected to `/login`
- Authenticated users can access protected routes
- Loading states shown during auth initialization

### 5. Role-Based UI (UI Only)

User roles are used for UI visibility:
- Displayed in top navigation
- Used for conditional rendering
- **Security note**: Roles are for UI only, not backend enforcement

## Setup Instructions

### 1. Enable Supabase Auth
1. Go to your Supabase project dashboard
2. Navigate to Authentication → Settings
3. Enable Email/Password authentication provider
4. Configure any additional settings as needed

### 2. Test Authentication
1. Start the application: `bun run dev`
2. Navigate to `/login`
3. Try logging in with valid credentials
4. Verify session persistence after refresh
5. Test logout functionality

### 3. Create Test Users
You can create test users through:
- Supabase dashboard (Authentication → Users)
- Application registration page
- Direct database insertion

## Database Integration

The authentication system integrates with the existing `users` table:
- `id` field matches Supabase auth user ID
- Profile data is automatically synced
- No manual password storage required

## Error Handling

The system includes comprehensive error handling:
- Clear login error messages
- Loading states during authentication
- Graceful session expiration handling
- User-friendly error displays

## Security Features

- **No password storage**: Supabase handles all password management
- **Session security**: Secure token storage and refresh
- **Route protection**: Automatic protection of application routes
- **Role separation**: UI roles don't affect backend security

## Troubleshooting

### Common Issues:
1. **Login failures**: Check Supabase Auth configuration
2. **Session not persisting**: Verify browser storage permissions
3. **Profile sync errors**: Check database RLS policies
4. **Route protection issues**: Ensure AuthProvider wraps the app

### Debugging:
- Check browser console for authentication errors
- Verify Supabase project settings
- Test network requests in browser dev tools
- Check Supabase Auth logs in dashboard

## Next Steps

Once authentication is working:
1. Add user registration functionality
2. Implement password reset flows
3. Add OAuth providers (Google, etc.)
4. Implement role-based feature access
5. Add user profile management