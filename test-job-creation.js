// Test script to verify job creation functionality
// Run this in your browser console after logging in as Main-Contractor

async function testJobCreation() {
    console.log('Testing job creation...');
    
    // Check if user is authenticated and has Main-Contractor role
    const { data: { session } } = await supabase.auth.getSession();
    if (!session) {
        console.log('❌ Not authenticated. Please log in first.');
        return;
    }
    
    console.log('Current user session:', session);
    
    // Check user role
    const { data: userProfile } = await supabase
        .from('users')
        .select('role')
        .eq('id', session.user.id)
        .single();
    
    console.log('User profile:', userProfile);
    
    if (userProfile?.role !== 'Main-Contractor') {
        console.log('❌ User is not Main-Contractor. Current role:', userProfile?.role);
        return;
    }
    
    console.log('✅ User is authorized to create jobs');
    
    // Test job creation
    const testJob = {
        title: 'Test Job - ' + new Date().toISOString(),
        description: 'This is a test job for debugging purposes',
        client: 'Test Client',
        location: 'Test Location',
        start_date: new Date().toISOString().split('T')[0],
        end_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0], // 7 days from now
        status: 'pending',
        progress: 0,
        team_size: 1,
        total_logs: 0
    };
    
    console.log('Creating test job:', testJob);
    
    try {
        const { data, error } = await supabase
            .from('jobs')
            .insert([testJob])
            .select()
            .single();
            
        if (error) {
            console.log('❌ Job creation failed:', error);
            console.log('Error details:', error.message);
            console.log('Error code:', error.code);
            return;
        }
        
        console.log('✅ Job created successfully:', data);
        
        // Clean up - delete the test job
        const { error: deleteError } = await supabase
            .from('jobs')
            .delete()
            .eq('id', data.id);
            
        if (deleteError) {
            console.log('Warning: Could not delete test job:', deleteError);
        } else {
            console.log('✅ Test job cleaned up successfully');
        }
        
    } catch (error) {
        console.log('❌ Job creation failed with exception:', error);
        console.log('Error name:', error.name);
        console.log('Error message:', error.message);
    }
}

// Run the test
testJobCreation();