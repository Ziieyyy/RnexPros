// Robust job creation with retry logic for browser console
// Run this in your browser console after logging into RNEXPRO

(function() {
    // Check if we're in the right context
    if (typeof window.supabase === 'undefined' && typeof supabase === 'undefined') {
        console.log('❌ Supabase not available. Please run this from within the RNEXPRO application after logging in.');
        return;
    }
    
    const client = window.supabase || supabase;
    
    class RobustJobCreator {
        constructor(maxRetries = 3, timeoutMs = 15000) {
            this.maxRetries = maxRetries;
            this.timeoutMs = timeoutMs;
        }
        
        async createJobWithRetry(jobData) {
            console.log('🚀 Starting robust job creation...');
            
            for (let attempt = 1; attempt <= this.maxRetries; attempt++) {
                console.log(`\nAttempt ${attempt}/${this.maxRetries}`);
                
                try {
                    const controller = new AbortController();
                    const timeoutId = setTimeout(() => controller.abort(), this.timeoutMs);
                    
                    console.log('Sending job data:', jobData);
                    
                    const { data, error } = await client
                        .from('jobs')
                        .insert([jobData])
                        .select()
                        .single();
                    
                    clearTimeout(timeoutId);
                    
                    if (error) {
                        throw error;
                    }
                    
                    console.log('✅ Job created successfully on attempt', attempt);
                    console.log('Job ID:', data.id);
                    return data;
                    
                } catch (error) {
                    console.log(`❌ Attempt ${attempt} failed:`, error.message);
                    
                    // Don't retry on certain errors
                    if (error.message?.includes('permission denied') || 
                        error.message?.includes('constraint')) {
                        console.log('❌ Non-retryable error, stopping retries');
                        throw error;
                    }
                    
                    // Wait before retry (exponential backoff)
                    if (attempt < this.maxRetries) {
                        const waitTime = Math.pow(2, attempt) * 1000; // 2s, 4s, 8s
                        console.log(`⏳ Waiting ${waitTime}ms before retry...`);
                        await new Promise(resolve => setTimeout(resolve, waitTime));
                    }
                }
            }
            
            throw new Error(`Failed after ${this.maxRetries} attempts`);
        }
    }

    // Usage function
    window.testRobustJobCreation = async function() {
        try {
            // Verify user is authenticated and authorized
            const { data: { session } } = await client.auth.getSession();
            if (!session) {
                console.log('❌ Not authenticated');
                return;
            }
            
            const { data: userProfile } = await client
                .from('users')
                .select('role')
                .eq('id', session.user.id)
                .single();
                
            if (userProfile?.role !== 'Main-Contractor') {
                console.log('❌ Not authorized. Role:', userProfile?.role);
                return;
            }
            
            console.log('✅ User authorized for job creation');
            
            // Create job data
            const jobData = {
                title: 'Robust Test Job - ' + new Date().toISOString(),
                description: 'Testing robust job creation with retry logic',
                client: 'Test Client',
                location: 'Test Location',
                start_date: new Date().toISOString().split('T')[0],
                end_date: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
                status: 'pending',
                progress: 0,
                team_size: 2,
                total_logs: 0
            };
            
            // Create robust job creator
            const jobCreator = new RobustJobCreator(3, 15000); // 3 retries, 15s timeout
            
            const result = await jobCreator.createJobWithRetry(jobData);
            console.log('🎉 Job creation successful!');
            console.log('Result:', result);
            
        } catch (error) {
            console.log('💥 Job creation failed after all retries');
            console.log('Final error:', error.message);
        }
    };
    
    console.log('✅ Robust job creation utility loaded. Run testRobustJobCreation() to test.');
})();