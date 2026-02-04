// Simple test script to verify Supabase connection and user table
// Run this in your browser console or Node.js environment

// Replace with your actual Supabase credentials
const SUPABASE_URL = 'https://xkrnhqqjisfajobygjyb.supabase.co';
const SUPABASE_KEY = 'sb_publishable_Ea-6w1BVq2NvcvcJkgMyDg_mZSd2eTS';

// Test function
async function testSupabaseConnection() {
    console.log('Testing Supabase connection...');
    
    try {
        // Test basic connection
        const response = await fetch(`${SUPABASE_URL}/rest/v1/`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        
        console.log('Connection test result:', response.status);
        
        if (response.ok) {
            console.log('✅ Supabase connection successful');
        } else {
            console.log('❌ Supabase connection failed:', response.status, response.statusText);
            return;
        }
        
        // Test users table access
        console.log('Testing users table access...');
        const usersResponse = await fetch(`${SUPABASE_URL}/rest/v1/users?select=*`, {
            headers: {
                'apikey': SUPABASE_KEY,
                'Authorization': `Bearer ${SUPABASE_KEY}`
            }
        });
        
        console.log('Users table test result:', usersResponse.status);
        
        if (usersResponse.ok) {
            const users = await usersResponse.json();
            console.log('✅ Users table accessible');
            console.log('Current users count:', users.length);
            console.log('Sample users:', users.slice(0, 3));
        } else {
            console.log('❌ Users table access failed:', usersResponse.status, usersResponse.statusText);
            const errorText = await usersResponse.text();
            console.log('Error details:', errorText);
        }
        
    } catch (error) {
        console.log('❌ Connection test failed with error:', error.message);
    }
}

// Run the test
testSupabaseConnection();