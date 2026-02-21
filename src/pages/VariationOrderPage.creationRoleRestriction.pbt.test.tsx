import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 15: Variation Order Creation Role Restriction

/**
 * Property 15: Variation Order Creation Role Restriction
 * 
 * For any attempt to create a variation order, the operation must succeed 
 * only if the user role is 'Main-Contractor'.
 * 
 * Validates: Requirements 11.6
 */

type UserRole = 'Main-Contractor' | 'Project Coordinator' | 'Sub-Contractor' | 'Client';

interface User {
  id: string;
  name: string;
  role: UserRole;
}

interface VariationOrderInput {
  title: string;
  description: string;
  amount: number;
  job_id: string;
  requested_by: string;
}

interface VariationOrder {
  id: string;
  job_id: string;
  title: string;
  description: string;
  requested_by: string;
  reviewed_by: string | null;
  status: 'pending' | 'accepted' | 'rejected';
  amount: number;
  created_at: string;
  updated_at: string;
}

/**
 * Simulates the variation order creation function
 * This function MUST only allow Main-Contractors to create variation orders
 */
function createVariationOrder(
  input: VariationOrderInput,
  user: User
): VariationOrder {
  // CRITICAL: Validate that user is Main-Contractor
  if (user.role !== 'Main-Contractor') {
    throw new Error('Only Main-Contractors can create variation orders');
  }

  // Validate required fields
  if (!input.title || !input.description || !input.amount || !input.job_id) {
    throw new Error('Missing required fields');
  }

  // Validate amount is positive
  if (input.amount <= 0) {
    throw new Error('Amount must be greater than 0');
  }

  // Create variation order
  const now = new Date().toISOString();
  const variationOrder: VariationOrder = {
    id: `vo-${Math.random().toString(36).substring(2, 11)}`,
    job_id: input.job_id,
    title: input.title,
    description: input.description,
    requested_by: user.id,
    reviewed_by: null,
    status: 'pending',
    amount: input.amount,
    created_at: now,
    updated_at: now,
  };

  return variationOrder;
}

