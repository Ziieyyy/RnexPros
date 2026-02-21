import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 18: Role Value Restriction

/**
 * Property 18: Role Value Restriction
 * 
 * For any user role update operation, the new role value must be one of 
 * the four fixed roles: 'Main-Contractor', 'Project Coordinator', 
 * 'Sub-Contractor', or 'Client'.
 * 
 * Validates: Requirements 10.4
 */

type ValidUserRole = 'Main-Contractor' | 'Project Coordinator' | 'Sub-Contractor' | 'Client';

interface User {
  id: string;
  name: string;
  role: ValidUserRole;
  created_at: string;
}

interface RoleUpdateInput {
  userId: string;
  newRole: string;
}

const FIXED_ROLES: ValidUserRole[] = [
  'Main-Contractor',
  'Project Coordinator',
  'Sub-Contractor',
  'Client'
];

/**
 * Simulates the role update function
 * This function MUST only accept one of the four fixed roles
 */
function updateUserRole(input: RoleUpdateInput, currentUser: User): User {
  // CRITICAL: Validate that newRole is one of the fixed roles
  if (!FIXED_ROLES.includes(input.newRole as ValidUserRole)) {
    throw new Error('Invalid role: Role must be one of Main-Contractor, Project Coordinator, Sub-Contractor, or Client');
  }

  // Validate userId is provided
  if (!input.userId || input.userId.trim() === '') {
    throw new Error('User ID is required');
  }

  // Create updated user
  const updatedUser: User = {
    ...currentUser,
    role: input.newRole as ValidUserRole,
  };

  return updatedUser;
}

