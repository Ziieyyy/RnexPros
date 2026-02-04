
import { createClient } from '@supabase/supabase-js';
import * as dotenv from 'dotenv';
dotenv.config();

const url = process.env.VITE_SUPABASE_URL;
const key = process.env.VITE_SUPABASE_ANON_KEY;

if (!url || !key) {
    console.error('Missing env vars');
    process.exit(1);
}

console.log('Testing connection to:', url);

async function test() {
    const supabase = createClient(url, key, {
        auth: {
            persistSession: false
        }
    });

    const start = Date.now();
    try {
        console.log('Sending request...');
        // Try a public table or just health check (auth.getSession is purely local initially, so we need a real network fetch)
        // We will try to fetch system health / settings if possible, or just a known table.
        // Selecting count from users is a good test of RLS + Network.
        const { count, error } = await supabase.from('users').select('*', { count: 'exact', head: true });

        console.log('Request finished in', Date.now() - start, 'ms');

        if (error) {
            console.error('Connect Error:', error.message);
            if (error.code === 'PGRST301') console.log('This might be an RLS issue (Access Denied), but Network is OK.');
        } else {
            console.log('✅ Connection Successful! User count:', count);
        }

    } catch (e) {
        console.error('Network Error:', e.cause || e.message);
    }
}

test();
