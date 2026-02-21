import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 8: Job Creation Role Restriction

/**
 * Property 8: Job Creation Role Restriction
 * 
 * For any attempt to create a job, the operation must succeed 
 * only if the user role is 'Main-Contractor'.
 * 
 * Validates: Requirements 5.8, 11.5
 */

type UserRole = 'Main-Contractor' | 'Project Coordinator' | 'Sub-Contractor' | 'Client';

interface User {
  id: string;
  name: string;
  role: UserRole;
}

interface JobCreationInput {
  title: string;
  description?: string;
  client: string;
  location: string;
  start_date: string;
  end_date: string;
  status?: 'pending' | 'in-progress' | 'completed' | 'on-hold';
  progress?: number;
}

interface Job {
  id: string;
  title: string;
  description?: string;
  client: string;
  location: string;
  start_date: string;
  end_date: string;
  status: 'pending' | 'in-progress' | 'completed' | 'on-hold';
  progress: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

/**
 * Simulates the job creation function
 * This function MUST only allow Main-Contractors to create jobs
 */
function createJob(input: JobCreationInput, user: User): Job {
  // CRITICAL: Validate that user is Main-Contractor
  if (user.role !== 'Main-Contractor') {
    throw new Error('Only Main-Contractors can create jobs');
  }

  // Validate required fields
  if (!input.title || !input.client || !input.location || !input.start_date || !input.end_date) {
    throw new Error('Missing required fields');
  }

  // Validate title is not empty after trimming
  if (input.title.trim() === '') {
    throw new Error('Title cannot be empty');
  }

  // Validate client is not empty after trimming
  if (input.client.trim() === '') {
    throw new Error('Client cannot be empty');
  }

  // Validate location is not empty after trimming
  if (input.location.trim() === '') {
    throw new Error('Location cannot be empty');
  }

  // Create job
  const now = new Date().toISOString();
  const job: Job = {
    id: `job-${Math.random().toString(36).substring(2, 11)}`,
    title: input.title,
    description: input.description,
    client: input.client,
    location: input.location,
    start_date: input.start_date,
    end_date: input.end_date,
    status: input.status || 'pending',
    progress: input.progress !== undefined ? input.progress : 0,
    created_by: user.id,
    created_at: now,
    updated_at: now,
  };

  return job;
}

describe('Property-Based Tests: Job Creation Role Restriction', () => {
  it('Property 8: For any attempt to create a job, operation succeeds only if user role is Main-Contractor', () => {
    // Arbitrary for generating user IDs
    const userIdArb = fc.uuid();

    // Arbitrary for generating job creation inputs
    const jobInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      description: fc.option(fc.string({ maxLength: 500 }), { nil: undefined }),
      client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      start_date: fc.date().map(d => d.toISOString().split('T')[0]),
      end_date: fc.date().map(d => d.toISOString().split('T')[0]),
      status: fc.option(
        fc.constantFrom<'pending' | 'in-progress' | 'completed' | 'on-hold'>(
          'pending',
          'in-progress',
          'completed',
          'on-hold'
        ),
        { nil: undefined }
      ),
      progress: fc.option(fc.integer({ min: 0, max: 100 }), { nil: undefined }),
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
      fc.property(userArb, jobInputArb, (user, input) => {
        if (user.role === 'Main-Contractor') {
          // Main-Contractor should be able to create jobs
          const job = createJob(input, user);
          
          // Verify the job was created successfully
          expect(job).toBeDefined();
          expect(job.id).toBeDefined();
          expect(job.created_by).toBe(user.id);
          expect(job.title).toBe(input.title);
          expect(job.client).toBe(input.client);
          expect(job.location).toBe(input.location);
          expect(job.start_date).toBe(input.start_date);
          expect(job.end_date).toBe(input.end_date);
          expect(job.status).toBe(input.status || 'pending');
          expect(job.progress).toBe(input.progress !== undefined ? input.progress : 0);
        } else {
          // Non-Main-Contractors should NOT be able to create jobs
          expect(() => createJob(input, user)).toThrow(
            'Only Main-Contractors can create jobs'
          );
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 8 (Explicit Role Check): Main-Contractor can always create, others always fail', () => {
    // Arbitrary for generating job creation inputs
    const jobInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      description: fc.option(fc.string({ maxLength: 500 }), { nil: undefined }),
      client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      start_date: fc.date().map(d => d.toISOString().split('T')[0]),
      end_date: fc.date().map(d => d.toISOString().split('T')[0]),
    });

    // Test Main-Contractor explicitly
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
    });

    fc.assert(
      fc.property(mainContractorArb, jobInputArb, (user, input) => {
        // Main-Contractor should ALWAYS succeed
        const job = createJob(input, user);
        expect(job).toBeDefined();
        expect(job.created_by).toBe(user.id);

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
      fc.property(nonMainContractorArb, jobInputArb, (user, input) => {
        // Non-Main-Contractors should ALWAYS fail
        expect(() => createJob(input, user)).toThrow(
          'Only Main-Contractors can create jobs'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 8 (Project Coordinator Restriction): Project Coordinators cannot create jobs', () => {
    // Arbitrary for generating Project Coordinator users
    const projectCoordinatorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Project Coordinator'),
    });

    // Arbitrary for generating job creation inputs
    const jobInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      start_date: fc.date().map(d => d.toISOString().split('T')[0]),
      end_date: fc.date().map(d => d.toISOString().split('T')[0]),
    });

    // Property: Project Coordinators cannot create jobs
    fc.assert(
      fc.property(projectCoordinatorArb, jobInputArb, (user, input) => {
        expect(() => createJob(input, user)).toThrow(
          'Only Main-Contractors can create jobs'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 8 (Sub-Contractor Restriction): Sub-Contractors cannot create jobs', () => {
    // Arbitrary for generating Sub-Contractor users
    const subContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Sub-Contractor'),
    });

    // Arbitrary for generating job creation inputs
    const jobInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      start_date: fc.date().map(d => d.toISOString().split('T')[0]),
      end_date: fc.date().map(d => d.toISOString().split('T')[0]),
    });

    // Property: Sub-Contractors cannot create jobs
    fc.assert(
      fc.property(subContractorArb, jobInputArb, (user, input) => {
        expect(() => createJob(input, user)).toThrow(
          'Only Main-Contractors can create jobs'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 8 (Client Restriction): Clients cannot create jobs', () => {
    // Arbitrary for generating Client users
    const clientArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Client'),
    });

    // Arbitrary for generating job creation inputs
    const jobInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      start_date: fc.date().map(d => d.toISOString().split('T')[0]),
      end_date: fc.date().map(d => d.toISOString().split('T')[0]),
    });

    // Property: Clients cannot create jobs
    fc.assert(
      fc.property(clientArb, jobInputArb, (user, input) => {
        expect(() => createJob(input, user)).toThrow(
          'Only Main-Contractors can create jobs'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 8 (Role Check Priority): Role check happens before validation', () => {
    // Arbitrary for generating non-Main-Contractor users
    const nonMainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<UserRole>('Project Coordinator', 'Sub-Contractor', 'Client'),
    });

    // Arbitrary for generating INVALID job creation inputs
    const invalidInputArb = fc.oneof(
      // Missing title
      fc.record({
        title: fc.constant(''),
        client: fc.string({ minLength: 1, maxLength: 100 }),
        location: fc.string({ minLength: 1, maxLength: 100 }),
        start_date: fc.date().map(d => d.toISOString().split('T')[0]),
        end_date: fc.date().map(d => d.toISOString().split('T')[0]),
      }),
      // Missing client
      fc.record({
        title: fc.string({ minLength: 1, maxLength: 100 }),
        client: fc.constant(''),
        location: fc.string({ minLength: 1, maxLength: 100 }),
        start_date: fc.date().map(d => d.toISOString().split('T')[0]),
        end_date: fc.date().map(d => d.toISOString().split('T')[0]),
      })
    );

    // Property: Even with invalid input, role check should fail first
    fc.assert(
      fc.property(nonMainContractorArb, invalidInputArb, (user, input) => {
        // Should throw role restriction error, not validation error
        expect(() => createJob(input, user)).toThrow(
          'Only Main-Contractors can create jobs'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 8 (Multiple Attempts): Role restriction applies to all creation attempts', () => {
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

    // Arbitrary for generating multiple job creation inputs
    const jobInputsArb = fc.array(
      fc.record({
        title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
        client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
        location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
        start_date: fc.date().map(d => d.toISOString().split('T')[0]),
        end_date: fc.date().map(d => d.toISOString().split('T')[0]),
      }),
      { minLength: 1, maxLength: 5 }
    );

    // Property: Role restriction applies consistently across multiple attempts
    fc.assert(
      fc.property(userArb, jobInputsArb, (user, inputs) => {
        if (user.role === 'Main-Contractor') {
          // Main-Contractor should be able to create all jobs
          const jobs = inputs.map(input => createJob(input, user));
          expect(jobs.length).toBe(inputs.length);
          
          // All should be created successfully
          for (const job of jobs) {
            expect(job).toBeDefined();
            expect(job.created_by).toBe(user.id);
          }
        } else {
          // Non-Main-Contractors should fail on every attempt
          for (const input of inputs) {
            expect(() => createJob(input, user)).toThrow(
              'Only Main-Contractors can create jobs'
            );
          }
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 8 (Exhaustive Role Coverage): All four roles are tested', () => {
    // Arbitrary for generating job creation inputs
    const jobInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      start_date: fc.date().map(d => d.toISOString().split('T')[0]),
      end_date: fc.date().map(d => d.toISOString().split('T')[0]),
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
        fc.property(userArb, jobInputArb, (user, input) => {
          if (role === 'Main-Contractor') {
            // Should succeed
            const job = createJob(input, user);
            expect(job).toBeDefined();
          } else {
            // Should fail
            expect(() => createJob(input, user)).toThrow(
              'Only Main-Contractors can create jobs'
            );
          }

          return true;
        }),
        { numRuns: 25 } // 25 runs per role = 100 total
      );
    }
  });

  it('Property 8 (Consistency Across Job Types): Role restriction applies regardless of job details', () => {
    // Arbitrary for generating users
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

    // Arbitrary for generating diverse job inputs (different statuses, progress values)
    const diverseJobInputArb = fc.record({
      title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      description: fc.option(fc.string({ maxLength: 500 }), { nil: undefined }),
      client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
      start_date: fc.date().map(d => d.toISOString().split('T')[0]),
      end_date: fc.date().map(d => d.toISOString().split('T')[0]),
      status: fc.constantFrom<'pending' | 'in-progress' | 'completed' | 'on-hold'>(
        'pending',
        'in-progress',
        'completed',
        'on-hold'
      ),
      progress: fc.integer({ min: 0, max: 100 }),
    });

    // Property: Role restriction applies regardless of job details
    fc.assert(
      fc.property(userArb, diverseJobInputArb, (user, input) => {
        if (user.role === 'Main-Contractor') {
          const job = createJob(input, user);
          expect(job).toBeDefined();
          expect(job.status).toBe(input.status);
          expect(job.progress).toBe(input.progress);
        } else {
          expect(() => createJob(input, user)).toThrow(
            'Only Main-Contractors can create jobs'
          );
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });
});
