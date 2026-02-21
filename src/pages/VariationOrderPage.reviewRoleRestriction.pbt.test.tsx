import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 16: Variation Order Review Role Restriction

/**
 * Property 16: Variation Order Review Role Restriction
 * 
 * For any attempt to accept or decline a variation order, the operation must 
 * succeed only if the user role is 'Client'.
 * 
 * **Validates: Requirements 11.7**
 */

type UserRole = 'Main-Contractor' | 'Project Coordinator' | 'Sub-Contractor' | 'Client';

interface User {
  id: string;
  name: string;
  role: UserRole;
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
  review_comment: string | null;
  created_at: string;
  updated_at: string;
}

type ReviewAction = 'accepted' | 'rejected';

interface ReviewInput {
  action: ReviewAction;
  comment?: string;
}

/**
 * Simulates the variation order review function
 * This function MUST only allow Clients to review (accept/decline) variation orders
 */
function reviewVariationOrder(
  variationOrder: VariationOrder,
  reviewer: User,
  reviewInput: ReviewInput
): VariationOrder {
  // CRITICAL: Only Clients can review variation orders
  if (reviewer.role !== 'Client') {
    throw new Error('Only Clients can review variation orders');
  }

  // Validate that the variation order is in pending status
  if (variationOrder.status !== 'pending') {
    throw new Error('Only pending variation orders can be reviewed');
  }

  // Update the variation order with review details
  const now = new Date().toISOString();
  const updatedOrder: VariationOrder = {
    ...variationOrder,
    status: reviewInput.action,
    reviewed_by: reviewer.id,
    review_comment: reviewInput.comment || null,
    updated_at: now,
  };

  return updatedOrder;
}

/**
 * Helper function to create a pending variation order for testing
 */
function createPendingVariationOrder(
  id: string,
  jobId: string,
  requestedBy: string
): VariationOrder {
  const now = new Date().toISOString();
  return {
    id,
    job_id: jobId,
    title: 'Test Variation Order',
    description: 'Test description',
    requested_by: requestedBy,
    reviewed_by: null,
    status: 'pending',
    amount: 1000,
    review_comment: null,
    created_at: now,
    updated_at: now,
  };
}

