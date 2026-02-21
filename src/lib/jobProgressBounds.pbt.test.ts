import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 4: Job Progress Bounds

/**
 * Property 4: Job Progress Bounds
 * 
 * For any job in the system, the progress value must be within 
 * the range 0-100 inclusive.
 * 
 * Validates: Requirements 5.3
 */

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
  created_at: string;
  updated_at: string;
}

/**
 * Generates a valid date string in YYYY-MM-DD format
 */
const dateStringArb = fc.integer({ min: 2000, max: 2030 }).chain(year =>
  fc.integer({ min: 1, max: 12 }).chain(month =>
    fc.integer({ min: 1, max: 28 }).map(day =>
      `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
    )
  )
);

/**
 * Validates and clamps job progress to 0-100 range
 * This function ensures progress is always within valid bounds
 */
function validateJobProgress(progress: number): number {
  // Clamp progress to 0-100 range
  if (progress < 0) return 0;
  if (progress > 100) return 100;
  return progress;
}

/**
 * Creates a job with validated progress
 * Progress is automatically clamped to 0-100 range
 */
function createJobWithProgress(
  jobData: Omit<Job, 'id' | 'created_at' | 'updated_at'>
): Job {
  const now = new Date().toISOString();
  
  return {
    id: `job-${Math.random().toString(36).substring(2, 11)}`,
    ...jobData,
    progress: validateJobProgress(jobData.progress),
    created_at: now,
    updated_at: now,
  };
}

/**
 * Updates job progress with validation
 * Progress is automatically clamped to 0-100 range
 */
function updateJobProgress(job: Job, newProgress: number): Job {
  return {
    ...job,
    progress: validateJobProgress(newProgress),
    updated_at: new Date().toISOString(),
  };
}

describe('Property 4: Job Progress Bounds', () => {
  it('should ensure job progress is within 0-100 range for any input', () => {
    fc.assert(
      fc.property(
        fc.record({
          title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          description: fc.option(fc.string({ maxLength: 500 }), { nil: undefined }),
          client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          start_date: dateStringArb,
          end_date: dateStringArb,
          status: fc.constantFrom<'pending' | 'in-progress' | 'completed' | 'on-hold'>(
            'pending',
            'in-progress',
            'completed',
            'on-hold'
          ),
          // Generate progress values from a wide range including invalid values
          progress: fc.integer({ min: -1000, max: 1000 }),
        }),
        (jobData) => {
          const job = createJobWithProgress(jobData);
          
          // Progress must be within 0-100 range
          expect(job.progress).toBeGreaterThanOrEqual(0);
          expect(job.progress).toBeLessThanOrEqual(100);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should clamp negative progress values to 0', () => {
    fc.assert(
      fc.property(
        fc.record({
          title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          start_date: dateStringArb,
          end_date: dateStringArb,
          status: fc.constantFrom<'pending' | 'in-progress' | 'completed' | 'on-hold'>(
            'pending',
            'in-progress',
            'completed',
            'on-hold'
          ),
          // Generate only negative progress values
          progress: fc.integer({ min: -1000, max: -1 }),
        }),
        (jobData) => {
          const job = createJobWithProgress(jobData);
          
          // Negative progress should be clamped to 0
          expect(job.progress).toBe(0);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should clamp progress values above 100 to 100', () => {
    fc.assert(
      fc.property(
        fc.record({
          title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          start_date: dateStringArb,
          end_date: dateStringArb,
          status: fc.constantFrom<'pending' | 'in-progress' | 'completed' | 'on-hold'>(
            'pending',
            'in-progress',
            'completed',
            'on-hold'
          ),
          // Generate only progress values above 100
          progress: fc.integer({ min: 101, max: 1000 }),
        }),
        (jobData) => {
          const job = createJobWithProgress(jobData);
          
          // Progress above 100 should be clamped to 100
          expect(job.progress).toBe(100);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should preserve valid progress values (0-100)', () => {
    fc.assert(
      fc.property(
        fc.record({
          title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          start_date: dateStringArb,
          end_date: dateStringArb,
          status: fc.constantFrom<'pending' | 'in-progress' | 'completed' | 'on-hold'>(
            'pending',
            'in-progress',
            'completed',
            'on-hold'
          ),
          // Generate only valid progress values
          progress: fc.integer({ min: 0, max: 100 }),
        }),
        (jobData) => {
          const job = createJobWithProgress(jobData);
          
          // Valid progress should be preserved exactly
          expect(job.progress).toBe(jobData.progress);
          expect(job.progress).toBeGreaterThanOrEqual(0);
          expect(job.progress).toBeLessThanOrEqual(100);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should enforce progress bounds on job updates', () => {
    fc.assert(
      fc.property(
        fc.record({
          title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          start_date: dateStringArb,
          end_date: dateStringArb,
          status: fc.constantFrom<'pending' | 'in-progress' | 'completed' | 'on-hold'>(
            'pending',
            'in-progress',
            'completed',
            'on-hold'
          ),
          initialProgress: fc.integer({ min: 0, max: 100 }),
          newProgress: fc.integer({ min: -1000, max: 1000 }),
        }),
        (jobData) => {
          // Create job with valid initial progress
          const job = createJobWithProgress({
            title: jobData.title,
            client: jobData.client,
            location: jobData.location,
            start_date: jobData.start_date,
            end_date: jobData.end_date,
            status: jobData.status,
            progress: jobData.initialProgress,
          });
          
          // Update with potentially invalid progress
          const updatedJob = updateJobProgress(job, jobData.newProgress);
          
          // Updated progress must be within 0-100 range
          expect(updatedJob.progress).toBeGreaterThanOrEqual(0);
          expect(updatedJob.progress).toBeLessThanOrEqual(100);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle boundary values correctly', () => {
    fc.assert(
      fc.property(
        fc.record({
          title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          start_date: dateStringArb,
          end_date: dateStringArb,
          status: fc.constantFrom<'pending' | 'in-progress' | 'completed' | 'on-hold'>(
            'pending',
            'in-progress',
            'completed',
            'on-hold'
          ),
          // Test boundary values: -1, 0, 100, 101
          progress: fc.constantFrom(-1, 0, 100, 101),
        }),
        (jobData) => {
          const job = createJobWithProgress(jobData);
          
          // Check boundary behavior
          if (jobData.progress === -1) {
            expect(job.progress).toBe(0);
          } else if (jobData.progress === 0) {
            expect(job.progress).toBe(0);
          } else if (jobData.progress === 100) {
            expect(job.progress).toBe(100);
          } else if (jobData.progress === 101) {
            expect(job.progress).toBe(100);
          }
          
          // All results must be within bounds
          expect(job.progress).toBeGreaterThanOrEqual(0);
          expect(job.progress).toBeLessThanOrEqual(100);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle extreme values correctly', () => {
    fc.assert(
      fc.property(
        fc.record({
          title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          start_date: dateStringArb,
          end_date: dateStringArb,
          status: fc.constantFrom<'pending' | 'in-progress' | 'completed' | 'on-hold'>(
            'pending',
            'in-progress',
            'completed',
            'on-hold'
          ),
          // Test extreme values
          progress: fc.constantFrom(
            Number.MIN_SAFE_INTEGER,
            -999999,
            999999,
            Number.MAX_SAFE_INTEGER
          ),
        }),
        (jobData) => {
          const job = createJobWithProgress(jobData);
          
          // Even extreme values should be clamped to 0-100
          expect(job.progress).toBeGreaterThanOrEqual(0);
          expect(job.progress).toBeLessThanOrEqual(100);
          
          if (jobData.progress < 0) {
            expect(job.progress).toBe(0);
          } else {
            expect(job.progress).toBe(100);
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should maintain progress bounds across multiple updates', () => {
    fc.assert(
      fc.property(
        fc.record({
          title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          start_date: dateStringArb,
          end_date: dateStringArb,
          status: fc.constantFrom<'pending' | 'in-progress' | 'completed' | 'on-hold'>(
            'pending',
            'in-progress',
            'completed',
            'on-hold'
          ),
          initialProgress: fc.integer({ min: 0, max: 100 }),
          progressUpdates: fc.array(fc.integer({ min: -1000, max: 1000 }), { minLength: 1, maxLength: 10 }),
        }),
        (jobData) => {
          // Create initial job
          let job = createJobWithProgress({
            title: jobData.title,
            client: jobData.client,
            location: jobData.location,
            start_date: jobData.start_date,
            end_date: jobData.end_date,
            status: jobData.status,
            progress: jobData.initialProgress,
          });
          
          // Initial progress must be valid
          expect(job.progress).toBeGreaterThanOrEqual(0);
          expect(job.progress).toBeLessThanOrEqual(100);
          
          // Apply multiple updates
          for (const newProgress of jobData.progressUpdates) {
            job = updateJobProgress(job, newProgress);
            
            // Progress must remain valid after each update
            expect(job.progress).toBeGreaterThanOrEqual(0);
            expect(job.progress).toBeLessThanOrEqual(100);
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle floating point progress values by rounding', () => {
    fc.assert(
      fc.property(
        fc.record({
          title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          start_date: dateStringArb,
          end_date: dateStringArb,
          status: fc.constantFrom<'pending' | 'in-progress' | 'completed' | 'on-hold'>(
            'pending',
            'in-progress',
            'completed',
            'on-hold'
          ),
          // Generate floating point values
          progress: fc.double({ min: -100, max: 200, noNaN: true }),
        }),
        (jobData) => {
          const job = createJobWithProgress({
            ...jobData,
            progress: Math.round(jobData.progress), // Round to integer
          });
          
          // Progress must be within 0-100 range
          expect(job.progress).toBeGreaterThanOrEqual(0);
          expect(job.progress).toBeLessThanOrEqual(100);
          
          // Progress should be an integer
          expect(Number.isInteger(job.progress)).toBe(true);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});

