// Network diagnostics for browser console
// Run this in your browser console while logged into RNEXPRO

(function() {
    // Check if we're in the right context
    if (typeof window.supabase === 'undefined' && typeof supabase === 'undefined') {
        console.log('❌ Supabase not available. Please run this from within the RNEXPRO application.');
        return;
    }
    
    const client = window.supabase || supabase;
    
    async function runNetworkDiagnostics() {
        console.log('🔍 Running network diagnostics...\n');
        
        // Test 1: Basic internet connectivity
        console.log('Test 1: Checking basic internet connectivity...');
        try {
            const response = await fetch('https://httpbin.org/get', { 
                method: 'GET',
                signal: AbortSignal.timeout(5000) // 5 second timeout
            });
            console.log('✅ Basic internet: OK');
        } catch (error) {
            console.log('❌ Basic internet: FAILED -', error.message);
            return;
        }
        
        // Test 2: Supabase connectivity
        console.log('\nTest 2: Checking Supabase connectivity...');
        try {
            const supabaseUrl = 'https://xkrnhqqjisfajobygjyb.supabase.co';
            const response = await fetch(`${supabaseUrl}/rest/v1/`, {
                method: 'GET',
                headers: {
                    'apikey': 'sb_publishable_Ea-6w1BVq2NvcvcJkgMyDg_mZSd2eTS'
                },
                signal: AbortSignal.timeout(10000) // 10 second timeout
            });
            console.log('✅ Supabase API: OK (Status:', response.status, ')');
        } catch (error) {
            console.log('❌ Supabase API: FAILED -', error.message);
            return;
        }
        
        // Test 3: Authenticated requests
        console.log('\nTest 3: Checking authentication status...');
        try {
            const { data: { session } } = await client.auth.getSession();
            if (session) {
                console.log('✅ User authenticated:', session.user.email);
            } else {
                console.log('❌ User not authenticated');
                return;
            }
        } catch (error) {
            console.log('❌ Auth check failed:', error.message);
            return;
        }
        
        // Test 4: Database table access
        console.log('\nTest 4: Checking database access...');
        try {
            const { data, error } = await client
                .from('jobs')
                .select('count')
                .limit(1);
                
            if (error) {
                console.log('❌ Database access: FAILED -', error.message);
            } else {
                console.log('✅ Database access: OK');
            }
        } catch (error) {
            console.log('❌ Database test failed:', error.message);
        }
        
        // Test 5: Simple insert test
        console.log('\nTest 5: Testing simple database operation...');
        try {
            const testRecord = {
                title: 'Network Test',
                client: 'Test',
                location: 'Test',
                start_date: '2024-01-01',
                end_date: '2024-01-02',
                status: 'pending',
                progress: 0,
                team_size: 1,
                total_logs: 0
            };
            
            const { data, error } = await client
                .from('jobs')
                .insert([testRecord])
                .select()
                .single();
                
            if (error) {
                console.log('❌ Insert test failed:', error.message);
            } else {
                console.log('✅ Insert test successful');
                // Clean up
                await client.from('jobs').delete().eq('id', data.id);
                console.log('✅ Test record cleaned up');
            }
        } catch (error) {
            console.log('❌ Insert test failed:', error.message);
        }
        
        console.log('\n🏁 Diagnostics complete. Check results above.');
    }
    
    // Make it available globally
    window.runNetworkDiagnostics = runNetworkDiagnostics;
    console.log('✅ Network diagnostics loaded. Run runNetworkDiagnostics() to test.');
})();