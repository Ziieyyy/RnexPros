// Job Creation Page Debug Tool
// Run this in your browser console at http://localhost:8080/jobs/create

(function() {
    if (typeof window.supabase === 'undefined' && typeof supabase === 'undefined') {
        console.log('❌ Supabase not available. Please run from within RNEXPRO app.');
        return;
    }
    
    const client = window.supabase || supabase;
    
    async function debugJobCreation() {
        console.log('🔍 Debugging Job Creation Page...\n');
        
        // 1. Check authentication
        console.log('1. Authentication Status:');
        try {
            const { data: { session }, error: authError } = await client.auth.getSession();
            if (authError || !session) {
                console.log('❌ NOT AUTHENTICATED:', authError?.message || 'No session found');
                return;
            }
            console.log('✅ Authenticated as:', session.user.email);
        } catch (error) {
            console.log('❌ Auth check failed:', error.message);
            return;
        }
        
        // 2. Check user role and permissions
        console.log('\n2. User Role and Permissions:');
        try {
            const { data: { session } } = await client.auth.getSession();
            const { data: userProfile, error: profileError } = await client
                .from('users')
                .select('id, name, role')
                .eq('id', session.user.id)
                .single();
            
            if (profileError) {
                console.log('❌ User profile not found:', profileError.message);
                return;
            }
            
            console.log('✅ User Profile:');
            console.log('   Name:', userProfile.name);
            console.log('   Role:', userProfile.role);
            
            if (userProfile.role !== 'Main-Contractor') {
                console.log('❌ ACCESS DENIED: You are not a Main-Contractor');
                console.log('   Required role: Main-Contractor');
                console.log('   Current role:', userProfile.role);
                return;
            } else {
                console.log('✅ ACCESS GRANTED: You are a Main-Contractor');
            }
        } catch (error) {
            console.log('❌ Role check failed:', error.message);
            return;
        }
        
        // 3. Check database connectivity
        console.log('\n3. Database Connectivity:');
        try {
            const { data, error } = await client
                .from('jobs')
                .select('count')
                .limit(1);
            
            if (error) {
                console.log('❌ Database access failed:', error.message);
                return;
            } else {
                console.log('✅ Database connection successful');
            }
        } catch (error) {
            console.log('❌ Database connection failed:', error.message);
            return;
        }
        
        // 4. Test job creation with minimal data
        console.log('\n4. Testing Job Creation:');
        const testJob = {
            title: 'Debug Test Job',
            client: 'Test Client',
            location: 'Test Location',
            start_date: '2024-01-01',
            end_date: '2024-01-02',
            status: 'pending',
            progress: 0,
            team_size: 1,
            total_logs: 0
        };
        
        console.log('Test job data:', testJob);
        
        try {
            // Test with timeout
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 15000); // 15 second timeout
            
            console.log('Sending job creation request...');
            const startTime = Date.now();
            
            const { data, error } = await client
                .from('jobs')
                .insert([testJob])
                .select()
                .single()
                .throwOnError({
                    signal: controller.signal
                });
            
            const endTime = Date.now();
            clearTimeout(timeoutId);
            
            if (error) {
                console.log('❌ Job creation failed:', error.message);
                console.log('Error code:', error.code);
                console.log('Error details:', error);
            } else {
                console.log('✅ Job creation successful!');
                console.log('Response time:', (endTime - startTime), 'ms');
                console.log('Created job ID:', data.id);
                
                // Clean up test job
                await client.from('jobs').delete().eq('id', data.id);
                console.log('✅ Test job cleaned up');
            }
            
        } catch (error) {
            console.log('❌ Job creation failed with exception:');
            console.log('Error name:', error.name);
            console.log('Error message:', error.message);
            
            if (error.name === 'AbortError') {
                console.log('⏰ REQUEST TIMED OUT - This confirms the timeout issue');
            } else if (error.message?.includes('Failed to fetch')) {
                console.log('🌐 NETWORK ERROR - Check your internet connection');
            } else if (error.message?.includes('permission')) {
                console.log('🔐 PERMISSION ERROR - Check RLS policies');
            }
        }
        
        // 5. Check RLS policies
        console.log('\n5. RLS Policy Check:');
        try {
            // Test if we can insert as Main-Contractor
            const { data: { session } } = await client.auth.getSession();
            const policyTest = await client.rpc('check_job_insert_permission', {
                user_id: session.user.id
            });
            
            console.log('RLS policy test result:', policyTest);
        } catch (error) {
            console.log('ℹ️  RLS policy verification requires checking Supabase dashboard');
            console.log('   Go to: Authentication → Policies → jobs table');
            console.log('   Look for: "Main-Contractor can create jobs" policy');
        }
        
        console.log('\n🏁 Debug complete!');
        console.log('\n💡 Troubleshooting steps if issues found:');
        console.log('1. If timeout: Check network connection and Supabase status');
        console.log('2. If permission denied: Verify RLS policies in Supabase dashboard');
        console.log('3. If access denied: Ensure you are logged in as Main-Contractor');
        console.log('4. If database error: Run database-schema.sql in Supabase SQL editor');
    }
    
    // Make it available globally
    window.debugJobCreation = debugJobCreation;
    console.log('✅ Job creation debug tool loaded. Run debugJobCreation() to debug.');
    
    // Auto-run debug when script loads
    console.log('🚀 Auto-running debug...');
    setTimeout(debugJobCreation, 1000);
})();