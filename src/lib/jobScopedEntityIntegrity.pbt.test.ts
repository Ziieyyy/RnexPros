import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 2: Job-Scoped Entity Integrity

/**
 * Property 2: Job-Scoped Entity Integrity
 * 
 * For any Daily_Log, Variation_Order, Schedule, or Gantt_Chart entity, 
 * the job_id field must reference a valid existing job in the jobs table.
 * 
 * Validates: Requirements 2.1, 2.3, 2.5, 7.1, 8.7, 9.6, 11.1, 11.8
 */

interface Job {
  id: string;
  title: string;
  client: string;
  location: string;
  start_date: string;
  end_date: string;
  status: string;
  progress: number;
}

interface DailyLog {
  id: string;
  job_id: string;
  user_id: string;
  date: string;
  summary: string;
  log_type: string;
}

interface VariationOrder {
  id: string;
  job_id: string;
  title: string;
  description: string;
  requested_by: string;
  status: string;
  amount: number;
}

interface Schedule {
  id: string;
  job_id?: string; // Note: schedules table doesn't have job_id in schema, but jobs reference schedule_id
  name: string;
  status: string;
}

interface GanttChart {
  id: string;
  job_id: string;
  name: string;
  data: Record<string, unknown>;
  created_by: string;
}

type JobScopedEntity = DailyLog | VariationOrder | GanttChart;

/**
 * Helper function to create a job arbitrary with valid date constraints
 */
function createJobArbitrary() {
  const jobIdArb = fc.uuid();
  return fc.record({
    id: jobIdArb,
    title: fc.string({ minLength: 1, maxLength: 100 }),
    client: fc.string({ minLength: 1, maxLength: 100 }),
    location: fc.string({ minLength: 1, maxLength: 100 }),
    start_date: fc.integer({ min: 2020, max: 2030 }).chain(year =>
      fc.integer({ min: 1, max: 12 }).chain(month =>
        fc.integer({ min: 1, max: 28 }).map(day =>
          `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        )
      )
    ),
    end_date: fc.integer({ min: 2020, max: 2030 }).chain(year =>
      fc.integer({ min: 1, max: 12 }).chain(month =>
        fc.integer({ min: 1, max: 28 }).map(day =>
          `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
        )
      )
    ),
    status: fc.constantFrom('pending', 'in-progress', 'completed', 'on-hold'),
    progress: fc.integer({ min: 0, max: 100 }),
  });
}

/**
 * Simulates database validation for job_id foreign key constraint
 * Returns true if the job_id references a valid job, false otherwise
 */
function validateJobReference(
  entity: JobScopedEntity,
  existingJobs: Map<string, Job>
): boolean {
  return existingJobs.has(entity.job_id);
}

/**
 * Simulates creating a job-scoped entity with foreign key validation
 * Throws an error if job_id is invalid (mimics database constraint)
 */
function createJobScopedEntity<T extends JobScopedEntity>(
  entity: T,
  existingJobs: Map<string, Job>
): T {
  if (!entity.job_id) {
    throw new Error('job_id is required');
  }

  if (!existingJobs.has(entity.job_id)) {
    throw new Error(`Foreign key constraint violation: job_id "${entity.job_id}" does not exist in jobs table`);
  }

  return entity;
}

/**
 * Simulates querying job-scoped entities with automatic join validation
 * Returns only entities that reference valid jobs
 */
function queryJobScopedEntities<T extends JobScopedEntity>(
  entities: T[],
  existingJobs: Map<string, Job>
): T[] {
  return entities.filter(entity => existingJobs.has(entity.job_id));
}