describe('Property-Based Tests: Variation Order Review Role Restriction', () => {
  it('Property 16: For any attempt to review a variation order, operation succeeds only if user role is Client', () => {
    // Arbitrary for generating users with ANY role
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

    // Arbitrary for generating pending variation orders
    const pendingVOArb = fc.record({
      id: fc.uuid(),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    }).map(({ id, job_id, requested_by }) => 
      createPendingVariationOrder(id, job_id, requested_by)
    );

    // Arbitrary for generating review actions
    const reviewActionArb = fc.constantFrom<ReviewAction>('accepted', 'rejected');
    const commentArb = fc.option(fc.string({ minLength: 1, maxLength: 200 }), { nil: undefined });

    // Property: For any user and review action, operation succeeds ONLY if role is Client
    fc.assert(
      fc.property(userArb, pendingVOArb, reviewActionArb, commentArb, (user, vo, action, comment) => {
        const reviewInput: ReviewInput = { action, comment };

        if (user.role === 'Client') {
          // Clients should be able to review variation orders
          const reviewedVO = reviewVariationOrder(vo, user, reviewInput);
          
          // Verify the review was successful
          expect(reviewedVO).toBeDefined();
          expect(reviewedVO.status).toBe(action);
          expect(reviewedVO.reviewed_by).toBe(user.id);
          expect(reviewedVO.id).toBe(vo.id);
          expect(reviewedVO.job_id).toBe(vo.job_id);
        } else {
          // Non-Clients should NOT be able to review variation orders
          expect(() => reviewVariationOrder(vo, user, reviewInput)).toThrow(
            'Only Clients can review variation orders'
          );
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 16 (Client Accept): Clients can accept variation orders', () => {
    // Arbitrary for generating Client users
    const clientArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Client'),
    });

    // Arbitrary for generating pending variation orders
    const pendingVOArb = fc.record({
      id: fc.uuid(),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    }).map(({ id, job_id, requested_by }) => 
      createPendingVariationOrder(id, job_id, requested_by)
    );

    const commentArb = fc.option(fc.string({ minLength: 1, maxLength: 200 }), { nil: undefined });

    // Property: Clients can accept variation orders
    fc.assert(
      fc.property(clientArb, pendingVOArb, commentArb, (client, vo, comment) => {
        const reviewInput: ReviewInput = { action: 'accepted', comment };
        const reviewedVO = reviewVariationOrder(vo, client, reviewInput);

        expect(reviewedVO.status).toBe('accepted');
        expect(reviewedVO.reviewed_by).toBe(client.id);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 16 (Client Decline): Clients can decline variation orders', () => {
    // Arbitrary for generating Client users
    const clientArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Client'),
    });

    // Arbitrary for generating pending variation orders
    const pendingVOArb = fc.record({
      id: fc.uuid(),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    }).map(({ id, job_id, requested_by }) => 
      createPendingVariationOrder(id, job_id, requested_by)
    );

    const commentArb = fc.option(fc.string({ minLength: 1, maxLength: 200 }), { nil: undefined });

    // Property: Clients can decline variation orders
    fc.assert(
      fc.property(clientArb, pendingVOArb, commentArb, (client, vo, comment) => {
        const reviewInput: ReviewInput = { action: 'rejected', comment };
        const reviewedVO = reviewVariationOrder(vo, client, reviewInput);

        expect(reviewedVO.status).toBe('rejected');
        expect(reviewedVO.reviewed_by).toBe(client.id);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 16 (Main-Contractor Restriction): Main-Contractors cannot review variation orders', () => {
    // Arbitrary for generating Main-Contractor users
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
    });

    // Arbitrary for generating pending variation orders
    const pendingVOArb = fc.record({
      id: fc.uuid(),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    }).map(({ id, job_id, requested_by }) => 
      createPendingVariationOrder(id, job_id, requested_by)
    );

    const reviewActionArb = fc.constantFrom<ReviewAction>('accepted', 'rejected');

    // Property: Main-Contractors cannot review variation orders
    fc.assert(
      fc.property(mainContractorArb, pendingVOArb, reviewActionArb, (user, vo, action) => {
        const reviewInput: ReviewInput = { action };

        expect(() => reviewVariationOrder(vo, user, reviewInput)).toThrow(
          'Only Clients can review variation orders'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 16 (Project Coordinator Restriction): Project Coordinators cannot review variation orders', () => {
    // Arbitrary for generating Project Coordinator users
    const projectCoordinatorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Project Coordinator'),
    });

    // Arbitrary for generating pending variation orders
    const pendingVOArb = fc.record({
      id: fc.uuid(),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    }).map(({ id, job_id, requested_by }) => 
      createPendingVariationOrder(id, job_id, requested_by)
    );

    const reviewActionArb = fc.constantFrom<ReviewAction>('accepted', 'rejected');

    // Property: Project Coordinators cannot review variation orders
    fc.assert(
      fc.property(projectCoordinatorArb, pendingVOArb, reviewActionArb, (user, vo, action) => {
        const reviewInput: ReviewInput = { action };

        expect(() => reviewVariationOrder(vo, user, reviewInput)).toThrow(
          'Only Clients can review variation orders'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 16 (Sub-Contractor Restriction): Sub-Contractors cannot review variation orders', () => {
    // Arbitrary for generating Sub-Contractor users
    const subContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Sub-Contractor'),
    });

    // Arbitrary for generating pending variation orders
    const pendingVOArb = fc.record({
      id: fc.uuid(),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    }).map(({ id, job_id, requested_by }) => 
      createPendingVariationOrder(id, job_id, requested_by)
    );

    const reviewActionArb = fc.constantFrom<ReviewAction>('accepted', 'rejected');

    // Property: Sub-Contractors cannot review variation orders
    fc.assert(
      fc.property(subContractorArb, pendingVOArb, reviewActionArb, (user, vo, action) => {
        const reviewInput: ReviewInput = { action };

        expect(() => reviewVariationOrder(vo, user, reviewInput)).toThrow(
          'Only Clients can review variation orders'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 16 (Exhaustive Role Coverage): All four roles are tested for review restriction', () => {
    // Arbitrary for generating pending variation orders
    const pendingVOArb = fc.record({
      id: fc.uuid(),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    }).map(({ id, job_id, requested_by }) => 
      createPendingVariationOrder(id, job_id, requested_by)
    );

    const reviewActionArb = fc.constantFrom<ReviewAction>('accepted', 'rejected');

    // Test each role explicitly
    const roles: UserRole[] = ['Main-Contractor', 'Project Coordinator', 'Sub-Contractor', 'Client'];

    for (const role of roles) {
      const userArb = fc.record({
        id: fc.uuid(),
        name: fc.string({ minLength: 1, maxLength: 50 }),
        role: fc.constant(role),
      });

      fc.assert(
        fc.property(userArb, pendingVOArb, reviewActionArb, (user, vo, action) => {
          const reviewInput: ReviewInput = { action };

          if (role === 'Client') {
            // Should succeed
            const reviewedVO = reviewVariationOrder(vo, user, reviewInput);
            expect(reviewedVO).toBeDefined();
            expect(reviewedVO.status).toBe(action);
            expect(reviewedVO.reviewed_by).toBe(user.id);
          } else {
            // Should fail
            expect(() => reviewVariationOrder(vo, user, reviewInput)).toThrow(
              'Only Clients can review variation orders'
            );
          }

          return true;
        }),
        { numRuns: 25 } // 25 runs per role = 100 total
      );
    }
  });

  it('Property 16 (Role Check Priority): Role check happens before status validation', () => {
    // Arbitrary for generating non-Client users
    const nonClientArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<UserRole>('Main-Contractor', 'Project Coordinator', 'Sub-Contractor'),
    });

    // Arbitrary for generating NON-PENDING variation orders
    const nonPendingVOArb = fc.record({
      id: fc.uuid(),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
      status: fc.constantFrom<'accepted' | 'rejected'>('accepted', 'rejected'),
    }).map(({ id, job_id, requested_by, status }) => {
      const vo = createPendingVariationOrder(id, job_id, requested_by);
      return { ...vo, status };
    });

    const reviewActionArb = fc.constantFrom<ReviewAction>('accepted', 'rejected');

    // Property: Even with invalid status, role check should fail first
    fc.assert(
      fc.property(nonClientArb, nonPendingVOArb, reviewActionArb, (user, vo, action) => {
        const reviewInput: ReviewInput = { action };

        // Should throw role restriction error, not status validation error
        expect(() => reviewVariationOrder(vo, user, reviewInput)).toThrow(
          'Only Clients can review variation orders'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 16 (Multiple Review Attempts): Role restriction applies to all review attempts', () => {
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

    // Arbitrary for generating multiple pending variation orders
    const pendingVOsArb = fc.array(
      fc.record({
        id: fc.uuid(),
        job_id: fc.uuid(),
        requested_by: fc.uuid(),
      }).map(({ id, job_id, requested_by }) => 
        createPendingVariationOrder(id, job_id, requested_by)
      ),
      { minLength: 1, maxLength: 5 }
    );

    const reviewActionArb = fc.constantFrom<ReviewAction>('accepted', 'rejected');

    // Property: Role restriction applies consistently across multiple review attempts
    fc.assert(
      fc.property(userArb, pendingVOsArb, reviewActionArb, (user, vos, action) => {
        const reviewInput: ReviewInput = { action };

        if (user.role === 'Client') {
          // Client should be able to review all variation orders
          const reviewedVOs = vos.map(vo => reviewVariationOrder(vo, user, reviewInput));
          expect(reviewedVOs.length).toBe(vos.length);
          
          // All should be reviewed successfully
          for (const reviewedVO of reviewedVOs) {
            expect(reviewedVO).toBeDefined();
            expect(reviewedVO.status).toBe(action);
            expect(reviewedVO.reviewed_by).toBe(user.id);
          }
        } else {
          // Non-Clients should fail on every attempt
          for (const vo of vos) {
            expect(() => reviewVariationOrder(vo, user, reviewInput)).toThrow(
              'Only Clients can review variation orders'
            );
          }
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 16 (Accept and Decline): Both accept and decline operations are restricted to Clients', () => {
    // Arbitrary for generating users with ANY role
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

    // Arbitrary for generating pending variation orders
    const pendingVOArb = fc.record({
      id: fc.uuid(),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    }).map(({ id, job_id, requested_by }) => 
      createPendingVariationOrder(id, job_id, requested_by)
    );

    // Property: Both accept and decline operations are restricted to Clients
    fc.assert(
      fc.property(userArb, pendingVOArb, (user, vo) => {
        const acceptInput: ReviewInput = { action: 'accepted' };
        const declineInput: ReviewInput = { action: 'rejected' };

        if (user.role === 'Client') {
          // Client should be able to both accept and decline
          const acceptedVO = reviewVariationOrder(vo, user, acceptInput);
          expect(acceptedVO.status).toBe('accepted');
          expect(acceptedVO.reviewed_by).toBe(user.id);

          // Reset to pending for decline test
          const pendingVO = { ...vo, status: 'pending' as const };
          const declinedVO = reviewVariationOrder(pendingVO, user, declineInput);
          expect(declinedVO.status).toBe('rejected');
          expect(declinedVO.reviewed_by).toBe(user.id);
        } else {
          // Non-Clients should fail for both accept and decline
          expect(() => reviewVariationOrder(vo, user, acceptInput)).toThrow(
            'Only Clients can review variation orders'
          );
          expect(() => reviewVariationOrder(vo, user, declineInput)).toThrow(
            'Only Clients can review variation orders'
          );
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });
});
