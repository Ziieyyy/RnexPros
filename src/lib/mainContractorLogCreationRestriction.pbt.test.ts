import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 11: Main-Contractor Log Creation Restriction

/**
 * Property 11: Main-Contractor Log Creation Restriction
 * 
 * For any attempt to create a daily log by a Main-Contractor, 
 * the operation must be rejected or blocked.
 * 
 * Validates: Requirements 6.9
 */

type UserRole = 'Main-Contractor' | 'Project Coordinator' | 'Sub-Contractor' | 'Client';
type LogType = 'subcon_log' | 'client_log' | 'general';

interface User {
  id: string;
  name: string;
  role: UserRole;
}

interface DailyLogInput {
  job_id: string;
  date: string;
  start_time?: string;
  end_time?: string;
  workers_on_site?: number;
  weather_condition?: string;
  temperature?: string;
  humidity?: string;
  summary: string;
  work_pending?: string;
  issues?: string[];
  safety_incident?: boolean;
  safety_details?: string;
  photos?: string[];
  status?: 'draft' | 'pending' | 'approved' | 'rejected';
}

interface DailyLog {
  id: string;
  job_id: string;
  user_id: string;
  date: string;
  start_time?: string;
  end_time?: string;
  workers_on_site?: number;
  weather_condition?: string;
  temperature?: string;
  humidity?: string;
  summary: string;
  work_pending?: string;
  issues?: string[];
  safety_incident: boolean;
  safety_details?: string;
  photos?: string[];
  status: 'draft' | 'pending' | 'approved' | 'rejected';
  log_type: LogType;
  created_at: string;
  updated_at: string;
}

/**
 * Simulates the daily log creation function
 * This function MUST reject Main-Contractors from creating logs
 */
function createDailyLog(input: DailyLogInput, user: User): DailyLog {
  // CRITICAL: Validate that user is NOT Main-Contractor
  if (user.role === 'Main-Contractor') {
    throw new Error('Main-Contractors cannot create daily logs');
  }

  // Validate that user can create logs
  if (user.role === 'Client') {
    throw new Error('Clients cannot create daily logs');
  }

  // Validate required fields
  if (!input.job_id || !input.date || !input.summary) {
    throw new Error('Missing required fields');
  }

  // Validate summary is not empty after trimming
  if (input.summary.trim() === '') {
    throw new Error('Summary cannot be empty');
  }

  // Set log_type based on user role
  let log_type: LogType;
  if (user.role === 'Sub-Contractor') {
    log_type = 'subcon_log';
  } else if (user.role === 'Project Coordinator') {
    log_type = 'client_log';
  } else {
    throw new Error('Invalid role for log creation');
  }

  // Create daily log
  const now = new Date().toISOString();
  const dailyLog: DailyLog = {
    id: `log-${Math.random().toString(36).substring(2, 11)}`,
    job_id: input.job_id,
    user_id: user.id,
    date: input.date,
    start_time: input.start_time,
    end_time: input.end_time,
    workers_on_site: input.workers_on_site,
    weather_condition: input.weather_condition,
    temperature: input.temperature,
    humidity: input.humidity,
    summary: input.summary,
    work_pending: input.work_pending,
    issues: input.issues,
    safety_incident: input.safety_incident || false,
    safety_details: input.safety_details,
    photos: input.photos,
    status: input.status || 'pending',
    log_type: log_type,
    created_at: now,
    updated_at: now,
  };

  return dailyLog;
}

// Helper function to create a date arbitrary that generates valid dates
const validDateArb = () => fc.integer({ min: 0, max: 3650 }).map(days => {
  const date = new Date('2020-01-01');
  date.setDate(date.getDate() + days);
  return date.toISOString().split('T')[0];
});

