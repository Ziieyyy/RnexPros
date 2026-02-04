// Quick Diagnostic for Job Creation Issues
// Run this in browser console at http://localhost:8081/jobs/create

(function() {
    console.log('⚡ Quick Diagnostic for Job Creation Issues\n');
    
    async function quickDiag() {
        // Check 1: Supabase availability
        const client = window.supabase;
        if (!client) {
            console.log('❌ Supabase client not found');
            return;
        }
        console.log('✅ Supabase client available');
        
        // Check 2: Authentication
        try {
            const { data: { session } } = await client.auth.getSession();
            if (!session) {
                console.log('❌ Not authenticated - please log in');
                return;
            }
            console.log('✅ Authenticated as:', session.user.email);
        } catch (error) {
            console.log('❌ Auth error:', error.message);
            return;
        }
        
        // Check 3: User role
        try {
            const { data: { session } } = await client.auth.getSession();
            const { data: user } = await client.from('users').select('role').eq('id', session.user.id).single();
            console.log('👤 Your role:', user?.role || 'NOT FOUND');
            
            if (user?.role !== 'Main-Contractor') {
                console.log('❌ ACCESS DENIED - You need Main-Contractor role');
                return;
            }
            console.log('✅ Correct role for job creation');
        } catch (error) {
            console.log('❌ Role check failed:', error.message);
            return;
        }
        
        // Check 4: Quick job creation test
        console.log('🧪 Testing job creation...');
        try {
            const testJob = {
                title: 'Quick Test',
                client: 'Test',
                location: 'Test',
                start_date: '2024-01-01',
                end_date: '2024-01-02',
                status: 'pending',
                progress: 0,
                team_size: 1,
                total_logs: 0
            };
            
            const start = Date.now();
            const { data, error } = await client.from('jobs').insert([testJob]).select().single();
            const duration = Date.now() - start;
            
            if (error) {
                console.log('❌ Job creation failed:', error.message);
                console.log('⏱️  Request duration:', duration, 'ms');
                if (duration > 10000) console.log('⏰ TIMEOUT CONFIRMED');
            } else {
                console.log('✅ Job created successfully!');
                console.log('⏱️  Request duration:', duration, 'ms');
                console.log('📋 Job ID:', data.id);
                // Cleanup
                await client.from('jobs').delete().eq('id', data.id);
                console.log('🧹 Test job cleaned up');
            }
        } catch (error) {
            console.log('💥 Exception during job creation:', error.message);
            if (error.name === 'AbortError') console.log('⏰ TIMEOUT ERROR');
        }
        
        console.log('\n🏁 Quick diagnostic complete');
    }
    
    // Auto-run and make available
    setTimeout(quickDiag, 1000);
    window.quickDiag = quickDiag;
    console.log('✅ Quick diagnostic loaded. Run quickDiag() for manual check.');
})();