// Quick Connection Test for RNEXPRO
// Copy and paste this into your browser console at http://localhost:8081/jobs/create

(async () => {
    console.log('🔍 Quick Connection Test for RNEXPRO Job Creation\n');
    
    // Test 1: Check if we're in the right context
    if (typeof window.supabase === 'undefined') {
        console.log('❌ Supabase client not found');
        console.log('Please make sure you\'re on the RNEXPRO job creation page and logged in');
        return;
    }
    
    const client = window.supabase;
    console.log('✅ Supabase client found');
    
    // Test 2: Check authentication
    try {
        const { data: { session } } = await client.auth.getSession();
        if (!session) {
            console.log('❌ Not authenticated - please log in first');
            return;
        }
        console.log('✅ Authenticated as:', session.user.email);
    } catch (error) {
        console.log('❌ Authentication check failed:', error.message);
        return;
    }
    
    // Test 3: Check database connectivity
    console.log('\nTesting database connection...');
    try {
        const start = Date.now();
        const { data, error } = await client.from('jobs').select('count').limit(1);
        const duration = Date.now() - start;
        
        if (error) {
            console.log('❌ Database connection failed:', error.message);
            console.log('⏱️  Duration:', duration, 'ms');
        } else {
            console.log('✅ Database connection successful');
            console.log('⏱️  Response time:', duration, 'ms');
        }
    } catch (error) {
        console.log('❌ Database test error:', error.message);
        if (error.name === 'AbortError') {
            console.log('⏰ TIMEOUT CONFIRMED - This is your issue');
        }
    }
    
    // Test 4: Try actual job creation with timeout
    console.log('\nTesting job creation with timeout...');
    try {
        const testJob = {
            title: 'Timeout Test Job',
            client: 'Test Client',
            location: 'Test Location', 
            start_date: '2024-01-01',
            end_date: '2024-01-02',
            status: 'pending',
            progress: 0,
            team_size: 1,
            total_logs: 0
        };
        
        const start = Date.now();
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
        
        const duration = Date.now() - start;
        clearTimeout(timeoutId);
        
        if (error) {
            console.log('❌ Job creation failed:', error.message);
            console.log('⏱️  Duration:', duration, 'ms');
            if (duration > 10000) console.log('⏰ TIMEOUT CONFIRMED');
        } else {
            console.log('✅ Job creation successful!');
            console.log('⏱️  Duration:', duration, 'ms');
            console.log('📋 Job ID:', data.id);
            // Cleanup
            await client.from('jobs').delete().eq('id', data.id);
            console.log('✅ Test job cleaned up');
        }
    } catch (error) {
        console.log('❌ Job creation exception:', error.message);
        if (error.name === 'AbortError') {
            console.log('⏰ REQUEST TIMEOUT - This confirms your issue');
            console.log('🔧 Solutions to try:');
            console.log('   1. Check your internet connection');
            console.log('   2. Try a different network/Wi-Fi');
            console.log('   3. Check if firewall is blocking requests');
            console.log('   4. Verify Supabase service status at status.supabase.com');
        }
    }
    
    console.log('\n🏁 Quick test complete!');
})();