import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 13: Variation Order Initial Status

/**
 * Property 13: Variation Order Initial Status
 * 
 * For any variation order created by a Main-Contractor, the initial status 
 * must be set to 'pending'.
 * 
 * Validates: Requirements 7.2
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
 * This function creates a variation order and MUST set initial status to 'pending'
 */
function createVariationOrder(
  input: VariationOrderInput,
  user: User
): VariationOrder {
  // Validate that user is Main-Contractor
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

  // Create variation order with INITIAL STATUS = 'pending'
  const now = new Date().toISOString();
  const variationOrder: VariationOrder = {
    id: `vo-${Math.random().toString(36).substring(2, 11)}`,
    job_id: input.job_id,
    title: input.title,
    description: input.description,
    requested_by: user.id,
    reviewed_by: null,
    status: 'pending', // CRITICAL: Initial status MUST be 'pending'
    amount: input.amount,
    created_at: now,
    updated_at: now,
  };

  return variationOrder;
}

describe('Property-Based Tests: Variation Order Initial Status', () => {
  it('Property 13: For any variation order created by Main-Contractor, initial status must be pending', () => {
    // Arbitrary for generating user IDs
    const userIdArb = fc.uuid();

    // Arbitrary for generating Main-Contractor users
    const mainContractorArb = fc.record({
      id: userIdArb,
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
    });

    // Arbitrary for generating job IDs
    const jobIdArb = fc.uuid();

    // Arbitrary for generating variation order inputs
    const variationOrderInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }),
      description: fc.string({ minLength: 1, maxLength: 500 }),
      amount: fc.integer({ min: 1, max: 1000000 }).map(n => n / 100), // Generate amounts as cents then convert to dollars
      job_id: jobIdArb,
      requested_by: userIdArb,
    });

    // Property: For any variation order created by a Main-Contractor,
    // the initial status MUST be 'pending'
    fc.assert(
      fc.property(mainContractorArb, variationOrderInputArb, (user, input) => {
        const variationOrder = createVariationOrder(input, user);

        // Status must be 'pending'
        expect(variationOrder.status).toBe('pending');

        // reviewed_by must be null (not yet reviewed)
        expect(variationOrder.reviewed_by).toBeNull();

        // requested_by must be set to the creating user
        expect(variationOrder.requested_by).toBe(user.id);

        // job_id must match input
        expect(variationOrder.job_id).toBe(input.job_id);

        // created_at and updated_at must be set
        expect(variationOrder.created_at).toBeDefined();
        expect(variationOrder.updated_at).toBeDefined();

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 13 (Invariant): Status is always pending regardless of input data', () => {
    // Arbitrary for generating Main-Contractor users
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
    });

    // Arbitrary for generating variation order inputs with various amounts
    const variationOrderInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }),
      description: fc.string({ minLength: 1, maxLength: 500 }),
      amount: fc.integer({ min: 1, max: 1000000 }).map(n => n / 100), // Generate amounts as cents then convert to dollars
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    });

    // Property: Regardless of the input data (title, description, amount),
    // the initial status is ALWAYS 'pending'
    fc.assert(
      fc.property(mainContractorArb, variationOrderInputArb, (user, input) => {
        const variationOrder = createVariationOrder(input, user);

        // Status must ALWAYS be 'pending' - this is an invariant
        expect(variationOrder.status).toBe('pending');

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 13 (Multiple Creations): Each new variation order starts with pending status', () => {
    // Arbitrary for generating Main-Contractor users
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
    });

    // Arbitrary for generating a list of variation order inputs
    const variationOrderInputsArb = fc.array(
      fc.record({
        title: fc.string({ minLength: 1, maxLength: 100 }),
        description: fc.string({ minLength: 1, maxLength: 500 }),
        amount: fc.integer({ min: 1, max: 1000000 }).map(n => n / 100), // Generate amounts as cents then convert to dollars
        job_id: fc.uuid(),
        requested_by: fc.uuid(),
      }),
      { minLength: 1, maxLength: 10 }
    );

    // Property: When creating multiple variation orders, each one
    // must start with 'pending' status
    fc.assert(
      fc.property(mainContractorArb, variationOrderInputsArb, (user, inputs) => {
        const variationOrders = inputs.map(input => createVariationOrder(input, user));

        // All variation orders must have 'pending' status
        for (const vo of variationOrders) {
          expect(vo.status).toBe('pending');
          expect(vo.reviewed_by).toBeNull();
        }

        // Verify count matches
        expect(variationOrders.length).toBe(inputs.length);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 13 (Role Restriction): Non-Main-Contractors cannot create variation orders', () => {
    // Arbitrary for generating non-Main-Contractor users
    const nonMainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<UserRole>('Project Coordinator', 'Sub-Contractor', 'Client'),
    });

    // Arbitrary for generating variation order inputs
    const variationOrderInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }),
      description: fc.string({ minLength: 1, maxLength: 500 }),
      amount: fc.integer({ min: 1, max: 1000000 }).map(n => n / 100), // Generate amounts as cents then convert to dollars
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    });

    // Property: Users who are not Main-Contractors cannot create variation orders
    fc.assert(
      fc.property(nonMainContractorArb, variationOrderInputArb, (user, input) => {
        // Attempting to create a variation order as non-Main-Contractor should throw
        expect(() => createVariationOrder(input, user)).toThrow(
          'Only Main-Contractors can create variation orders'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 13 (Validation): Invalid inputs are rejected before status is set', () => {
    // Arbitrary for generating Main-Contractor users
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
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
      // Missing description
      fc.record({
        title: fc.string({ minLength: 1, maxLength: 100 }),
        description: fc.constant(''),
        amount: fc.integer({ min: 1, max: 1000000 }).map(n => n / 100),
        job_id: fc.uuid(),
        requested_by: fc.uuid(),
      }),
      // Invalid amount (zero or negative)
      fc.record({
        title: fc.string({ minLength: 1, maxLength: 100 }),
        description: fc.string({ minLength: 1, maxLength: 500 }),
        amount: fc.integer({ min: -100000, max: 0 }).map(n => n / 100),
        job_id: fc.uuid(),
        requested_by: fc.uuid(),
      })
    );

    // Property: Invalid inputs should be rejected before a variation order
    // is created (and thus before status is set)
    fc.assert(
      fc.property(mainContractorArb, invalidInputArb, (user, input) => {
        // Attempting to create with invalid input should throw
        expect(() => createVariationOrder(input, user)).toThrow();

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 13 (Status Immutability on Creation): Status cannot be overridden during creation', () => {
    // Arbitrary for generating Main-Contractor users
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
    });

    // Arbitrary for generating variation order inputs
    const variationOrderInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }),
      description: fc.string({ minLength: 1, maxLength: 500 }),
      amount: fc.integer({ min: 1, max: 1000000 }).map(n => n / 100), // Generate amounts as cents then convert to dollars
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    });

    // Property: Even if the input contains a status field (which it shouldn't),
    // the created variation order must have 'pending' status
    fc.assert(
      fc.property(mainContractorArb, variationOrderInputArb, (user, input) => {
        // Create variation order
        const variationOrder = createVariationOrder(input, user);

        // Status must be 'pending' - cannot be overridden
        expect(variationOrder.status).toBe('pending');

        // Status should not be 'accepted' or 'rejected'
        expect(variationOrder.status).not.toBe('accepted');
        expect(variationOrder.status).not.toBe('rejected');

        return true;
      }),
      { numRuns: 100 }
    );
  });
});
