import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 14: Variation Order Status Transition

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

function reviewVariationOrder(
  variationOrder: VariationOrder,
  reviewer: User,
  reviewInput: ReviewInput
): VariationOrder {
  if (reviewer.role !== 'Client') {
    throw new Error('Only Clients can review variation orders');
  }

  if (variationOrder.status !== 'pending') {
    throw new Error('Only pending variation orders can be reviewed');
  }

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

describe('Property-Based Tests: Variation Order Status Transition', () => {
  it('Property 14: For any variation order reviewed by Client, status and reviewed_by must be set correctly', () => {
    const clientArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Client'),
    });

    const pendingVOArb = fc.record({
      id: fc.uuid(),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    }).map(({ id, job_id, requested_by }) => 
      createPendingVariationOrder(id, job_id, requested_by)
    );

    const reviewActionArb = fc.constantFrom<ReviewAction>('accepted', 'rejected');
    const commentArb = fc.option(fc.string({ minLength: 1, maxLength: 200 }), { nil: undefined });

    fc.assert(
      fc.property(clientArb, pendingVOArb, reviewActionArb, commentArb, (client, vo, action, comment) => {
        const reviewInput: ReviewInput = { action, comment };
        const reviewedVO = reviewVariationOrder(vo, client, reviewInput);

        expect(reviewedVO.status).toBe(action);
        expect(reviewedVO.reviewed_by).toBe(client.id);
        expect(reviewedVO.id).toBe(vo.id);
        expect(reviewedVO.job_id).toBe(vo.job_id);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 14 (Accept Transition): Accepting a variation order sets status to accepted', () => {
    const clientArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Client'),
    });

    const pendingVOArb = fc.record({
      id: fc.uuid(),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    }).map(({ id, job_id, requested_by }) => 
      createPendingVariationOrder(id, job_id, requested_by)
    );

    fc.assert(
      fc.property(clientArb, pendingVOArb, (client, vo) => {
        const reviewInput: ReviewInput = { action: 'accepted' };
        const reviewedVO = reviewVariationOrder(vo, client, reviewInput);

        expect(reviewedVO.status).toBe('accepted');
        expect(reviewedVO.reviewed_by).toBe(client.id);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 14 (Reject Transition): Rejecting a variation order sets status to rejected', () => {
    const clientArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Client'),
    });

    const pendingVOArb = fc.record({
      id: fc.uuid(),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    }).map(({ id, job_id, requested_by }) => 
      createPendingVariationOrder(id, job_id, requested_by)
    );

    fc.assert(
      fc.property(clientArb, pendingVOArb, (client, vo) => {
        const reviewInput: ReviewInput = { action: 'rejected' };
        const reviewedVO = reviewVariationOrder(vo, client, reviewInput);

        expect(reviewedVO.status).toBe('rejected');
        expect(reviewedVO.reviewed_by).toBe(client.id);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 14 (Role Restriction): Non-Clients cannot review variation orders', () => {
    const nonClientArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<UserRole>('Main-Contractor', 'Project Coordinator', 'Sub-Contractor'),
    });

    const pendingVOArb = fc.record({
      id: fc.uuid(),
      job_id: fc.uuid(),
      requested_by: fc.uuid(),
    }).map(({ id, job_id, requested_by }) => 
      createPendingVariationOrder(id, job_id, requested_by)
    );

    const reviewActionArb = fc.constantFrom<ReviewAction>('accepted', 'rejected');

    fc.assert(
      fc.property(nonClientArb, pendingVOArb, reviewActionArb, (user, vo, action) => {
        const reviewInput: ReviewInput = { action };

        expect(() => reviewVariationOrder(vo, user, reviewInput)).toThrow(
          'Only Clients can review variation orders'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 14 (Status Restriction): Only pending variation orders can be reviewed', () => {
    const clientArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Client'),
    });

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

    fc.assert(
      fc.property(clientArb, nonPendingVOArb, reviewActionArb, (client, vo, action) => {
        const reviewInput: ReviewInput = { action };

        expect(() => reviewVariationOrder(vo, client, reviewInput)).toThrow(
          'Only pending variation orders can be reviewed'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });
});
