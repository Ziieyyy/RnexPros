# RNEXPRO Email Verification Setup Guide

## Overview
This guide explains how to set up and test email verification for the RNEXPRO Construction Management System.

## Prerequisites
- Supabase project with Auth enabled
- SMTP configuration set up in Supabase
- Email templates configured

## Email Verification Flow

### 1. User Registration
1. User fills out registration form with:
   - Full name
   - Email address
   - Company name
   - Role selection
   - Password (8+ characters)
   - Terms agreement

2. On submission:
   - Supabase `auth.signUp()` is called
   - User receives confirmation email
   - Account is created but not yet verified
   - Success message shown to user

### 2. Email Verification
**User receives email with:**
- Verification link: `https://your-domain.com/verify-email?token=TOKEN&type=email`
- Instructions to verify account

**When user clicks the link:**
- Redirects to `/verify-email` page
- Token is extracted from URL parameters
- Supabase `auth.verifyOtp()` confirms the email
- User sees success message and can log in

### 3. Login Process
- Only verified users can log in
- Unverified users see error message
- Login requires email + password

### 4. Resend Verification
If user doesn't receive email:
- User can visit login page
- See error about unverified email
- Click "Resend Verification Email" option
- New verification email is sent

## Supabase Configuration

### 1. Enable Email Auth
In Supabase Dashboard → Authentication → Settings:
- Enable "Email" as sign-in provider
- Enable "Confirm email" option
- Set "Site URL" to your application URL

### 2. SMTP Configuration
In Supabase Dashboard → Authentication → SMTP Settings:
- Configure your email provider (Gmail, SendGrid, etc.)
- Test email delivery
- Set up proper DNS records if needed

### 3. Email Templates
In Supabase Dashboard → Authentication → Email Templates:
- Customize confirmation email template
- Add your company branding
- Include clear verification instructions

## Testing the Flow

### 1. Local Testing
1. Register a new user account
2. Check email inbox (may need to check spam/junk folder)
3. Click verification link
4. Confirm successful verification
5. Try logging in with verified account

### 2. Common Test Scenarios
- **Successful verification**: Normal flow
- **Expired token**: Should show error and allow resend
- **Already verified**: Should handle gracefully
- **Invalid token**: Should show error message
- **No token in URL**: Should show resend option

## Error Handling

### Registration Errors:
- Invalid email format
- Password too short
- Missing required fields
- Email already exists

### Verification Errors:
- Expired verification token
- Invalid verification link
- Already verified email
- Network/server errors

### Login Errors:
- Unverified email address
- Invalid credentials
- Account not found
- Network issues

## User Experience

### Clear Messaging:
- Success messages for completed actions
- Clear error messages with next steps
- Loading states during async operations
- Accessible error recovery options

### Recovery Options:
- Resend verification email
- Return to login page
- Contact support information

## Security Considerations

- **Email verification required**: Users cannot access system without verified email
- **Token security**: Verification tokens have expiration
- **Rate limiting**: Prevent abuse of resend functionality
- **Secure redirects**: All auth redirects use secure patterns

## Troubleshooting

### Common Issues:

1. **Email not received:**
   - Check spam/junk folders
   - Verify SMTP configuration
   - Test with different email providers
   - Check Supabase auth logs

2. **Verification link not working:**
   - Ensure proper URL encoding
   - Check token expiration
   - Verify redirect configuration
   - Test with different browsers

3. **Login issues after verification:**
   - Confirm email was actually verified
   - Check user status in Supabase dashboard
   - Verify session management
   - Clear browser cache/cookies

## Production Considerations

- Set up proper email deliverability
- Configure custom domain emails
- Implement proper logging and monitoring
- Set up email delivery alerts
- Configure backup authentication methods
- Implement rate limiting for security

## API Endpoints Used

- `supabase.auth.signUp()` - User registration
- `supabase.auth.signInWithPassword()` - User login
- `supabase.auth.verifyOtp()` - Email verification
- `supabase.auth.resend()` - Resend verification email