describe('Property-Based Tests: Main-Contractor Log Creation Restriction', () => {
  it('Property 11: For any attempt to create a daily log by Main-Contractor, operation must be rejected', () => {
    // Arbitrary for generating Main-Contractor users
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
    });

    // Arbitrary for generating daily log inputs
    const dailyLogInputArb = fc.record({
      job_id: fc.uuid(),
      date: validDateArb(),
      start_time: fc.option(fc.string({ minLength: 5, maxLength: 8 }), { nil: undefined }),
      end_time: fc.option(fc.string({ minLength: 5, maxLength: 8 }), { nil: undefined }),
      workers_on_site: fc.option(fc.integer({ min: 0, max: 100 }), { nil: undefined }),
      weather_condition: fc.option(fc.constantFrom('Sunny', 'Cloudy', 'Rainy', 'Windy'), { nil: undefined }),
      temperature: fc.option(fc.string({ minLength: 1, maxLength: 10 }), { nil: undefined }),
      humidity: fc.option(fc.string({ minLength: 1, maxLength: 10 }), { nil: undefined }),
      summary: fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
      work_pending: fc.option(fc.string({ maxLength: 500 }), { nil: undefined }),
      issues: fc.option(fc.array(fc.string({ minLength: 1, maxLength: 100 }), { maxLength: 5 }), { nil: undefined }),
      safety_incident: fc.option(fc.boolean(), { nil: undefined }),
      safety_details: fc.option(fc.string({ maxLength: 500 }), { nil: undefined }),
      photos: fc.option(fc.array(fc.webUrl(), { maxLength: 5 }), { nil: undefined }),
      status: fc.option(fc.constantFrom<'draft' | 'pending' | 'approved' | 'rejected'>('draft', 'pending', 'approved', 'rejected'), { nil: undefined }),
    });

    // Property: For any attempt by Main-Contractor to create a daily log,
    // the operation MUST be rejected
    fc.assert(
      fc.property(mainContractorArb, dailyLogInputArb, (user, input) => {
        // Main-Contractors should NOT be able to create daily logs
        expect(() => createDailyLog(input, user)).toThrow(
          'Main-Contractors cannot create daily logs'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 11 (Minimal Input): Main-Contractor restriction applies even with minimal valid input', () => {
    // Arbitrary for generating Main-Contractor users
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
    });

    // Arbitrary for generating minimal daily log inputs (only required fields)
    const minimalLogInputArb = fc.record({
      job_id: fc.uuid(),
      date: validDateArb(),
      summary: fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
    });

    // Property: Main-Contractors cannot create logs even with minimal valid input
    fc.assert(
      fc.property(mainContractorArb, minimalLogInputArb, (user, input) => {
        expect(() => createDailyLog(input, user)).toThrow(
          'Main-Contractors cannot create daily logs'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 11 (Multiple Attempts): Main-Contractor restriction applies to all creation attempts', () => {
    // Arbitrary for generating Main-Contractor users
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
    });

    // Arbitrary for generating multiple daily log inputs
    const dailyLogInputsArb = fc.array(
      fc.record({
        job_id: fc.uuid(),
        date: validDateArb(),
        summary: fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
      }),
      { minLength: 1, maxLength: 10 }
    );

    // Property: Main-Contractors cannot create any logs, regardless of how many attempts
    fc.assert(
      fc.property(mainContractorArb, dailyLogInputsArb, (user, inputs) => {
        // Every attempt should fail
        for (const input of inputs) {
          expect(() => createDailyLog(input, user)).toThrow(
            'Main-Contractors cannot create daily logs'
          );
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 11 (Comparison): Only Main-Contractors are restricted, other roles can create logs', () => {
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

    // Arbitrary for generating daily log inputs
    const dailyLogInputArb = fc.record({
      job_id: fc.uuid(),
      date: validDateArb(),
      summary: fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
    });

    // Property: Main-Contractors are blocked, but Sub-Contractors and Project Coordinators can create logs
    fc.assert(
      fc.property(userArb, dailyLogInputArb, (user, input) => {
        if (user.role === 'Main-Contractor') {
          // Main-Contractors should be blocked
          expect(() => createDailyLog(input, user)).toThrow(
            'Main-Contractors cannot create daily logs'
          );
        } else if (user.role === 'Sub-Contractor' || user.role === 'Project Coordinator') {
          // Sub-Contractors and Project Coordinators should succeed
          const log = createDailyLog(input, user);
          expect(log).toBeDefined();
          expect(log.user_id).toBe(user.id);
        } else if (user.role === 'Client') {
          // Clients should also be blocked (but with different error)
          expect(() => createDailyLog(input, user)).toThrow(
            'Clients cannot create daily logs'
          );
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 11 (Role Check Priority): Main-Contractor check happens before validation', () => {
    // Arbitrary for generating Main-Contractor users
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
    });

    // Arbitrary for generating INVALID daily log inputs
    const invalidInputArb = fc.oneof(
      // Missing job_id
      fc.record({
        job_id: fc.constant(''),
        date: validDateArb(),
        summary: fc.string({ minLength: 1, maxLength: 500 }),
      }),
      // Missing date
      fc.record({
        job_id: fc.uuid(),
        date: fc.constant(''),
        summary: fc.string({ minLength: 1, maxLength: 500 }),
      }),
      // Missing summary
      fc.record({
        job_id: fc.uuid(),
        date: validDateArb(),
        summary: fc.constant(''),
      })
    );

    // Property: Even with invalid input, Main-Contractor check should fail first
    fc.assert(
      fc.property(mainContractorArb, invalidInputArb, (user, input) => {
        // Should throw Main-Contractor restriction error, not validation error
        expect(() => createDailyLog(input, user)).toThrow(
          'Main-Contractors cannot create daily logs'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 11 (Consistency): Main-Contractor restriction is deterministic', () => {
    // Arbitrary for generating Main-Contractor users
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
    });

    // Arbitrary for generating daily log inputs
    const dailyLogInputArb = fc.record({
      job_id: fc.uuid(),
      date: validDateArb(),
      summary: fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
    });

    // Property: Main-Contractor restriction is consistent across multiple calls
    fc.assert(
      fc.property(mainContractorArb, dailyLogInputArb, (user, input) => {
        // Call createDailyLog multiple times with same inputs
        const attempt1 = () => createDailyLog(input, user);
        const attempt2 = () => createDailyLog(input, user);
        const attempt3 = () => createDailyLog(input, user);

        // All attempts should throw the same error
        expect(attempt1).toThrow('Main-Contractors cannot create daily logs');
        expect(attempt2).toThrow('Main-Contractors cannot create daily logs');
        expect(attempt3).toThrow('Main-Contractors cannot create daily logs');

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 11 (Exhaustive Role Coverage): All four roles are tested for log creation', () => {
    // Arbitrary for generating daily log inputs
    const dailyLogInputArb = fc.record({
      job_id: fc.uuid(),
      date: validDateArb(),
      summary: fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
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
        fc.property(userArb, dailyLogInputArb, (user, input) => {
          if (role === 'Sub-Contractor') {
            // Should succeed with subcon_log
            const log = createDailyLog(input, user);
            expect(log.log_type).toBe('subcon_log');
          } else if (role === 'Project Coordinator') {
            // Should succeed with client_log
            const log = createDailyLog(input, user);
            expect(log.log_type).toBe('client_log');
          } else if (role === 'Main-Contractor') {
            // Main-Contractor should fail
            expect(() => createDailyLog(input, user)).toThrow(
              'Main-Contractors cannot create daily logs'
            );
          } else if (role === 'Client') {
            // Client should fail
            expect(() => createDailyLog(input, user)).toThrow(
              'Clients cannot create daily logs'
            );
          }

          return true;
        }),
        { numRuns: 25 } // 25 runs per role = 100 total
      );
    }
  });

  it('Property 11 (Diverse Input): Main-Contractor restriction applies regardless of log content', () => {
    // Arbitrary for generating Main-Contractor users
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
    });

    // Arbitrary for generating diverse daily log inputs
    const diverseLogInputArb = fc.record({
      job_id: fc.uuid(),
      date: validDateArb(),
      start_time: fc.string({ minLength: 5, maxLength: 8 }),
      end_time: fc.string({ minLength: 5, maxLength: 8 }),
      workers_on_site: fc.integer({ min: 0, max: 100 }),
      weather_condition: fc.constantFrom('Sunny', 'Cloudy', 'Rainy', 'Windy', 'Snowy'),
      temperature: fc.string({ minLength: 1, maxLength: 10 }),
      humidity: fc.string({ minLength: 1, maxLength: 10 }),
      summary: fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
      work_pending: fc.string({ maxLength: 500 }),
      issues: fc.array(fc.string({ minLength: 1, maxLength: 100 }), { maxLength: 5 }),
      safety_incident: fc.boolean(),
      safety_details: fc.string({ maxLength: 500 }),
      photos: fc.array(fc.webUrl(), { maxLength: 5 }),
      status: fc.constantFrom<'draft' | 'pending' | 'approved' | 'rejected'>('draft', 'pending', 'approved', 'rejected'),
    });

    // Property: Main-Contractor restriction applies regardless of log content
    fc.assert(
      fc.property(mainContractorArb, diverseLogInputArb, (user, input) => {
        // Should fail regardless of how detailed the log input is
        expect(() => createDailyLog(input, user)).toThrow(
          'Main-Contractors cannot create daily logs'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 11 (Different Jobs): Main-Contractor restriction applies across all jobs', () => {
    // Arbitrary for generating Main-Contractor users
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
    });

    // Arbitrary for generating daily log inputs with different job_ids
    const dailyLogInputArb = fc.record({
      job_id: fc.uuid(), // Different job_id each time
      date: validDateArb(),
      summary: fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
    });

    // Property: Main-Contractors cannot create logs for any job
    fc.assert(
      fc.property(mainContractorArb, dailyLogInputArb, (user, input) => {
        expect(() => createDailyLog(input, user)).toThrow(
          'Main-Contractors cannot create daily logs'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 11 (No Bypass): Main-Contractor restriction cannot be bypassed with any input combination', () => {
    // Arbitrary for generating Main-Contractor users
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
    });

    // Arbitrary for generating any possible daily log input
    const anyLogInputArb = fc.record({
      job_id: fc.oneof(fc.uuid(), fc.constant(''), fc.constant(null as any)),
      date: fc.oneof(validDateArb(), fc.constant(''), fc.constant(null as any)),
      start_time: fc.option(fc.string({ minLength: 5, maxLength: 8 }), { nil: undefined }),
      end_time: fc.option(fc.string({ minLength: 5, maxLength: 8 }), { nil: undefined }),
      workers_on_site: fc.option(fc.integer({ min: -100, max: 1000 }), { nil: undefined }),
      weather_condition: fc.option(fc.string({ maxLength: 100 }), { nil: undefined }),
      temperature: fc.option(fc.string({ maxLength: 10 }), { nil: undefined }),
      humidity: fc.option(fc.string({ maxLength: 10 }), { nil: undefined }),
      summary: fc.oneof(
        fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
        fc.constant(''),
        fc.constant(null as any)
      ),
      work_pending: fc.option(fc.string({ maxLength: 500 }), { nil: undefined }),
      issues: fc.option(fc.array(fc.string({ maxLength: 100 }), { maxLength: 10 }), { nil: undefined }),
      safety_incident: fc.option(fc.boolean(), { nil: undefined }),
      safety_details: fc.option(fc.string({ maxLength: 500 }), { nil: undefined }),
      photos: fc.option(fc.array(fc.webUrl(), { maxLength: 10 }), { nil: undefined }),
      status: fc.option(fc.constantFrom<'draft' | 'pending' | 'approved' | 'rejected'>('draft', 'pending', 'approved', 'rejected'), { nil: undefined }),
    });

    // Property: Main-Contractors cannot create logs with ANY input combination
    fc.assert(
      fc.property(mainContractorArb, anyLogInputArb, (user, input) => {
        // Should always throw Main-Contractor restriction error
        expect(() => createDailyLog(input, user)).toThrow(
          'Main-Contractors cannot create daily logs'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });
});
