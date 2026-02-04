// Browser Console Debug Script for RNEXPRO
// Copy and paste this into your browser console at http://localhost:8081/jobs/create

console.log('🚀 Starting RNEXPRO Debug Script...\n');

// Function to test Supabase connection directly
async function testSupabaseDirect() {
    console.log('=== SUPABASE DIRECT TEST ===');
    
    // Try to access Supabase through different methods
    const methods = [
        () => window.supabase,
        () => window.React?.supabase,
        () => window.app?.supabase,
        () => {
            // Try to find Supabase in global scope
            for (let key in window) {
                if (key.toLowerCase().includes('supabase')) {
                    return window[key];
                }
            }
            return null;
        }
    ];
    
    let client = null;
    for (let i = 0; i < methods.length; i++) {
        try {
            client = methods[i]();
            if (client) {
                console.log(`✅ Found Supabase client via method ${i + 1}`);
                break;
            }
        } catch (error) {
            console.log(`Method ${i + 1} failed:`, error.message);
        }
    }
    
    if (!client) {
        console.log('❌ Could not find Supabase client in window scope');
        console.log('This is normal for React applications with proper module bundling');
        return null;
    }
    
    return client;
}

// Function to test authentication
async function testAuth(client) {
    console.log('\n=== AUTHENTICATION TEST ===');
    
    if (!client) {
        console.log('❌ No Supabase client available');
        return { authenticated: false };
    }
    
    try {
        const { data: { session }, error } = await client.auth.getSession();
        
        if (error) {
            console.log('❌ Auth error:', error.message);
            return { authenticated: false, error: error.message };
        }
        
        if (!session) {
            console.log('❌ No active session - please log in');
            return { authenticated: false, reason: 'No session' };
        }
        
        console.log('✅ Authenticated successfully');
        console.log('   User email:', session.user.email);
        console.log('   User ID:', session.user.id);
        return { authenticated: true, session, user: session.user };
        
    } catch (error) {
        console.log('❌ Authentication test failed:', error.message);
        return { authenticated: false, error: error.message };
    }
}

// Function to test database access
async function testDatabase(client, user) {
    console.log('\n=== DATABASE ACCESS TEST ===');
    
    if (!client) {
        console.log('❌ No Supabase client available');
        return { success: false };
    }
    
    if (!user) {
        console.log('❌ No authenticated user');
        return { success: false };
    }
    
    try {
        // Test basic table access
        const tables = ['users', 'jobs', 'schedules'];
        
        for (const table of tables) {
            console.log(`Testing access to table: ${table}`);
            const { data, error } = await client.from(table).select('count').limit(1);
            
            if (error) {
                console.log(`❌ ${table} access failed:`, error.message);
            } else {
                console.log(`✅ ${table} access successful`);
            }
        }
        
        // Test user role lookup
        console.log('\nTesting user role lookup...');
        const { data: userProfile, error: profileError } = await client
            .from('users')
            .select('id, name, role')
            .eq('id', user.id)
            .single();
        
        if (profileError) {
            console.log('❌ User profile lookup failed:', profileError.message);
            return { success: false, error: profileError.message };
        }
        
        console.log('✅ User profile found:');
        console.log('   Name:', userProfile.name);
        console.log('   Role:', userProfile.role);
        
        return { 
            success: true, 
            userProfile,
            hasCorrectRole: userProfile.role === 'Main-Contractor'
        };
        
    } catch (error) {
        console.log('❌ Database test failed:', error.message);
        return { success: false, error: error.message };
    }
}

