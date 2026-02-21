import { describe, it, expect, vi } from 'vitest';
import * as fc from 'fast-check';
import type { User as SupabaseUser } from '@supabase/supabase-js';

// Feature: rnexpro-completion, Property 1: Auth User Profile Existence

/**
 * Property 1: Auth User Profile Existence
 * 
 * For any authenticated user in the system, there must exist a corresponding 
 * user profile in the users table with matching ID.
 * 
 * Validates: Requirements 1.4
 */

type UserRole = 'Main-Contractor' | 'Project Coordinator' | 'Sub-Contractor' | 'Client';

interface UserProfile {
  id: string;
  name: string;
  role: UserRole;
}

interface MockSupabaseUser {
  id: string;
  email: string;
  user_metadata: {
    full_name?: string;
    role?: UserRole;
  };
}

/**
 * Simulates the ensureUserProfile function from AuthContext
 * This function ensures that for any authenticated user, a profile exists
 */
async function ensureUserProfile(
  supabaseUser: MockSupabaseUser,
  existingProfiles: Map<string, UserProfile>
): Promise<UserProfile | null> {
  try {
    // 1. Try to get existing profile
    const profile = existingProfiles.get(supabaseUser.id);
    
    if (profile) {
      return profile;
    }

    // 2. If missing, CREATE IT (Critical: Enforce 1-to-1)
    const fullName = supabaseUser.user_metadata?.full_name ||
      (supabaseUser.email ? supabaseUser.email.split('@')[0] : 'User');
    const role = supabaseUser.user_metadata?.role || 'Sub-Contractor';

    const newProfile: UserProfile = {
      id: supabaseUser.id,
      name: fullName,
      role: role,
    };

    // Simulate database insert
    existingProfiles.set(supabaseUser.id, newProfile);

    return newProfile;
  } catch (err) {
    console.error("Unexpected error in ensureUserProfile:", err);
    return null;
  }
}

