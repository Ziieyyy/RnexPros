// @ts-nocheck -- Deno Edge Function: runs on Supabase, not Node. IDE errors for Deno/esm.sh imports are expected.
// Supabase Edge Function: create-user
// Deployed at: supabase/functions/create-user/index.ts
// This runs server-side with the service_role key — NEVER expose service_role in the browser.
//
// Deploy with: npx supabase functions deploy create-user
//
// Environment variables required (set in Supabase Dashboard > Settings > Edge Functions):
//   SUPABASE_URL          (auto-set by Supabase)
//   SUPABASE_SERVICE_ROLE_KEY  (auto-set by Supabase)

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// ── Role creation permission matrix ──────────────────────────────────────────
const ALLOWED_CREATIONS: Record<string, string[]> = {
    "Main-Contractor": ["Main-Contractor", "Project Coordinator", "Sub-Contractor", "Client"],
    "Project Coordinator": ["Sub-Contractor", "Client"],
};

serve(async (req: Request) => {
    // Handle CORS preflight
    if (req.method === "OPTIONS") {
        return new Response("ok", { headers: corsHeaders });
    }

    try {
        // ── 1. Authenticate the caller using the anon key + JWT ─────────────────
        const authHeader = req.headers.get("authorization");
        if (!authHeader) {
            return jsonError("Missing authorization header", 401);
        }

        // Create an anon client to verify the caller's session
        const anonClient = createClient(
            Deno.env.get("SUPABASE_URL")!,
            Deno.env.get("SUPABASE_ANON_KEY")!,
            { global: { headers: { authorization: authHeader } } }
        );

        const { data: { user: caller }, error: authError } = await anonClient.auth.getUser();
        if (authError || !caller) {
            return jsonError("Unauthorized: invalid session", 401);
        }

        // ── 2. Fetch the caller's role from public.users ─────────────────────────
        const adminClient = createClient(
            Deno.env.get("SUPABASE_URL")!,
            Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
        );

        const { data: callerProfile, error: profileError } = await adminClient
            .from("users")
            .select("role")
            .eq("id", caller.id)
            .single();

        if (profileError || !callerProfile) {
            return jsonError("Unauthorized: caller profile not found", 403);
        }

        const callerRole: string = callerProfile.role;
        const allowedRoles = ALLOWED_CREATIONS[callerRole];

        if (!allowedRoles) {
            return jsonError("Unauthorized: your role cannot create users", 403);
        }

        // ── 3. Parse and validate request body ──────────────────────────────────
        const body = await req.json();
        const { email, name, role } = body;

        if (!email || !name || !role) {
            return jsonError("Missing required fields: email, name, role", 400);
        }

        if (!allowedRoles.includes(role)) {
            return jsonError(
                `Unauthorized action: ${callerRole} cannot create ${role} accounts`,
                403
            );
        }

        // ── 4. Create the Supabase auth user via Admin API ───────────────────────
        // Uses inviteUserByEmail — sends a secure invite link, no plain password needed
        const { data: newAuthUser, error: createError } = await adminClient.auth.admin.inviteUserByEmail(
            email,
            {
                data: {
                    full_name: name,
                    role: role,
                },
                redirectTo: `${req.headers.get("origin") ?? ""}/verify-email`,
            }
        );

        if (createError || !newAuthUser?.user) {
            console.error("Auth user creation failed:", createError);
            return jsonError(`Failed to create auth user: ${createError?.message}`, 500);
        }

        const newUserId = newAuthUser.user.id;

        // ── 5. Insert into public.users (with created_by for audit trail) ────────
        const { error: insertError } = await adminClient
            .from("users")
            .insert({
                id: newUserId,
                name: name,
                email: email,
                role: role,
                created_by: caller.id,
                created_at: new Date().toISOString(),
            });

        if (insertError) {
            // Rollback: delete the auth user to avoid orphan accounts
            console.error("public.users insert failed — rolling back auth user:", insertError);
            await adminClient.auth.admin.deleteUser(newUserId);
            return jsonError(
                `Failed to create user profile (auth user rolled back): ${insertError.message}`,
                500
            );
        }

        // ── 6. Success ───────────────────────────────────────────────────────────
        return new Response(
            JSON.stringify({
                success: true,
                message: `Invite sent to ${email}. User will set their password via the invitation link.`,
                userId: newUserId,
            }),
            {
                status: 200,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
            }
        );
    } catch (err: any) {
        console.error("Edge function error:", err);
        return jsonError(err.message ?? "Internal server error", 500);
    }
});

function jsonError(message: string, status: number) {
    return new Response(
        JSON.stringify({ success: false, error: message }),
        {
            status,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
        }
    );
}