// Function to test job creation
async function testJobCreation(client, hasCorrectRole) {
    console.log('\n=== JOB CREATION TEST ===');
    
    if (!client) {
        console.log('❌ No Supabase client available');
        return { success: false };
    }
    
    if (!hasCorrectRole) {
        console.log('❌ User does not have Main-Contractor role');
        console.log('   Job creation requires Main-Contractor role');
        return { success: false, reason: 'Insufficient permissions' };
    }
    
    const testJob = {
        title: `Console Test Job - ${new Date().toISOString()}`,
        client: 'Console Test Client',
        location: 'Console Test Location',
        start_date: '2024-01-01',
        end_date: '2024-01-02',
        status: 'pending',
        progress: 0,
        team_size: 1,
        total_logs: 0
    };
    
    console.log('Test job data:', testJob);
    
    try {
        console.log('🚀 Sending job creation request...');
        const startTime = Date.now();
        
        // Create timeout controller
        const controller = new AbortController();
        const timeoutId = setTimeout(() => {
            console.log('⏰ REQUEST TIMEOUT (15s) - This confirms timeout issue');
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
            console.log('❌ Job creation failed:');
            console.log('   Error:', error.message);
            console.log('   Duration:', (endTime - startTime), 'ms');
            
            if ((endTime - startTime) > 10000) {
                console.log('⏰ TIMEOUT CONFIRMED - Request took too long');
            }
            
            return { success: false, error: error.message, duration: endTime - startTime };
        }
        
        console.log('✅ Job creation successful!');
        console.log('   Job ID:', data.id);
        console.log('   Duration:', (endTime - startTime), 'ms');
        
        // Clean up
        console.log('🧹 Cleaning up test job...');
        await client.from('jobs').delete().eq('id', data.id);
        console.log('✅ Test job cleaned up');
        
        return { success: true, jobId: data.id, duration: endTime - startTime };
        
    } catch (error) {
        console.log('❌ Job creation exception:');
        console.log('   Error:', error.message);
        console.log('   Error name:', error.name);
        
        if (error.name === 'AbortError') {
            console.log('⏰ REQUEST ABORTED - Timeout confirmed');
        }
        
        return { success: false, error: error.message, errorName: error.name };
    }
}

// Main debug function
async function runFullDebug() {
    console.log('🔍 Starting Full Debug Process...\n');
    
    // Step 1: Try to find Supabase client
    const client = await testSupabaseDirect();
    
    // Step 2: Test authentication
    const authResult = await testAuth(client);
    
    // Step 3: Test database access
    let dbResult = { success: false };
    if (authResult.authenticated) {
        dbResult = await testDatabase(client, authResult.user);
    }
    
    // Step 4: Test job creation
    let jobResult = { success: false };
    if (dbResult.success && dbResult.hasCorrectRole) {
        jobResult = await testJobCreation(client, dbResult.hasCorrectRole);
    }
    
    // Summary
    console.log('\n=== DEBUG SUMMARY ===');
    console.log('Authentication:', authResult.authenticated ? '✅ SUCCESS' : '❌ FAILED');
    console.log('Database Access:', dbResult.success ? '✅ SUCCESS' : '❌ FAILED');
    console.log('Correct Role:', dbResult.hasCorrectRole ? '✅ YES' : '❌ NO');
    console.log('Job Creation:', jobResult.success ? '✅ SUCCESS' : '❌ FAILED');
    
    if (jobResult.success) {
        console.log('🎉 All systems working correctly!');
    } else if (!authResult.authenticated) {
        console.log('🔧 FIX: Please log in to the application');
    } else if (!dbResult.hasCorrectRole) {
        console.log('🔧 FIX: You need Main-Contractor role to create jobs');
    } else if (!jobResult.success) {
        console.log('🔧 FIX: Check the specific error above');
        if (jobResult.errorName === 'AbortError' || (jobResult.duration && jobResult.duration > 10000)) {
            console.log('   This indicates timeout/network issues');
        }
    }
    
    return {
        auth: authResult,
        database: dbResult,
        jobCreation: jobResult
    };
}

// Make it available globally
window.runRNEXPRODebug = runFullDebug;
console.log('✅ Debug script loaded successfully!');
console.log('🔧 Run "await runRNEXPRODebug()" to start debugging');

// Auto-run for convenience
console.log('🚀 Auto-running debug in 2 seconds...');
setTimeout(async () => {
    try {
        await runFullDebug();
    } catch (error) {
        console.log('❌ Auto-debug failed:', error);
    }
}, 2000);