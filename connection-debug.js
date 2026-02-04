// Connection Debug Script for RNEXPRO Job Creation
// Run this in your browser console at http://localhost:8081/jobs/create

console.log('🚀 Starting Connection Debug for RNEXPRO...\n');

async function runConnectionTests() {
    console.log('=== CONNECTION DIAGNOSTICS ===\n');
    
    // Test 1: Basic internet connectivity
    console.log('1. Testing basic internet connectivity...');
    try {
        const response = await fetch('https://httpbin.org/get', { 
            signal: AbortSignal.timeout(5000) 
        });
        console.log('✅ Internet connection: OK');
    } catch (error) {
        console.log('❌ Internet connection: FAILED -', error.message);
        return;
    }
    
    // Test 2: Supabase API connectivity
    console.log('\n2. Testing Supabase API connectivity...');
    try {
        const supabaseUrl = 'https://xkrnhqqjisfajobygjyb.supabase.co';
        const response = await fetch(`${supabaseUrl}/rest/v1/`, {
            method: 'GET',
            headers: {
                'apikey': 'sb_publishable_Ea-6w1BVq2NvcvcJkgMyDg_mZSd2eTS',
                'Authorization': 'Bearer sb_publishable_Ea-6w1BVq2NvcvcJkgMyDg_mZSd2eTS'
            },
            signal: AbortSignal.timeout(10000)
        });
        
        if (response.ok) {
            console.log('✅ Supabase API: ACCESSIBLE');
            console.log('   Status:', response.status);
        } else {
            console.log('❌ Supabase API: HTTP ERROR -', response.status, response.statusText);
        }
    } catch (error) {
        console.log('❌ Supabase API: CONNECTION FAILED -', error.message);
        if (error.name === 'AbortError') {
            console.log('   ⏰ This confirms timeout issues');
        }
        return;
    }
    
    // Test 3: Authenticated requests
    console.log('\n3. Testing authenticated session...');
    try {
        // This assumes you're logged in to the RNEXPRO app
        if (typeof window.supabase === 'undefined') {
            console.log('❌ Supabase client not available in window scope');
            console.log('   Make sure you\'re running this from within the RNEXPRO application');
            return;
        }
        
        const client = window.supabase;
        const { data: { session }, error: authError } = await client.auth.getSession();
        
        if (authError) {
            console.log('❌ Authentication Error:', authError.message);
            return;
        }
        
        if (!session) {
            console.log('❌ No active session - please log in first');
            return;
        }
        
        console.log('✅ Authentication: SUCCESSFUL');
        console.log('   User:', session.user.email);
        console.log('   Expires:', new Date(session.expires_at * 1000).toLocaleString());
        
        // Test 4: Database access with current session
        console.log('\n4. Testing database access with session...');
        try {
            const { data, error } = await client
                .from('jobs')
                .select('count')
                .limit(1);
            
            if (error) {
                console.log('❌ Database access failed:', error.message);
                if (error.message.includes('permission')) {
                    console.log('   🔐 This might be a permission/RRLS issue');
                }
            } else {
                console.log('✅ Database access: SUCCESSFUL');
            }
        } catch (error) {
            console.log('❌ Database access error:', error.message);
        }
        
        // Test 5: Job creation with timeout
        console.log('\n5. Testing job creation with timeout handling...');
        const testJob = {
            title: 'Connection Test Job',
            client: 'Test Client',
            location: 'Test Location',
            start_date: '2024-01-01',
            end_date: '2024-01-02',
            status: 'pending',
            progress: 0,
            team_size: 1,
            total_logs: 0
        };
        
        try {
            console.log('Sending job creation request with 15s timeout...');
            const startTime = Date.now();
            
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 15000);
            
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
                console.log('⏱️  Duration:', (endTime - startTime), 'ms');
            } else {
                console.log('✅ Job creation successful!');
                console.log('⏱️  Duration:', (endTime - startTime), 'ms');
                console.log('📋 Created job ID:', data.id);
                
                // Clean up
                await client.from('jobs').delete().eq('id', data.id);
                console.log('✅ Test job cleaned up');
            }
            
        } catch (error) {
            console.log('❌ Job creation failed with exception:', error.message);
            if (error.name === 'AbortError') {
                console.log('⏰ TIMEOUT CONFIRMED - Request aborted after 15 seconds');
            }
        }
        
    } catch (error) {
        console.log('❌ Authentication/Session test failed:', error.message);
    }
    
    console.log('\n=== TROUBLESHOOTING RECOMMENDATIONS ===');
    console.log('🔧 Possible solutions based on results above:');
    console.log('1. If Supabase API test failed: Check internet/firewall settings');
    console.log('2. If authenticated tests failed: Make sure you\'re logged in properly');
    console.log('3. If timeout issues persist: Try different network connection');
    console.log('4. If permission errors: Check your user role (Main-Contractor required)');
    console.log('5. Check Supabase status page: https://status.supabase.com/');
    console.log('6. Contact support if issues continue');
    
    console.log('\n🏁 Connection debug complete!');
}

// Make it available globally and run
window.runConnectionDebug = runConnectionTests;
console.log('✅ Connection debug script loaded successfully!');
console.log('🔧 Run "await runConnectionDebug()" to start diagnostics');

// Auto-run for convenience
setTimeout(async () => {
    try {
        await runConnectionTests();
    } catch (error) {
        console.log('❌ Auto-debug failed:', error);
    }
}, 1000);