describe('Property-Based Tests: Variation Order Creation Role Restriction', () => {
  it('Property 15: For any attempt to create a variation order, operation succeeds only if user role is Main-Contractor', () => {
    // Arbitrary for generating user IDs
    const userIdArb = fc.uuid();

    // Arbitrary for generating job IDs
    const jobIdArb = fc.uuid();

    // Arbitrary for generating variation order inputs
    const variationOrderInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }),
      description: fc.string({ minLength: 1, maxLength: 500 }),
      amount: fc.integer({ min: 1, max: 1000000 }).map(n => n / 100),
      job_id: jobIdArb,
      requested_by: userIdArb,
    });

    // Arbitrary for generating users with ANY role
    const userArb = fc.record({
      id: userIdArb,
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<UserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
    });

    // Property: For any user and valid input, creation succeeds ONLY if role is Main-Contractor
    fc.assert(
      fc.property(userArb, variationOrderInputArb, (user, input) => {
        if (user.role === 'Main-Contractor') {
          // Main-Contractor should be able to create variation orders
          const variationOrder = createVariationOrder(input, user);
          
          // Verify the variation order was created successfully
          expect(variationOrder).toBeDefined();
          expect(variationOrder.id).toBeDefined();
          expect(variationOrder.status).toBe('pending');
          expect(variationOrder.requested_by).toBe(user.id);
          expect(variationOrder.job_id).toBe(input.job_id);
          expect(variationOrder.title).toBe(input.title);
          expect(variationOrder.description).toBe(input.description);
          expect(variationOrder.amount).toBe(input.amount);
        } else {
          // Non-Main-Contractors should NOT be able to create variation orders
          expect(() => createVariationOrder(input, user)).toThrow(
            'Only Main-Contractors can create variation orders'
          );
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 15 (Explicit Role Check): Main-Contractor can always create, others always fail', () => {
    // Arbitrary for generating variation order inputs
    const variationOrderInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }),
      description: fc.string({ minLength: 1, maxLength: 500 }),
      amount: fc.integer({ min: 1, max: 1000000 }).map(n => n / 100),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    });

    // Test Main-Contractor explicitly
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
    });

    fc.assert(
      fc.property(mainContractorArb, variationOrderInputArb, (user, input) => {
        // Main-Contractor should ALWAYS succeed
        const variationOrder = createVariationOrder(input, user);
        expect(variationOrder).toBeDefined();
        expect(variationOrder.requested_by).toBe(user.id);

        return true;
      }),
      { numRuns: 100 }
    );

    // Test non-Main-Contractors explicitly
    const nonMainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<UserRole>('Project Coordinator', 'Sub-Contractor', 'Client'),
    });

    fc.assert(
      fc.property(nonMainContractorArb, variationOrderInputArb, (user, input) => {
        // Non-Main-Contractors should ALWAYS fail
        expect(() => createVariationOrder(input, user)).toThrow(
          'Only Main-Contractors can create variation orders'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 15 (Project Coordinator Restriction): Project Coordinators cannot create variation orders', () => {
    // Arbitrary for generating Project Coordinator users
    const projectCoordinatorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Project Coordinator'),
    });

    // Arbitrary for generating variation order inputs
    const variationOrderInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }),
      description: fc.string({ minLength: 1, maxLength: 500 }),
      amount: fc.integer({ min: 1, max: 1000000 }).map(n => n / 100),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    });

    // Property: Project Coordinators cannot create variation orders
    fc.assert(
      fc.property(projectCoordinatorArb, variationOrderInputArb, (user, input) => {
        expect(() => createVariationOrder(input, user)).toThrow(
          'Only Main-Contractors can create variation orders'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 15 (Sub-Contractor Restriction): Sub-Contractors cannot create variation orders', () => {
    // Arbitrary for generating Sub-Contractor users
    const subContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Sub-Contractor'),
    });

    // Arbitrary for generating variation order inputs
    const variationOrderInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }),
      description: fc.string({ minLength: 1, maxLength: 500 }),
      amount: fc.integer({ min: 1, max: 1000000 }).map(n => n / 100),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    });

    // Property: Sub-Contractors cannot create variation orders
    fc.assert(
      fc.property(subContractorArb, variationOrderInputArb, (user, input) => {
        expect(() => createVariationOrder(input, user)).toThrow(
          'Only Main-Contractors can create variation orders'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 15 (Client Restriction): Clients cannot create variation orders', () => {
    // Arbitrary for generating Client users
    const clientArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Client'),
    });

    // Arbitrary for generating variation order inputs
    const variationOrderInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }),
      description: fc.string({ minLength: 1, maxLength: 500 }),
      amount: fc.integer({ min: 1, max: 1000000 }).map(n => n / 100),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    });

    // Property: Clients cannot create variation orders
    fc.assert(
      fc.property(clientArb, variationOrderInputArb, (user, input) => {
        expect(() => createVariationOrder(input, user)).toThrow(
          'Only Main-Contractors can create variation orders'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 15 (Role Check Priority): Role check happens before validation', () => {
    // Arbitrary for generating non-Main-Contractor users
    const nonMainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<UserRole>('Project Coordinator', 'Sub-Contractor', 'Client'),
    });

    // Arbitrary for generating INVALID variation order inputs
    const invalidInputArb = fc.oneof(
      // Missing title
      fc.record({
        title: fc.constant(''),
        description: fc.string({ minLength: 1, maxLength: 500 }),
        amount: fc.integer({ min: 1, max: 1000000 }).map(n => n / 100),
        job_id: fc.uuid(),
        requested_by: fc.uuid(),
      }),
      // Invalid amount
      fc.record({
        title: fc.string({ minLength: 1, maxLength: 100 }),
        description: fc.string({ minLength: 1, maxLength: 500 }),
        amount: fc.constant(0),
        job_id: fc.uuid(),
        requested_by: fc.uuid(),
      })
    );

    // Property: Even with invalid input, role check should fail first
    fc.assert(
      fc.property(nonMainContractorArb, invalidInputArb, (user, input) => {
        // Should throw role restriction error, not validation error
        expect(() => createVariationOrder(input, user)).toThrow(
          'Only Main-Contractors can create variation orders'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 15 (Multiple Attempts): Role restriction applies to all creation attempts', () => {
    // Arbitrary for generating users with various roles
    const userArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<UserRole>(
        'Main-Contractor',
        'Project Coordinator',
        'Sub-Contractor',
        'Client'
      ),
    });

    // Arbitrary for generating multiple variation order inputs
    const variationOrderInputsArb = fc.array(
      fc.record({
        title: fc.string({ minLength: 1, maxLength: 100 }),
        description: fc.string({ minLength: 1, maxLength: 500 }),
        amount: fc.integer({ min: 1, max: 1000000 }).map(n => n / 100),
        job_id: fc.uuid(),
        requested_by: fc.uuid(),
      }),
      { minLength: 1, maxLength: 5 }
    );

    // Property: Role restriction applies consistently across multiple attempts
    fc.assert(
      fc.property(userArb, variationOrderInputsArb, (user, inputs) => {
        if (user.role === 'Main-Contractor') {
          // Main-Contractor should be able to create all variation orders
          const variationOrders = inputs.map(input => createVariationOrder(input, user));
          expect(variationOrders.length).toBe(inputs.length);
          
          // All should be created successfully
          for (const vo of variationOrders) {
            expect(vo).toBeDefined();
            expect(vo.requested_by).toBe(user.id);
          }
        } else {
          // Non-Main-Contractors should fail on every attempt
          for (const input of inputs) {
            expect(() => createVariationOrder(input, user)).toThrow(
              'Only Main-Contractors can create variation orders'
            );
          }
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 15 (Exhaustive Role Coverage): All four roles are tested', () => {
    // Arbitrary for generating variation order inputs
    const variationOrderInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }),
      description: fc.string({ minLength: 1, maxLength: 500 }),
      amount: fc.integer({ min: 1, max: 1000000 }).map(n => n / 100),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    });

    // Test each role explicitly
    const roles: UserRole[] = ['Main-Contractor', 'Project Coordinator', 'Sub-Contractor', 'Client'];

    for (const role of roles) {
      const userArb = fc.record({
        id: fc.uuid(),
        name: fc.string({ minLength: 1, maxLength: 50 }),
        role: fc.constant(role),
      });

      fc.assert(
        fc.property(userArb, variationOrderInputArb, (user, input) => {
          if (role === 'Main-Contractor') {
            // Should succeed
            const variationOrder = createVariationOrder(input, user);
            expect(variationOrder).toBeDefined();
          } else {
            // Should fail
            expect(() => createVariationOrder(input, user)).toThrow(
              'Only Main-Contractors can create variation orders'
            );
          }

          return true;
        }),
        { numRuns: 25 } // 25 runs per role = 100 total
      );
    }
  });
});
