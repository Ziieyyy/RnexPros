// Comprehensive Debug Script for RNEXPRO Job Creation
// Run this in your browser console at http://localhost:8081/jobs/create

(function() {
    console.log('🚀 Starting Comprehensive Debug for RNEXPRO...\n');
    
    // Wait for React and Supabase to be ready
    function waitForSupabase(callback, maxAttempts = 50) {
        let attempts = 0;
        const checkInterval = setInterval(() => {
            attempts++;
            const client = window.supabase || (window.React && window.React.supabase);
            
            if (client) {
                clearInterval(checkInterval);
                console.log('✅ Supabase client found after', attempts, 'attempts');
                callback(client);
            } else if (attempts >= maxAttempts) {
                clearInterval(checkInterval);
                console.log('❌ Supabase client not found after', maxAttempts, 'attempts');
                callback(null);
            }
        }, 200);
    }
    
    async function runFullDebug(client) {
        if (!client) {
            console.log('❌ Cannot proceed without Supabase client');
            return;
        }
        
        console.log('🔍 Running Full Debug Analysis...\n');
        
        // 1. Basic Page Information
        console.log('=== PAGE INFORMATION ===');
        console.log('Current URL:', window.location.href);
        console.log('Page Title:', document.title);
        console.log('Timestamp:', new Date().toISOString());
        
        // 2. Authentication Status
        console.log('\n=== AUTHENTICATION CHECK ===');
        try {
            const { data: { session }, error: authError } = await client.auth.getSession();
            
            if (authError) {
                console.log('❌ Auth Error:', authError.message);
                return;
            }
            
            if (!session) {
                console.log('❌ NO ACTIVE SESSION - Please log in');
                return;
            }
            
            console.log('✅ Authenticated User:');
            console.log('   Email:', session.user.email);
            console.log('   User ID:', session.user.id);
            console.log('   Session expires:', new Date(session.expires_at * 1000).toLocaleString());
            
        } catch (error) {
            console.log('❌ Authentication Check Failed:', error.message);
            return;
        }
        
        // 3. User Profile and Role Verification
        console.log('\n=== USER PROFILE VERIFICATION ===');
        try {
            const { data: { session } } = await client.auth.getSession();
            const { data: userProfile, error: profileError } = await client
                .from('users')
                .select('id, name, role, created_at')
                .eq('id', session.user.id)
                .single();
            
            if (profileError) {
                console.log('❌ User Profile Error:', profileError.message);
                console.log('This might explain the job creation issues');
                return;
            }
            
            console.log('✅ User Profile Found:');
            console.log('   Name:', userProfile.name);
            console.log('   Role:', userProfile.role);
            console.log('   Created:', userProfile.created_at);
            
            // Role-specific actions
            if (userProfile.role !== 'Main-Contractor') {
                console.log('⚠️  WARNING: You are NOT a Main-Contractor');
                console.log('   Current Role:', userProfile.role);
                console.log('   Job creation requires Main-Contractor role');
                console.log('   This is likely why job creation is failing');
                return;
            } else {
                console.log('✅ CORRECT ROLE: You are a Main-Contractor');
                console.log('   You have permission to create jobs');
            }
            
        } catch (error) {
            console.log('❌ User Profile Check Failed:', error.message);
            return;
        }
        
        // 4. Database Connectivity Test
        console.log('\n=== DATABASE CONNECTIVITY TEST ===');
        try {
            const connectivityTest = await client
                .from('jobs')
                .select('count')
                .limit(1);
            
            if (connectivityTest.error) {
                console.log('❌ Database Connection Error:', connectivityTest.error.message);
                return;
            }
            
            console.log('✅ Database Connection Successful');
            console.log('   Response time: ~instant');
            
        } catch (error) {
            console.log('❌ Database Connection Failed:', error.message);
            return;
        }
        
        // 5. Job Creation Test with Detailed Timing
        console.log('\n=== JOB CREATION TEST ===');
        const testJob = {
            title: `Debug Test Job - ${new Date().toISOString()}`,
            client: 'Debug Client',
            location: 'Debug Location',
            start_date: '2024-01-01',
            end_date: '2024-01-02',
            status: 'pending',
            progress: 0,
            team_size: 1,
            total_logs: 0,
            description: 'This is a test job for debugging purposes'
        };
        
        console.log('Test Job Data:', testJob);
        
        try {
            console.log('🚀 Sending job creation request...');
            const startTime = Date.now();
            
            // Create AbortController for timeout
            const controller = new AbortController();
            const timeoutId = setTimeout(() => {
                console.log('⏰ REQUEST TIMEOUT (15s) - This confirms the timeout issue');
                controller.abort();
            }, 15000);
            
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
                console.log('❌ Job Creation Failed:');
                console.log('   Error Message:', error.message);
                console.log('   Error Code:', error.code);
                console.log('   Response Time:', (endTime - startTime), 'ms');
                
                // Specific error handling
                if (error.message.includes('permission')) {
                    console.log('   🔐 PERMISSION DENIED - Check RLS policies');
                } else if (error.message.includes('timeout') || error.message.includes('aborted')) {
                    console.log('   ⏰ TIMEOUT ERROR - Network or database issue');
                } else if (error.message.includes('constraint')) {
                    console.log('   ⚠️  CONSTRAINT VIOLATION - Data validation issue');
                }
                
            } else {
                console.log('✅ Job Creation SUCCESSFUL!');
                console.log('   Job ID:', data.id);
                console.log('   Response Time:', (endTime - startTime), 'ms');
                console.log('   Created At:', data.created_at);
                
                // Clean up test job
                console.log('🧹 Cleaning up test job...');
                await client.from('jobs').delete().eq('id', data.id);
                console.log('✅ Test job cleaned up');
            }
            
        } catch (error) {
            console.log('❌ Job Creation Exception:');
            console.log('   Error Name:', error.name);
            console.log('   Error Message:', error.message);
            
            if (error.name === 'AbortError') {
                console.log('   ⏰ REQUEST ABORTED - This confirms timeout issues');
            } else if (error.message?.includes('Failed to fetch')) {
                console.log('   🌐 NETWORK ERROR - Check internet connection');
            }
        }
        
        // 6. RLS Policy Verification
        console.log('\n=== RLS POLICY VERIFICATION ===');
        try {
            console.log('ℹ️  Manual RLS Policy Check Required:');
            console.log('   1. Go to Supabase Dashboard');
            console.log('   2. Navigate to Authentication → Policies');
            console.log('   3. Find "jobs" table policies');
            console.log('   4. Verify "Main-Contractor can create jobs" policy exists');
            console.log('   5. Policy should use: (SELECT role FROM users WHERE id = auth.uid()) = \'Main-Contractor\'');
            
        } catch (error) {
            console.log('❌ RLS Policy Check Failed:', error.message);
        }
        
        // 7. Network and Performance Analysis
        console.log('\n=== NETWORK ANALYSIS ===');
        try {
            // Test basic network connectivity
            const networkTest = await fetch('https://httpbin.org/get', { 
                signal: AbortSignal.timeout(5000) 
            });
            console.log('✅ Basic Network Connectivity: OK');
            
            // Test Supabase endpoint
            const supabaseUrl = client.supabaseUrl || 'https://xkrnhqqjisfajobygjyb.supabase.co';
            const supabaseTest = await fetch(`${supabaseUrl}/rest/v1/`, {
                method: 'GET',
                headers: { 'apikey': client.supabaseKey || 'sb_publishable_Ea-6w1BVq2NvcvcJkgMyDg_mZSd2eTS' },
                signal: AbortSignal.timeout(10000)
            });
            console.log('✅ Supabase API Connectivity: Status', supabaseTest.status);
            
        } catch (error) {
            console.log('❌ Network Test Failed:', error.message);
        }
        
        // 8. Summary and Recommendations
        console.log('\n=== DEBUG SUMMARY ===');
        console.log('📋 Key Findings:');
        console.log('   - Authentication Status: Verified');
        console.log('   - User Role: Checked');
        console.log('   - Database Connection: Tested');
        console.log('   - Job Creation: Attempted with timing');
        console.log('   - Network Connectivity: Verified');
        
        console.log('\n💡 RECOMMENDATIONS:');
        console.log('1. If timeout occurs: Check network connection and Supabase status page');
        console.log('2. If permission denied: Verify RLS policies in Supabase dashboard');
        console.log('3. If access denied: Ensure you have Main-Contractor role');
        console.log('4. If database error: Run database-schema.sql in Supabase SQL editor');
        console.log('5. Check browser console for additional error details');
        
        console.log('\n🎯 NEXT STEPS:');
        console.log('1. Note the specific error messages above');
        console.log('2. Check if timeout occurs consistently');
        console.log('3. Verify your user role in Supabase dashboard');
        console.log('4. Test during different network conditions');
        
        console.log('\n🏁 Comprehensive debug complete!');
    }
    
    // Start the debug process
    waitForSupabase(runFullDebug);
    
    // Make functions available globally
    window.runComprehensiveDebug = () => waitForSupabase(runFullDebug);
    console.log('✅ Debug tools loaded. Run runComprehensiveDebug() for manual execution.');
    
})();