describe('Property-Based Tests: Role Value Restriction', () => {
  it('Property 18: For any role update, new role must be one of the four fixed roles', () => {
    // Arbitrary for generating user IDs
    const userIdArb = fc.uuid();

    // Arbitrary for generating current users
    const currentUserArb = fc.record({
      id: userIdArb,
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<ValidUserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
      created_at: fc.date().map(d => d.toISOString()),
    });

    // Arbitrary for generating role update inputs with VALID roles
    const validRoleUpdateArb = fc.record({
      userId: userIdArb,
      newRole: fc.constantFrom<ValidUserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
    });

    // Property: Valid roles should always succeed
    fc.assert(
      fc.property(currentUserArb, validRoleUpdateArb, (currentUser, input) => {
        const updatedUser = updateUserRole(input, currentUser);
        
        // Verify the role was updated successfully
        expect(updatedUser).toBeDefined();
        expect(updatedUser.role).toBe(input.newRole);
        expect(FIXED_ROLES).toContain(updatedUser.role);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 18 (Invalid Role Rejection): Invalid roles are always rejected', () => {
    // Arbitrary for generating current users
    const currentUserArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<ValidUserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
      created_at: fc.date().map(d => d.toISOString()),
    });

    // Arbitrary for generating INVALID role values
    const invalidRoleArb = fc.oneof(
      fc.string({ minLength: 1, maxLength: 50 }).filter(s => !FIXED_ROLES.includes(s as ValidUserRole)),
      fc.constant('Admin'),
      fc.constant('SuperUser'),
      fc.constant('Manager'),
      fc.constant('Contractor'), // Missing "Main-" or "Sub-"
      fc.constant('Coordinator'), // Missing "Project"
      fc.constant('main-contractor'), // Wrong case
      fc.constant('PROJECT COORDINATOR'), // Wrong case
      fc.constant(''),
      fc.constant('   '), // Whitespace
    );

    const invalidRoleUpdateArb = fc.record({
      userId: fc.uuid(),
      newRole: invalidRoleArb,
    });

    // Property: Invalid roles should always be rejected
    fc.assert(
      fc.property(currentUserArb, invalidRoleUpdateArb, (currentUser, input) => {
        expect(() => updateUserRole(input, currentUser)).toThrow(
          /Invalid role/
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 18 (Exhaustive Valid Role Coverage): All four fixed roles are accepted', () => {
    // Arbitrary for generating current users
    const currentUserArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<ValidUserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
      created_at: fc.date().map(d => d.toISOString()),
    });

    // Test each valid role explicitly
    for (const validRole of FIXED_ROLES) {
      const roleUpdateArb = fc.record({
        userId: fc.uuid(),
        newRole: fc.constant(validRole),
      });

      fc.assert(
        fc.property(currentUserArb, roleUpdateArb, (currentUser, input) => {
          const updatedUser = updateUserRole(input, currentUser);
          
          expect(updatedUser.role).toBe(validRole);
          expect(FIXED_ROLES).toContain(updatedUser.role);

          return true;
        }),
        { numRuns: 25 } // 25 runs per role = 100 total
      );
    }
  });

  it('Property 18 (Case Sensitivity): Role values are case-sensitive', () => {
    // Arbitrary for generating current users
    const currentUserArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<ValidUserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
      created_at: fc.date().map(d => d.toISOString()),
    });

    // Arbitrary for generating case-variant role values
    const caseVariantRoleArb = fc.oneof(
      fc.constant('main-contractor'),
      fc.constant('MAIN-CONTRACTOR'),
      fc.constant('Main-contractor'),
      fc.constant('project coordinator'),
      fc.constant('PROJECT COORDINATOR'),
      fc.constant('Project coordinator'),
      fc.constant('sub-contractor'),
      fc.constant('SUB-CONTRACTOR'),
      fc.constant('Sub-contractor'),
      fc.constant('client'),
      fc.constant('CLIENT'),
      fc.constant('Client'),
    );

    const roleUpdateArb = fc.record({
      userId: fc.uuid(),
      newRole: caseVariantRoleArb,
    });

    // Property: Case variants should be rejected
    fc.assert(
      fc.property(currentUserArb, roleUpdateArb, (currentUser, input) => {
        // Only exact case matches should succeed
        if (FIXED_ROLES.includes(input.newRole as ValidUserRole)) {
          const updatedUser = updateUserRole(input, currentUser);
          expect(updatedUser.role).toBe(input.newRole);
        } else {
          expect(() => updateUserRole(input, currentUser)).toThrow(
            /Invalid role/
          );
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 18 (Whitespace Handling): Roles with extra whitespace are rejected', () => {
    // Arbitrary for generating current users
    const currentUserArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<ValidUserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
      created_at: fc.date().map(d => d.toISOString()),
    });

    // Arbitrary for generating roles with whitespace
    const whitespaceRoleArb = fc.oneof(
      fc.constant(' Main-Contractor'),
      fc.constant('Main-Contractor '),
      fc.constant(' Main-Contractor '),
      fc.constant('  Project Coordinator'),
      fc.constant('Project Coordinator  '),
      fc.constant('  Project Coordinator  '),
      fc.constant(' Sub-Contractor'),
      fc.constant('Sub-Contractor '),
      fc.constant(' Client'),
      fc.constant('Client '),
    );

    const roleUpdateArb = fc.record({
      userId: fc.uuid(),
      newRole: whitespaceRoleArb,
    });

    // Property: Roles with extra whitespace should be rejected
    fc.assert(
      fc.property(currentUserArb, roleUpdateArb, (currentUser, input) => {
        expect(() => updateUserRole(input, currentUser)).toThrow(
          /Invalid role/
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 18 (Empty and Null Values): Empty or null roles are rejected', () => {
    // Arbitrary for generating current users
    const currentUserArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<ValidUserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
      created_at: fc.date().map(d => d.toISOString()),
    });

    // Arbitrary for generating empty/null role values
    const emptyRoleArb = fc.oneof(
      fc.constant(''),
      fc.constant('   '),
      fc.constant('\t'),
      fc.constant('\n'),
    );

    const roleUpdateArb = fc.record({
      userId: fc.uuid(),
      newRole: emptyRoleArb,
    });

    // Property: Empty or null roles should be rejected
    fc.assert(
      fc.property(currentUserArb, roleUpdateArb, (currentUser, input) => {
        expect(() => updateUserRole(input, currentUser)).toThrow(
          /Invalid role/
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 18 (Similar Role Names): Similar but incorrect role names are rejected', () => {
    // Arbitrary for generating current users
    const currentUserArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<ValidUserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
      created_at: fc.date().map(d => d.toISOString()),
    });

    // Arbitrary for generating similar but incorrect role names
    const similarRoleArb = fc.oneof(
      fc.constant('Contractor'), // Missing "Main-" or "Sub-"
      fc.constant('Main Contractor'), // Space instead of hyphen
      fc.constant('MainContractor'), // No hyphen
      fc.constant('Coordinator'), // Missing "Project"
      fc.constant('Project-Coordinator'), // Hyphen instead of space
      fc.constant('ProjectCoordinator'), // No space
      fc.constant('Sub Contractor'), // Space instead of hyphen
      fc.constant('SubContractor'), // No hyphen
      fc.constant('Customer'), // Similar to Client
      fc.constant('User'), // Generic
    );

    const roleUpdateArb = fc.record({
      userId: fc.uuid(),
      newRole: similarRoleArb,
    });

    // Property: Similar but incorrect role names should be rejected
    fc.assert(
      fc.property(currentUserArb, roleUpdateArb, (currentUser, input) => {
        expect(() => updateUserRole(input, currentUser)).toThrow(
          /Invalid role/
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 18 (Multiple Updates): Role restriction applies to all update attempts', () => {
    // Arbitrary for generating current users
    const currentUserArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<ValidUserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
      created_at: fc.date().map(d => d.toISOString()),
    });

    // Arbitrary for generating multiple role updates
    const roleUpdatesArb = fc.array(
      fc.record({
        userId: fc.uuid(),
        newRole: fc.oneof(
          fc.constantFrom<ValidUserRole>(
            'Main-Contractor',
            'Project Coordinator',
            'Sub-Contractor',
            'Client'
          ),
          fc.string({ minLength: 1, maxLength: 50 }).filter(s => !FIXED_ROLES.includes(s as ValidUserRole))
        ),
      }),
      { minLength: 1, maxLength: 5 }
    );

    // Property: Role restriction applies consistently across multiple updates
    fc.assert(
      fc.property(currentUserArb, roleUpdatesArb, (currentUser, updates) => {
        let user = currentUser;

        for (const update of updates) {
          if (FIXED_ROLES.includes(update.newRole as ValidUserRole)) {
            // Valid role should succeed
            user = updateUserRole(update, user);
            expect(user.role).toBe(update.newRole);
          } else {
            // Invalid role should fail
            expect(() => updateUserRole(update, user)).toThrow(
              /Invalid role/
            );
          }
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 18 (Role Transition Matrix): Any valid role can transition to any other valid role', () => {
    // Test all possible role transitions
    for (const fromRole of FIXED_ROLES) {
      for (const toRole of FIXED_ROLES) {
        const currentUser: User = {
          id: 'test-user-id',
          name: 'Test User',
          role: fromRole,
          created_at: new Date().toISOString(),
        };

        const input: RoleUpdateInput = {
          userId: 'test-user-id',
          newRole: toRole,
        };

        // All transitions between valid roles should succeed
        const updatedUser = updateUserRole(input, currentUser);
        expect(updatedUser.role).toBe(toRole);
      }
    }
  });
});
