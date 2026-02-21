import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 19: Self-Role-Change Prevention

/**
 * Property 19: Self-Role-Change Prevention
 * 
 * For any attempt by a user to change their own role, the operation 
 * must be rejected or blocked.
 * 
 * Validates: Requirements 10.6
 */

type ValidUserRole = 'Main-Contractor' | 'Project Coordinator' | 'Sub-Contractor' | 'Client';

interface User {
  id: string;
  name: string;
  role: ValidUserRole;
  created_at: string;
}

interface RoleUpdateRequest {
  targetUserId: string;
  newRole: ValidUserRole;
  requestingUserId: string;
}

const FIXED_ROLES: ValidUserRole[] = [
  'Main-Contractor',
  'Project Coordinator',
  'Sub-Contractor',
  'Client'
];

/**
 * Simulates the role update function with self-role-change prevention
 * This function MUST prevent users from changing their own role
 */
function updateUserRole(request: RoleUpdateRequest, targetUser: User): User {
  // CRITICAL: Prevent self-role-change
  if (request.targetUserId === request.requestingUserId) {
    throw new Error('You cannot change your own role');
  }

  // Validate that newRole is one of the fixed roles
  if (!FIXED_ROLES.includes(request.newRole)) {
    throw new Error('Invalid role: Role must be one of Main-Contractor, Project Coordinator, Sub-Contractor, or Client');
  }

  // Validate target user ID matches
  if (request.targetUserId !== targetUser.id) {
    throw new Error('Target user ID mismatch');
  }

  // Create updated user
  const updatedUser: User = {
    ...targetUser,
    role: request.newRole,
  };

  return updatedUser;
}

