
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config();

const supabaseUrl = process.env.VITE_SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseKey) {
    console.error('Error: VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY must be set in .env');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function testAuth() {
    console.log('🔄 Testing Authentication...');

    const email = 'demo@rnexpro.com';
    const password = 'password123';

    try {
        console.log(`Trying to sign in with ${email}...`);
        const { data, error } = await supabase.auth.signInWithPassword({
            email,
            password
        });

        if (error) {
            console.error('❌ Login failed:', error.message);

            if (error.message.includes("Invalid login credentials")) {
                console.log("🔄 Attempting to register the demo user...");
                const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
                    email,
                    password,
                    options: {
                        data: {
                            full_name: 'Demo User',
                            role: 'Main-Contractor'
                        }
                    }
                });

                if (signUpError) {
                    console.error('❌ Registration failed:', signUpError.message);
                } else {
                    console.log('✅ Registration successful (check email for verification if needed):', signUpData.user?.id);
                    if (signUpData.session) {
                        console.log("✅ Session obtained immediately!");
                    } else {
                        console.log("⚠️ No session - verify email might be required.");
                    }
                }
            }
            return;
        }

        console.log('✅ Login successful!');
        console.log('User ID:', data.user.id);

        // Now try to fetch the profile like AuthContext does
        console.log('🔄 Fetching user profile...');
        const { data: profile, error: selectError } = await supabase
            .from('users')
            .select('id, name, role')
            .eq('id', data.user.id)
            .single();

        if (selectError) {
            console.error('❌ Fetching profile failed:', selectError.message);
            console.log('Error details:', selectError);

            // Check if we can create one
            console.log('🔄 Attempting to create profile (simulate AuthContext)...');
            const { data: newProfile, error: insertError } = await supabase
                .from('users')
                .insert({
                    id: data.user.id,
                    name: 'Demo User',
                    role: 'Main-Contractor'
                })
                .select()
                .single();

            if (insertError) {
                console.error('❌ Creating profile failed:', insertError.message);
            } else {
                console.log('✅ Profile created successfully during test.');
            }

        } else {
            console.log('✅ Profile found:', profile);
        }

    } catch (err) {
        console.error('❌ Unexpected error:', err);
    }
}

testAuth();
