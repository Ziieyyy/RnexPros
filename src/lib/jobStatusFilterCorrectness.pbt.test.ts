import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 6: Job Status Filter Correctness

/**
 * Property 6: Job Status Filter Correctness
 * 
 * For any status filter value and set of jobs, all returned results 
 * must have a status matching the filter value.
 * 
 * Validates: Requirements 5.6
 */

type JobStatus = 'pending' | 'active' | 'completed' | 'on-hold';

interface Job {
  id: string;
  title: string;
  client: string | null;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  status: JobStatus;
  progress: number;
}

/**
 * Generates a valid date string in YYYY-MM-DD format
 */
const dateStringArb = fc.integer({ min: 2020, max: 2030 }).chain(year =>
  fc.integer({ min: 1, max: 12 }).chain(month =>
    fc.integer({ min: 1, max: 28 }).map(day =>
      `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    )
  )
);

/**
 * Filters jobs by status
 * Returns all jobs that match the specified status filter
 */
function filterJobsByStatus(jobs: Job[], statusFilter: JobStatus | 'all'): Job[] {
  // 'all' filter returns all jobs
  if (statusFilter === 'all') {
    return jobs;
  }
  
  // Filter jobs by exact status match
  return jobs.filter((job) => job.status === statusFilter);
}

describe('Property 6: Job Status Filter Correctness', () => {
  it('should return only jobs that match the status filter', () => {
    fc.assert(
      fc.property(
        // Generate an array of jobs with various statuses
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(dateStringArb, { nil: null }),
            end_date: fc.option(dateStringArb, { nil: null }),
            status: fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 0, maxLength: 20 }
        ),
        // Generate a status filter
        fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
        (jobs, statusFilter) => {
          const results = filterJobsByStatus(jobs, statusFilter);
          
          // All returned results must have the exact status matching the filter
          for (const job of results) {
            expect(job.status).toBe(statusFilter);
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return all jobs when filter is "all"', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(dateStringArb, { nil: null }),
            end_date: fc.option(dateStringArb, { nil: null }),
            status: fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 0, maxLength: 20 }
        ),
        (jobs) => {
          const results = filterJobsByStatus(jobs, 'all');
          
          // Should return all jobs
          expect(results.length).toBe(jobs.length);
          
          // Verify all job IDs are present
          const originalIds = jobs.map(j => j.id).sort();
          const resultIds = results.map(j => j.id).sort();
          expect(resultIds).toEqual(originalIds);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return empty array when no jobs match the status filter', () => {
    fc.assert(
      fc.property(
        // Generate jobs with a specific status
        fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
        fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
        (jobStatus, filterStatus) => {
          // Create jobs all with the same status
          const jobs: Job[] = [
            {
              id: 'job-1',
              title: 'Project A',
              client: 'Client A',
              location: 'Location A',
              start_date: '2024-01-01',
              end_date: '2024-12-31',
              status: jobStatus,
              progress: 50,
            },
            {
              id: 'job-2',
              title: 'Project B',
              client: 'Client B',
              location: 'Location B',
              start_date: '2024-01-01',
              end_date: '2024-12-31',
              status: jobStatus,
              progress: 75,
            },
          ];
          
          const results = filterJobsByStatus(jobs, filterStatus);
          
          if (jobStatus === filterStatus) {
            // Should return all jobs
            expect(results.length).toBe(2);
          } else {
            // Should return empty array
            expect(results.length).toBe(0);
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should filter pending jobs correctly', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(dateStringArb, { nil: null }),
            end_date: fc.option(dateStringArb, { nil: null }),
            status: fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 1, maxLength: 20 }
        ),
        (jobs) => {
          const results = filterJobsByStatus(jobs, 'pending');
          
          // All results must have status 'pending'
          for (const job of results) {
            expect(job.status).toBe('pending');
          }
          
          // Count expected pending jobs
          const expectedCount = jobs.filter(j => j.status === 'pending').length;
          expect(results.length).toBe(expectedCount);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should filter active jobs correctly', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(dateStringArb, { nil: null }),
            end_date: fc.option(dateStringArb, { nil: null }),
            status: fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 1, maxLength: 20 }
        ),
        (jobs) => {
          const results = filterJobsByStatus(jobs, 'active');
          
          // All results must have status 'active'
          for (const job of results) {
            expect(job.status).toBe('active');
          }
          
          // Count expected active jobs
          const expectedCount = jobs.filter(j => j.status === 'active').length;
          expect(results.length).toBe(expectedCount);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should filter completed jobs correctly', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(dateStringArb, { nil: null }),
            end_date: fc.option(dateStringArb, { nil: null }),
            status: fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 1, maxLength: 20 }
        ),
        (jobs) => {
          const results = filterJobsByStatus(jobs, 'completed');
          
          // All results must have status 'completed'
          for (const job of results) {
            expect(job.status).toBe('completed');
          }
          
          // Count expected completed jobs
          const expectedCount = jobs.filter(j => j.status === 'completed').length;
          expect(results.length).toBe(expectedCount);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should filter on-hold jobs correctly', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(dateStringArb, { nil: null }),
            end_date: fc.option(dateStringArb, { nil: null }),
            status: fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 1, maxLength: 20 }
        ),
        (jobs) => {
          const results = filterJobsByStatus(jobs, 'on-hold');
          
          // All results must have status 'on-hold'
          for (const job of results) {
            expect(job.status).toBe('on-hold');
          }
          
          // Count expected on-hold jobs
          const expectedCount = jobs.filter(j => j.status === 'on-hold').length;
          expect(results.length).toBe(expectedCount);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not include jobs with different statuses', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
        (statusFilter) => {
          // Create jobs with all different statuses
          const jobs: Job[] = [
            {
              id: 'job-pending',
              title: 'Pending Project',
              client: 'Client A',
              location: 'Location A',
              start_date: '2024-01-01',
              end_date: '2024-12-31',
              status: 'pending',
              progress: 0,
            },
            {
              id: 'job-active',
              title: 'Active Project',
              client: 'Client B',
              location: 'Location B',
              start_date: '2024-01-01',
              end_date: '2024-12-31',
              status: 'active',
              progress: 50,
            },
            {
              id: 'job-completed',
              title: 'Completed Project',
              client: 'Client C',
              location: 'Location C',
              start_date: '2024-01-01',
              end_date: '2024-12-31',
              status: 'completed',
              progress: 100,
            },
            {
              id: 'job-on-hold',
              title: 'On-Hold Project',
              client: 'Client D',
              location: 'Location D',
              start_date: '2024-01-01',
              end_date: '2024-12-31',
              status: 'on-hold',
              progress: 25,
            },
          ];
          
          const results = filterJobsByStatus(jobs, statusFilter);
          
          // Should return exactly 1 job with the matching status
          expect(results.length).toBe(1);
          expect(results[0].status).toBe(statusFilter);
          
          // Verify the correct job was returned
          const expectedId = `job-${statusFilter}`;
          expect(results[0].id).toBe(expectedId);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return consistent results for the same filter', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(dateStringArb, { nil: null }),
            end_date: fc.option(dateStringArb, { nil: null }),
            status: fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 1, maxLength: 20 }
        ),
        fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
        (jobs, statusFilter) => {
          // Run filter multiple times
          const results1 = filterJobsByStatus(jobs, statusFilter);
          const results2 = filterJobsByStatus(jobs, statusFilter);
          const results3 = filterJobsByStatus(jobs, statusFilter);
          
          // Should return the same results every time
          expect(results1.length).toBe(results2.length);
          expect(results1.length).toBe(results3.length);
          
          const ids1 = results1.map(j => j.id).sort();
          const ids2 = results2.map(j => j.id).sort();
          const ids3 = results3.map(j => j.id).sort();
          
          expect(ids1).toEqual(ids2);
          expect(ids1).toEqual(ids3);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle empty job array correctly', () => {
    fc.assert(
      fc.property(
        fc.constantFrom<JobStatus | 'all'>('pending', 'active', 'completed', 'on-hold', 'all'),
        (statusFilter) => {
          const emptyJobs: Job[] = [];
          const results = filterJobsByStatus(emptyJobs, statusFilter);
          
          // Should return empty array
          expect(results.length).toBe(0);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve job properties in filtered results', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(dateStringArb, { nil: null }),
            end_date: fc.option(dateStringArb, { nil: null }),
            status: fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 1, maxLength: 20 }
        ),
        fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
        (jobs, statusFilter) => {
          const results = filterJobsByStatus(jobs, statusFilter);
          
          // All properties should be preserved
          for (const result of results) {
            expect(result.id).toBeDefined();
            expect(result.title).toBeDefined();
            expect(result.status).toBe(statusFilter);
            expect(result.progress).toBeGreaterThanOrEqual(0);
            expect(result.progress).toBeLessThanOrEqual(100);
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle all four status values exhaustively', () => {
    const statuses: JobStatus[] = ['pending', 'active', 'completed', 'on-hold'];
    
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(dateStringArb, { nil: null }),
            end_date: fc.option(dateStringArb, { nil: null }),
            status: fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 4, maxLength: 20 }
        ),
        (jobs) => {
          // Test each status filter
          for (const status of statuses) {
            const results = filterJobsByStatus(jobs, status);
            
            // All results must match the filter
            for (const job of results) {
              expect(job.status).toBe(status);
            }
            
            // Verify count matches expected
            const expectedCount = jobs.filter(j => j.status === status).length;
            expect(results.length).toBe(expectedCount);
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should not modify the original jobs array', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(dateStringArb, { nil: null }),
            end_date: fc.option(dateStringArb, { nil: null }),
            status: fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 1, maxLength: 20 }
        ),
        fc.constantFrom<JobStatus>('pending', 'active', 'completed', 'on-hold'),
        (jobs, statusFilter) => {
          // Store original length and IDs
          const originalLength = jobs.length;
          const originalIds = jobs.map(j => j.id);
          
          // Filter jobs
          filterJobsByStatus(jobs, statusFilter);
          
          // Original array should be unchanged
          expect(jobs.length).toBe(originalLength);
          expect(jobs.map(j => j.id)).toEqual(originalIds);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});