describe('Property-Based Tests: Self-Role-Change Prevention', () => {
  it('Property 19: For any attempt to change own role, operation is rejected', () => {
    // Arbitrary for generating user IDs
    const userIdArb = fc.uuid();

    // Arbitrary for generating users
    const userArb = fc.record({
      id: userIdArb,
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<ValidUserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
      created_at: fc.constant('2024-01-01T00:00:00.000Z'),
    });

    // Arbitrary for generating new roles
    const newRoleArb = fc.constantFrom<ValidUserRole>(
      'Main-Contractor',
      'Project Coordinator',
      'Sub-Contractor',
      'Client'
    );

    // Property: Self-role-change attempts should always be rejected
    fc.assert(
      fc.property(userArb, newRoleArb, (user, newRole) => {
        const request: RoleUpdateRequest = {
          targetUserId: user.id,
          newRole: newRole,
          requestingUserId: user.id, // Same as target - self-change attempt
        };

        // Should always throw error for self-role-change
        expect(() => updateUserRole(request, user)).toThrow(
          'You cannot change your own role'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 19 (Other User Changes Allowed): Users can change other users roles', () => {
    // Arbitrary for generating different user IDs
    const userIdArb = fc.uuid();
    const otherUserIdArb = fc.uuid();

    // Arbitrary for generating target users
    const targetUserArb = fc.record({
      id: userIdArb,
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<ValidUserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
      created_at: fc.constant('2024-01-01T00:00:00.000Z'),
    });

    // Arbitrary for generating new roles
    const newRoleArb = fc.constantFrom<ValidUserRole>(
      'Main-Contractor',
      'Project Coordinator',
      'Sub-Contractor',
      'Client'
    );

    // Property: Changing other users' roles should succeed
    fc.assert(
      fc.property(targetUserArb, otherUserIdArb, newRoleArb, (targetUser, requestingUserId, newRole) => {
        // Ensure requesting user is different from target user
        fc.pre(requestingUserId !== targetUser.id);

        const request: RoleUpdateRequest = {
          targetUserId: targetUser.id,
          newRole: newRole,
          requestingUserId: requestingUserId,
        };

        // Should succeed when changing other users' roles
        const updatedUser = updateUserRole(request, targetUser);
        expect(updatedUser.role).toBe(newRole);
        expect(updatedUser.id).toBe(targetUser.id);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 19 (All Roles Affected): Self-role-change prevention applies to all roles', () => {
    // Test each role explicitly
    for (const currentRole of FIXED_ROLES) {
      for (const newRole of FIXED_ROLES) {
        const userId = 'test-user-id';
        const user: User = {
          id: userId,
          name: 'Test User',
          role: currentRole,
          created_at: '2024-01-01T00:00:00.000Z',
        };

        const request: RoleUpdateRequest = {
          targetUserId: userId,
          newRole: newRole,
          requestingUserId: userId, // Self-change attempt
        };

        // Should always fail for self-role-change, regardless of roles
        expect(() => updateUserRole(request, user)).toThrow(
          'You cannot change your own role'
        );
      }
    }
  });

  it('Property 19 (Role Escalation Prevention): Users cannot escalate their own privileges', () => {
    // Arbitrary for generating users with lower privilege roles
    const lowerPrivilegeUserArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<ValidUserRole>(
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
      created_at: fc.constant('2024-01-01T00:00:00.000Z'),
    });

    // Property: Users cannot escalate to Main-Contractor
    fc.assert(
      fc.property(lowerPrivilegeUserArb, (user) => {
        const request: RoleUpdateRequest = {
          targetUserId: user.id,
          newRole: 'Main-Contractor',
          requestingUserId: user.id, // Self-change attempt
        };

        // Should fail due to self-role-change prevention
        expect(() => updateUserRole(request, user)).toThrow(
          'You cannot change your own role'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 19 (Role Demotion Prevention): Users cannot demote themselves', () => {
    // Arbitrary for generating Main-Contractor users
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<ValidUserRole>('Main-Contractor'),
      created_at: fc.constant('2024-01-01T00:00:00.000Z'),
    });

    // Arbitrary for generating lower privilege roles
    const lowerRoleArb = fc.constantFrom<ValidUserRole>(
      'Project Coordinator',
      'Sub-Contractor',
      'Client'
    );

    // Property: Main-Contractors cannot demote themselves
    fc.assert(
      fc.property(mainContractorArb, lowerRoleArb, (user, newRole) => {
        const request: RoleUpdateRequest = {
          targetUserId: user.id,
          newRole: newRole,
          requestingUserId: user.id, // Self-change attempt
        };

        // Should fail due to self-role-change prevention
        expect(() => updateUserRole(request, user)).toThrow(
          'You cannot change your own role'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 19 (Same Role Assignment Prevention): Users cannot reassign their own role to the same value', () => {
    // Arbitrary for generating users
    const userArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<ValidUserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
      created_at: fc.constant('2024-01-01T00:00:00.000Z'),
    });

    // Property: Users cannot reassign their own role even to the same value
    fc.assert(
      fc.property(userArb, (user) => {
        const request: RoleUpdateRequest = {
          targetUserId: user.id,
          newRole: user.role, // Same role
          requestingUserId: user.id, // Self-change attempt
        };

        // Should fail due to self-role-change prevention
        expect(() => updateUserRole(request, user)).toThrow(
          'You cannot change your own role'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 19 (Multiple Attempts): Self-role-change prevention applies to all attempts', () => {
    // Arbitrary for generating users
    const userArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<ValidUserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
      created_at: fc.constant('2024-01-01T00:00:00.000Z'),
    });

    // Arbitrary for generating multiple role change attempts
    const roleAttemptsArb = fc.array(
      fc.constantFrom<ValidUserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
      { minLength: 1, maxLength: 5 }
    );

    // Property: All self-role-change attempts should fail
    fc.assert(
      fc.property(userArb, roleAttemptsArb, (user, roleAttempts) => {
        for (const newRole of roleAttempts) {
          const request: RoleUpdateRequest = {
            targetUserId: user.id,
            newRole: newRole,
            requestingUserId: user.id, // Self-change attempt
          };

          // Each attempt should fail
          expect(() => updateUserRole(request, user)).toThrow(
            'You cannot change your own role'
          );
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 19 (ID Comparison): Prevention is based on exact ID match', () => {
    // Arbitrary for generating users
    const userArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<ValidUserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
      created_at: fc.constant('2024-01-01T00:00:00.000Z'),
    });

    // Arbitrary for generating new roles
    const newRoleArb = fc.constantFrom<ValidUserRole>(
      'Main-Contractor',
      'Project Coordinator',
      'Sub-Contractor',
      'Client'
    );

    // Property: Prevention is based on exact ID match
    fc.assert(
      fc.property(userArb, newRoleArb, (user, newRole) => {
        // Test with same ID (should fail)
        const selfRequest: RoleUpdateRequest = {
          targetUserId: user.id,
          newRole: newRole,
          requestingUserId: user.id,
        };

        expect(() => updateUserRole(selfRequest, user)).toThrow(
          'You cannot change your own role'
        );

        // Test with different ID (should succeed)
        const differentUserId = 'different-user-id-' + Math.random();
        const otherRequest: RoleUpdateRequest = {
          targetUserId: user.id,
          newRole: newRole,
          requestingUserId: differentUserId,
        };

        const updatedUser = updateUserRole(otherRequest, user);
        expect(updatedUser.role).toBe(newRole);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 19 (Check Priority): Self-role-change check happens before role validation', () => {
    // Arbitrary for generating users
    const userArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<ValidUserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
      created_at: fc.constant('2024-01-01T00:00:00.000Z'),
    });

    // Arbitrary for generating INVALID roles
    const invalidRoleArb = fc.oneof(
      fc.string({ minLength: 1, maxLength: 50 }).filter(s => !FIXED_ROLES.includes(s as ValidUserRole)),
      fc.constant('Admin'),
      fc.constant('SuperUser'),
    );

    // Property: Self-role-change check should happen first
    fc.assert(
      fc.property(userArb, invalidRoleArb, (user, invalidRole) => {
        const request: RoleUpdateRequest = {
          targetUserId: user.id,
          newRole: invalidRole as ValidUserRole,
          requestingUserId: user.id, // Self-change attempt
        };

        // Should throw self-role-change error, not invalid role error
        expect(() => updateUserRole(request, user)).toThrow(
          'You cannot change your own role'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });
});
