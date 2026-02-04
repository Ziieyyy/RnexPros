// Database verification script for RNEXPRO
// Run this in your browser console while logged into the application

(function() {
    // Check if Supabase is available
    if (typeof window.supabase === 'undefined' && typeof supabase === 'undefined') {
        console.log('❌ Supabase client not available. Please run this from within the RNEXPRO application.');
        return;
    }
    
    const client = window.supabase || supabase;
    
    async function verifyDatabaseStructure() {
        console.log('🔍 Verifying RNEXPRO Database Structure...\n');
        
        // Check authentication first
        console.log('1. Checking authentication status...');
        try {
            const { data: { session }, error: authError } = await client.auth.getSession();
            if (authError || !session) {
                console.log('❌ Authentication failed:', authError?.message || 'No session found');
                return;
            }
            console.log('✅ Authenticated as:', session.user.email);
        } catch (error) {
            console.log('❌ Auth check failed:', error.message);
            return;
        }
        
        // Check required tables
        const requiredTables = ['users', 'jobs', 'schedules', 'daily_logs', 'variation_orders', 'gantt_charts', 'log_comments', 'log_attachments'];
        
        console.log('\n2. Checking required tables...');
        for (const tableName of requiredTables) {
            try {
                const { data, error } = await client
                    .from(tableName)
                    .select('count')
                    .limit(1);
                
                if (error) {
                    console.log(`❌ Table '${tableName}': MISSING or ACCESS DENIED -`, error.message);
                } else {
                    console.log(`✅ Table '${tableName}': EXISTS and ACCESSIBLE`);
                }
            } catch (error) {
                console.log(`❌ Table '${tableName}': ERROR -`, error.message);
            }
        }
        
        // Check user profile
        console.log('\n3. Checking user profile...');
        try {
            const { data: { session } } = await client.auth.getSession();
            const { data: userProfile, error: profileError } = await client
                .from('users')
                .select('*')
                .eq('id', session.user.id)
                .single();
            
            if (profileError) {
                console.log('❌ User profile not found or accessible:', profileError.message);
            } else {
                console.log('✅ User profile found:');
                console.log('   ID:', userProfile.id);
                console.log('   Name:', userProfile.name);
                console.log('   Role:', userProfile.role);
                console.log('   Created:', userProfile.created_at);
            }
        } catch (error) {
            console.log('❌ User profile check failed:', error.message);
        }
        
        // Test job creation with minimal data
        console.log('\n4. Testing job creation (minimal data)...');
        try {
            const testJob = {
                title: 'DB Test Job',
                client: 'Test Client',
                location: 'Test Location',
                start_date: '2024-01-01',
                end_date: '2024-01-02',
                status: 'pending',
                progress: 0,
                team_size: 1,
                total_logs: 0
            };
            
            console.log('Attempting to create test job...');
            const { data, error } = await client
                .from('jobs')
                .insert([testJob])
                .select()
                .single();
            
            if (error) {
                console.log('❌ Job creation failed:', error.message);
                console.log('Error details:', error);
            } else {
                console.log('✅ Job creation successful!');
                console.log('Created job ID:', data.id);
                
                // Clean up test job
                await client.from('jobs').delete().eq('id', data.id);
                console.log('✅ Test job cleaned up');
            }
        } catch (error) {
            console.log('❌ Job creation test failed:', error.message);
            console.log('Error object:', error);
        }
        
        // Check RLS policies
        console.log('\n5. Checking RLS policy status...');
        try {
            // This would require checking from Supabase dashboard or using PostgREST
            console.log('ℹ️  RLS policy verification requires checking Supabase dashboard:');
            console.log('   - Go to Supabase Dashboard → Authentication → Policies');
            console.log('   - Verify policies exist for all required tables');
            console.log('   - Check that Main-Contractor can INSERT into jobs table');
        } catch (error) {
            console.log('❌ RLS policy check failed:', error.message);
        }
        
        console.log('\n🏁 Database verification complete!');
        console.log('\n💡 Next steps if issues found:');
        console.log('1. Run database-schema.sql in Supabase SQL editor');
        console.log('2. Check Supabase Authentication → Policies section');
        console.log('3. Verify your user role is "Main-Contractor"');
        console.log('4. Check Supabase project status and logs');
    }
    
    // Make it available globally
    window.verifyDatabase = verifyDatabaseStructure;
    console.log('✅ Database verification utility loaded. Run verifyDatabase() to check your setup.');
})();