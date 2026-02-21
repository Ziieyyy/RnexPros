-- Check what handle_new_auth_user() does
SELECT prosrc AS function_body
FROM pg_proc
WHERE proname = 'handle_new_auth_user';
