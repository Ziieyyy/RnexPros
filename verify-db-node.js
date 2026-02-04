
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

async function verifyDatabaseStructure() {
    console.log('🔍 Verifying RNEXPRO Database Structure...\n');

    // Check required tables
    const requiredTables = ['users', 'jobs', 'schedules', 'daily_logs', 'variation_orders', 'gantt_charts', 'log_comments', 'log_attachments'];

    console.log('\n2. Checking required tables...');
    for (const tableName of requiredTables) {
        try {
            // We use a simple select to check existence. 
            // Without auth, RLS might block detailed access, but we can catch that error.
            const { data, error } = await supabase
                .from(tableName)
                .select('count', { count: 'exact', head: true });

            if (error) {
                // Determine if it's a "relation does not exist" error (42P01 in Postgres)
                // Access denied errors (RLS) usually mean the table exists.
                if (error.code === '42P01') {
                    console.log(`❌ Table '${tableName}': MISSING -`, error.message);
                } else {
                    console.log(`✅ Table '${tableName}': EXACTS (Error: ${error.message} - likely RLS, which is expected for anon)`);
                }
            } else {
                console.log(`✅ Table '${tableName}': EXISTS`);
            }
        } catch (error) {
            console.log(`❌ Table '${tableName}': ERROR -`, error.message);
        }
    }

    console.log('\n3. Checking RPC function get_dashboard_data...');
    try {
        const { data, error } = await supabase.rpc('get_dashboard_data');
        if (error) {
            console.log(`❌ RPC 'get_dashboard_data': FAILED -`, error.message);
            if (error.message.includes("function") && error.message.includes("does not exist")) {
                console.log("   --> The function 'get_dashboard_data' is likely missing from the database.");
            }
        } else {
            console.log(`✅ RPC 'get_dashboard_data': EXISTS and CALLABLE`);
        }
    } catch (error) {
        console.log(`❌ RPC 'get_dashboard_data': ERROR -`, error.message);
    }

    console.log('\n🏁 Database verification complete!');
}

verifyDatabaseStructure();
