// Quick user role verification script
// Run this in your browser console while logged into RNEXPRO

(function() {
    if (typeof window.supabase === 'undefined' && typeof supabase === 'undefined') {
        console.log('❌ Supabase not available. Please run from within RNEXPRO app.');
        return;
    }
    
    const client = window.supabase || supabase;
    
    async function checkUserRole() {
        console.log('🔍 Checking user role and permissions...\n');
        
        try {
            // Get current session
            const { data: { session }, error: authError } = await client.auth.getSession();
            if (authError || !session) {
                console.log('❌ Authentication failed:', authError?.message || 'No session');
                return;
            }
            
            console.log('✅ Authenticated as:', session.user.email);
            
            // Check user profile in database
            const { data: userProfile, error: profileError } = await client
                .from('users')
                .select('id, name, role, created_at')
                .eq('id', session.user.id)
                .single();
            
            if (profileError) {
                console.log('❌ User profile not found in database:', profileError.message);
                console.log('This might be the root cause of your job creation issues.');
                return;
            }
            
            console.log('✅ User profile found in database:');
            console.log('   ID:', userProfile.id);
            console.log('   Name:', userProfile.name);
            console.log('   Role:', userProfile.role);
            console.log('   Created:', userProfile.created_at);
            
            // Check if user has required role for job creation
            if (userProfile.role !== 'Main-Contractor') {
                console.log('❌ WARNING: You are NOT a Main-Contractor');
                console.log('   Current role:', userProfile.role);
                console.log('   Job creation requires Main-Contractor role');
                console.log('   You cannot create jobs with your current role');
            } else {
                console.log('✅ You have Main-Contractor role - can create jobs');
                
                // Test job creation with minimal data
                console.log('\n🧪 Testing job creation with minimal data...');
                const testJob = {
                    title: 'Role Test Job',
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
                    const { data, error } = await client
                        .from('jobs')
                        .insert([testJob])
                        .select()
                        .single();
                    
                    if (error) {
                        console.log('❌ Job creation failed:', error.message);
                        if (error.message.includes('permission')) {
                            console.log('   This suggests RLS policy issues');
                        } else if (error.message.includes('timeout')) {
                            console.log('   This confirms timeout issues');
                        }
                        console.log('Error details:', error);
                    } else {
                        console.log('✅ Job creation successful!');
                        console.log('Created job ID:', data.id);
                        
                        // Clean up
                        await client.from('jobs').delete().eq('id', data.id);
                        console.log('✅ Test job cleaned up');
                    }
                } catch (error) {
                    console.log('❌ Job creation test failed:', error.message);
                    console.log('Error type:', error.name);
                }
            }
            
        } catch (error) {
            console.log('❌ Error checking user role:', error.message);
        }
        
        console.log('\n💡 If you need to change your role:');
        console.log('1. Contact your system administrator');
        console.log('2. Or create a new account with Main-Contractor role');
        console.log('3. Check if there are any database sync issues');
    }
    
    window.checkUserRole = checkUserRole;
    console.log('✅ User role verification loaded. Run checkUserRole() to check your permissions.');
})();