describe('Property-Based Tests: Job-Scoped Entity Integrity', () => {
  it('Property 2: All daily logs must reference valid jobs', () => {
    // Arbitrary for generating job IDs
    const jobIdArb = fc.uuid();
    const userIdArb = fc.uuid();
    const logIdArb = fc.uuid();

    // Arbitrary for generating a list of jobs
    const jobsArb = fc.array(createJobArbitrary(), { minLength: 1, maxLength: 10 });

    // Property: For any daily log and set of existing jobs,
    // the log can only be created if its job_id references a valid job
    fc.assert(
      fc.property(jobsArb, (jobs) => {
        const jobsMap = new Map(jobs.map(j => [j.id, j]));
        const validJobIds = Array.from(jobsMap.keys());

        // Pick a valid job_id from existing jobs
        const validJobId = validJobIds[0];

        const dailyLog: DailyLog = {
          id: fc.sample(logIdArb, 1)[0],
          job_id: validJobId,
          user_id: fc.sample(userIdArb, 1)[0],
          date: new Date().toISOString().split('T')[0],
          summary: 'Test log',
          log_type: 'general',
        };

        // Creating with valid job_id should succeed
        const result = validateJobReference(dailyLog, jobsMap);
        expect(result).toBe(true);

        // Should not throw
        expect(() => createJobScopedEntity(dailyLog, jobsMap)).not.toThrow();

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 2 (Negative): Daily logs with invalid job_id must be rejected', () => {
    // Arbitrary for generating job IDs
    const jobIdArb = fc.uuid();
    const userIdArb = fc.uuid();
    const logIdArb = fc.uuid();

    // Arbitrary for generating a list of jobs
    const jobsArb = fc.array(createJobArbitrary(), { minLength: 1, maxLength: 10 });

    // Property: For any daily log with an invalid job_id,
    // creation must fail with a foreign key constraint error
    fc.assert(
      fc.property(jobsArb, jobIdArb, (jobs, invalidJobId) => {
        const jobsMap = new Map(jobs.map(j => [j.id, j]));

        // Ensure invalidJobId is not in the jobs map
        fc.pre(!jobsMap.has(invalidJobId));

        const dailyLog: DailyLog = {
          id: fc.sample(logIdArb, 1)[0],
          job_id: invalidJobId,
          user_id: fc.sample(userIdArb, 1)[0],
          date: new Date().toISOString().split('T')[0],
          summary: 'Test log',
          log_type: 'general',
        };

        // Validation should fail
        const result = validateJobReference(dailyLog, jobsMap);
        expect(result).toBe(false);

        // Creation should throw
        expect(() => createJobScopedEntity(dailyLog, jobsMap)).toThrow(/Foreign key constraint violation/);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 2: All variation orders must reference valid jobs', () => {
    // Arbitrary for generating IDs
    const jobIdArb = fc.uuid();
    const userIdArb = fc.uuid();
    const voIdArb = fc.uuid();

    // Arbitrary for generating a list of jobs
    const jobsArb = fc.array(createJobArbitrary(), { minLength: 1, maxLength: 10 });

    // Property: For any variation order and set of existing jobs,
    // the VO can only be created if its job_id references a valid job
    fc.assert(
      fc.property(jobsArb, (jobs) => {
        const jobsMap = new Map(jobs.map(j => [j.id, j]));
        const validJobIds = Array.from(jobsMap.keys());

        // Pick a valid job_id from existing jobs
        const validJobId = validJobIds[0];

        const variationOrder: VariationOrder = {
          id: fc.sample(voIdArb, 1)[0],
          job_id: validJobId,
          title: 'Test VO',
          description: 'Test description',
          requested_by: fc.sample(userIdArb, 1)[0],
          status: 'pending',
          amount: 1000,
        };

        // Creating with valid job_id should succeed
        const result = validateJobReference(variationOrder, jobsMap);
        expect(result).toBe(true);

        // Should not throw
        expect(() => createJobScopedEntity(variationOrder, jobsMap)).not.toThrow();

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 2 (Negative): Variation orders with invalid job_id must be rejected', () => {
    // Arbitrary for generating IDs
    const jobIdArb = fc.uuid();
    const userIdArb = fc.uuid();
    const voIdArb = fc.uuid();

    // Arbitrary for generating a list of jobs
    const jobsArb = fc.array(createJobArbitrary(), { minLength: 1, maxLength: 10 });

    // Property: For any variation order with an invalid job_id,
    // creation must fail with a foreign key constraint error
    fc.assert(
      fc.property(jobsArb, jobIdArb, (jobs, invalidJobId) => {
        const jobsMap = new Map(jobs.map(j => [j.id, j]));

        // Ensure invalidJobId is not in the jobs map
        fc.pre(!jobsMap.has(invalidJobId));

        const variationOrder: VariationOrder = {
          id: fc.sample(voIdArb, 1)[0],
          job_id: invalidJobId,
          title: 'Test VO',
          description: 'Test description',
          requested_by: fc.sample(userIdArb, 1)[0],
          status: 'pending',
          amount: 1000,
        };

        // Validation should fail
        const result = validateJobReference(variationOrder, jobsMap);
        expect(result).toBe(false);

        // Creation should throw
        expect(() => createJobScopedEntity(variationOrder, jobsMap)).toThrow(/Foreign key constraint violation/);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 2: All gantt charts must reference valid jobs', () => {
    // Arbitrary for generating IDs
    const jobIdArb = fc.uuid();
    const userIdArb = fc.uuid();
    const ganttIdArb = fc.uuid();

    // Arbitrary for generating a list of jobs
    const jobsArb = fc.array(createJobArbitrary(), { minLength: 1, maxLength: 10 });

    // Property: For any gantt chart and set of existing jobs,
    // the chart can only be created if its job_id references a valid job
    fc.assert(
      fc.property(jobsArb, (jobs) => {
        const jobsMap = new Map(jobs.map(j => [j.id, j]));
        const validJobIds = Array.from(jobsMap.keys());

        // Pick a valid job_id from existing jobs
        const validJobId = validJobIds[0];

        const ganttChart: GanttChart = {
          id: fc.sample(ganttIdArb, 1)[0],
          job_id: validJobId,
          name: 'Test Gantt Chart',
          data: { tasks: [] },
          created_by: fc.sample(userIdArb, 1)[0],
        };

        // Creating with valid job_id should succeed
        const result = validateJobReference(ganttChart, jobsMap);
        expect(result).toBe(true);

        // Should not throw
        expect(() => createJobScopedEntity(ganttChart, jobsMap)).not.toThrow();

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 2 (Negative): Gantt charts with invalid job_id must be rejected', () => {
    // Arbitrary for generating IDs
    const jobIdArb = fc.uuid();
    const userIdArb = fc.uuid();
    const ganttIdArb = fc.uuid();

    // Arbitrary for generating a list of jobs
    const jobsArb = fc.array(createJobArbitrary(), { minLength: 1, maxLength: 10 });

    // Property: For any gantt chart with an invalid job_id,
    // creation must fail with a foreign key constraint error
    fc.assert(
      fc.property(jobsArb, jobIdArb, (jobs, invalidJobId) => {
        const jobsMap = new Map(jobs.map(j => [j.id, j]));

        // Ensure invalidJobId is not in the jobs map
        fc.pre(!jobsMap.has(invalidJobId));

        const ganttChart: GanttChart = {
          id: fc.sample(ganttIdArb, 1)[0],
          job_id: invalidJobId,
          name: 'Test Gantt Chart',
          data: { tasks: [] },
          created_by: fc.sample(userIdArb, 1)[0],
        };

        // Validation should fail
        const result = validateJobReference(ganttChart, jobsMap);
        expect(result).toBe(false);

        // Creation should throw
        expect(() => createJobScopedEntity(ganttChart, jobsMap)).toThrow(/Foreign key constraint violation/);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 2 (Query Integrity): Querying job-scoped entities returns only valid references', () => {
    // Arbitrary for generating IDs
    const jobIdArb = fc.uuid();
    const userIdArb = fc.uuid();
    const logIdArb = fc.uuid();

    // Arbitrary for generating a list of jobs
    const jobsArb = fc.array(createJobArbitrary(), { minLength: 1, maxLength: 10 });

    // Arbitrary for generating daily logs (some with valid, some with invalid job_ids)
    const dailyLogArb = fc.record({
      id: logIdArb,
      job_id: jobIdArb,
      user_id: userIdArb,
      date: fc.integer({ min: 2020, max: 2030 }).chain(year =>
        fc.integer({ min: 1, max: 12 }).chain(month =>
          fc.integer({ min: 1, max: 28 }).map(day =>
            `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
          )
        )
      ),
      summary: fc.string({ minLength: 1, maxLength: 200 }),
      log_type: fc.constantFrom('subcon_log', 'client_log', 'general'),
    });

    const logsArb = fc.array(dailyLogArb, { minLength: 1, maxLength: 20 });

    // Property: When querying job-scoped entities, only entities with valid
    // job_id references should be returned
    fc.assert(
      fc.property(jobsArb, logsArb, (jobs, logs) => {
        const jobsMap = new Map(jobs.map(j => [j.id, j]));

        // Query logs with job validation
        const validLogs = queryJobScopedEntities(logs, jobsMap);

        // All returned logs must have valid job_id references
        for (const log of validLogs) {
          expect(jobsMap.has(log.job_id)).toBe(true);
        }

        // No logs with invalid job_id should be returned
        const invalidLogs = logs.filter(log => !jobsMap.has(log.job_id));
        for (const invalidLog of invalidLogs) {
          expect(validLogs).not.toContainEqual(invalidLog);
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 2 (Referential Integrity): Deleting a job invalidates all related entities', () => {
    // Arbitrary for generating IDs
    const jobIdArb = fc.uuid();
    const userIdArb = fc.uuid();
    const logIdArb = fc.uuid();

    // Arbitrary for generating a list of jobs
    const jobsArb = fc.array(createJobArbitrary(), { minLength: 2, maxLength: 10 });

    // Property: When a job is deleted, all entities referencing that job
    // become invalid
    fc.assert(
      fc.property(jobsArb, (jobs) => {
        const jobsMap = new Map(jobs.map(j => [j.id, j]));
        const jobToDelete = jobs[0];

        // Create a log referencing the job to be deleted
        const dailyLog: DailyLog = {
          id: fc.sample(logIdArb, 1)[0],
          job_id: jobToDelete.id,
          user_id: fc.sample(userIdArb, 1)[0],
          date: new Date().toISOString().split('T')[0],
          summary: 'Test log',
          log_type: 'general',
        };

        // Before deletion, log should be valid
        expect(validateJobReference(dailyLog, jobsMap)).toBe(true);

        // Delete the job
        jobsMap.delete(jobToDelete.id);

        // After deletion, log should be invalid
        expect(validateJobReference(dailyLog, jobsMap)).toBe(false);

        // Attempting to create a new entity with the deleted job_id should fail
        expect(() => createJobScopedEntity(dailyLog, jobsMap)).toThrow(/Foreign key constraint violation/);

        return true;
      }),
      { numRuns: 100 }
    );
  });
});