describe('Property-Based Tests: Auth User Profile Existence', () => {
  it('Property 1: For any authenticated user, a corresponding profile must exist', async () => {
    // Create a fresh database for this test
    const profileDatabase = new Map<string, UserProfile>();
    // Arbitrary for generating user IDs
    const userIdArb = fc.uuid();

    // Arbitrary for generating email addresses
    const emailArb = fc.emailAddress();

    // Arbitrary for generating user roles
    const roleArb = fc.constantFrom<UserRole>(
      'Main-Contractor',
      'Project Coordinator',
      'Sub-Contractor',
      'Client'
    );

    // Arbitrary for generating full names
    const nameArb = fc.string({ minLength: 1, maxLength: 50 });

    // Arbitrary for generating authenticated Supabase users
    const supabaseUserArb = fc.record({
      id: userIdArb,
      email: emailArb,
      user_metadata: fc.record({
        full_name: fc.option(nameArb, { nil: undefined }),
        role: fc.option(roleArb, { nil: undefined }),
      }),
    });

    // Property: For any authenticated user, ensureUserProfile must return a profile
    // with matching ID
    await fc.assert(
      fc.asyncProperty(supabaseUserArb, async (user) => {
        const profile = await ensureUserProfile(user, profileDatabase);
        
        // Profile must exist
        expect(profile).not.toBeNull();
        
        // Profile ID must match user ID
        expect(profile?.id).toBe(user.id);
        
        // Profile must be stored in database
        const storedProfile = profileDatabase.get(user.id);
        expect(storedProfile).not.toBeNull();
        expect(storedProfile?.id).toBe(user.id);
        
        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 1 (Idempotency): Multiple calls for same user return same profile', async () => {
    // Create a fresh database for this test
    const profileDatabase = new Map<string, UserProfile>();
    // Arbitrary for generating user IDs
    const userIdArb = fc.uuid();

    // Arbitrary for generating email addresses
    const emailArb = fc.emailAddress();

    // Arbitrary for generating user roles
    const roleArb = fc.constantFrom<UserRole>(
      'Main-Contractor',
      'Project Coordinator',
      'Sub-Contractor',
      'Client'
    );

    // Arbitrary for generating full names
    const nameArb = fc.string({ minLength: 1, maxLength: 50 });

    // Arbitrary for generating authenticated Supabase users
    const supabaseUserArb = fc.record({
      id: userIdArb,
      email: emailArb,
      user_metadata: fc.record({
        full_name: fc.option(nameArb, { nil: undefined }),
        role: fc.option(roleArb, { nil: undefined }),
      }),
    });

    // Property: Calling ensureUserProfile multiple times for the same user
    // should return the same profile (idempotency)
    await fc.assert(
      fc.asyncProperty(supabaseUserArb, async (user) => {
        const profile1 = await ensureUserProfile(user, profileDatabase);
        const profile2 = await ensureUserProfile(user, profileDatabase);
        
        // Both calls must return profiles
        expect(profile1).not.toBeNull();
        expect(profile2).not.toBeNull();
        
        // Profiles must be identical
        expect(profile1?.id).toBe(profile2?.id);
        expect(profile1?.name).toBe(profile2?.name);
        expect(profile1?.role).toBe(profile2?.role);
        
        // Only one profile should exist in database
        const allProfiles = Array.from(profileDatabase.values()).filter(
          p => p.id === user.id
        );
        expect(allProfiles.length).toBe(1);
        
        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 1 (1-to-1 Mapping): Each user ID maps to exactly one profile', async () => {
    // Create a fresh database for this test
    const profileDatabase = new Map<string, UserProfile>();
    
    // Arbitrary for generating a list of authenticated users
    const userIdArb = fc.uuid();
    const emailArb = fc.emailAddress();
    const roleArb = fc.constantFrom<UserRole>(
      'Main-Contractor',
      'Project Coordinator',
      'Sub-Contractor',
      'Client'
    );
    const nameArb = fc.string({ minLength: 1, maxLength: 50 });

    const supabaseUserArb = fc.record({
      id: userIdArb,
      email: emailArb,
      user_metadata: fc.record({
        full_name: fc.option(nameArb, { nil: undefined }),
        role: fc.option(roleArb, { nil: undefined }),
      }),
    });

    // Generate a list of users
    const usersArb = fc.array(supabaseUserArb, { minLength: 1, maxLength: 20 });

    // Property: For any list of authenticated users, each user ID should map
    // to exactly one profile in the database
    await fc.assert(
      fc.asyncProperty(usersArb, async (users) => {
        // Ensure profiles for all users
        for (const user of users) {
          await ensureUserProfile(user, profileDatabase);
        }

        // Check that each unique user ID has exactly one profile
        const uniqueUserIds = new Set(users.map(u => u.id));
        
        for (const userId of uniqueUserIds) {
          const profilesForUser = Array.from(profileDatabase.values()).filter(
            p => p.id === userId
          );
          
          // Exactly one profile per user ID
          expect(profilesForUser.length).toBe(1);
        }
        
        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 1 (Profile Creation): Missing profiles are created with correct defaults', async () => {
    // Create a fresh database for this test
    const profileDatabase = new Map<string, UserProfile>();
    // Arbitrary for generating user IDs
    const userIdArb = fc.uuid();

    // Arbitrary for generating email addresses
    const emailArb = fc.emailAddress();

    // Arbitrary for generating authenticated Supabase users WITHOUT metadata
    const supabaseUserWithoutMetadataArb = fc.record({
      id: userIdArb,
      email: emailArb,
      user_metadata: fc.constant({}),
    });

    // Property: When a user has no metadata, a profile should be created
    // with default values (name from email, role = 'Sub-Contractor')
    await fc.assert(
      fc.asyncProperty(supabaseUserWithoutMetadataArb, async (user) => {
        const profile = await ensureUserProfile(user, profileDatabase);
        
        // Profile must exist
        expect(profile).not.toBeNull();
        
        // Profile ID must match user ID
        expect(profile?.id).toBe(user.id);
        
        // Default role should be 'Sub-Contractor'
        expect(profile?.role).toBe('Sub-Contractor');
        
        // Name should be derived from email
        const expectedName = user.email.split('@')[0];
        expect(profile?.name).toBe(expectedName);
        
        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 1 (Profile Retrieval): Existing profiles are retrieved without modification', async () => {
    // Create a fresh database for this test
    const profileDatabase = new Map<string, UserProfile>();
    // Arbitrary for generating user IDs
    const userIdArb = fc.uuid();

    // Arbitrary for generating email addresses
    const emailArb = fc.emailAddress();

    // Arbitrary for generating user roles
    const roleArb = fc.constantFrom<UserRole>(
      'Main-Contractor',
      'Project Coordinator',
      'Sub-Contractor',
      'Client'
    );

    // Arbitrary for generating full names
    const nameArb = fc.string({ minLength: 1, maxLength: 50 });

    // Arbitrary for generating authenticated Supabase users
    const supabaseUserArb = fc.record({
      id: userIdArb,
      email: emailArb,
      user_metadata: fc.record({
        full_name: nameArb,
        role: roleArb,
      }),
    });

    // Property: If a profile already exists, it should be retrieved without
    // creating a new one or modifying the existing one
    await fc.assert(
      fc.asyncProperty(supabaseUserArb, async (user) => {
        // Pre-populate database with a profile
        const existingProfile: UserProfile = {
          id: user.id,
          name: 'Existing Name',
          role: 'Main-Contractor',
        };
        profileDatabase.set(user.id, existingProfile);

        const retrievedProfile = await ensureUserProfile(user, profileDatabase);
        
        // Profile must exist
        expect(retrievedProfile).not.toBeNull();
        
        // Retrieved profile should match the existing profile (not modified)
        expect(retrievedProfile?.id).toBe(existingProfile.id);
        expect(retrievedProfile?.name).toBe(existingProfile.name);
        expect(retrievedProfile?.role).toBe(existingProfile.role);
        
        // Database should still have only one profile for this user
        const allProfiles = Array.from(profileDatabase.values()).filter(
          p => p.id === user.id
        );
        expect(allProfiles.length).toBe(1);
        
        return true;
      }),
      { numRuns: 100 }
    );
  });
});
