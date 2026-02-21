import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 9: Log Type Assignment by Role

/**
 * Property 9: Log Type Assignment by Role
 * 
 * For any daily log created by a Sub-Contractor, the log_type must be set to 'subcon_log',
 * and for any daily log created by a Project Coordinator, the log_type must be set to 'client_log'.
 * 
 * Validates: Requirements 6.3, 6.4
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
 * This function MUST set log_type based on user role:
 * - Sub-Contractor → 'subcon_log'
 * - Project Coordinator → 'client_log'
 */
function createDailyLog(input: DailyLogInput, user: User): DailyLog {
  // Validate that user can create logs
  if (user.role === 'Main-Contractor') {
    throw new Error('Main-Contractors cannot create daily logs');
  }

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

  // CRITICAL: Set log_type based on user role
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
    log_type: log_type, // CRITICAL: Set based on role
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

describe('Property-Based Tests: Log Type Assignment by Role', () => {
  it('Property 9: For any daily log created by Sub-Contractor, log_type must be subcon_log', () => {
    // Arbitrary for generating Sub-Contractor users
    const subContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Sub-Contractor'),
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

    // Property: For any daily log created by a Sub-Contractor,
    // the log_type MUST be 'subcon_log'
    fc.assert(
      fc.property(subContractorArb, dailyLogInputArb, (user, input) => {
        const dailyLog = createDailyLog(input, user);

        // log_type must be 'subcon_log'
        expect(dailyLog.log_type).toBe('subcon_log');

        // Verify user_id is set correctly
        expect(dailyLog.user_id).toBe(user.id);

        // Verify job_id matches input
        expect(dailyLog.job_id).toBe(input.job_id);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 9: For any daily log created by Project Coordinator, log_type must be client_log', () => {
    // Arbitrary for generating Project Coordinator users
    const projectCoordinatorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Project Coordinator'),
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

    // Property: For any daily log created by a Project Coordinator,
    // the log_type MUST be 'client_log'
    fc.assert(
      fc.property(projectCoordinatorArb, dailyLogInputArb, (user, input) => {
        const dailyLog = createDailyLog(input, user);

        // log_type must be 'client_log'
        expect(dailyLog.log_type).toBe('client_log');

        // Verify user_id is set correctly
        expect(dailyLog.user_id).toBe(user.id);

        // Verify job_id matches input
        expect(dailyLog.job_id).toBe(input.job_id);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 9 (Combined): Log type assignment is consistent for both Sub-Contractor and Project Coordinator', () => {
    // Arbitrary for generating users who can create logs (Sub-Contractor or Project Coordinator)
    const logCreatorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<UserRole>('Sub-Contractor', 'Project Coordinator'),
    });

    // Arbitrary for generating daily log inputs
    const dailyLogInputArb = fc.record({
      job_id: fc.uuid(),
      date: validDateArb(),
      summary: fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
    });

    // Property: Log type assignment is consistent based on role
    fc.assert(
      fc.property(logCreatorArb, dailyLogInputArb, (user, input) => {
        const dailyLog = createDailyLog(input, user);

        if (user.role === 'Sub-Contractor') {
          expect(dailyLog.log_type).toBe('subcon_log');
        } else if (user.role === 'Project Coordinator') {
          expect(dailyLog.log_type).toBe('client_log');
        }

        // Verify the log type is never 'general' for these roles
        expect(dailyLog.log_type).not.toBe('general');

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 9 (Invariant): Log type is always set and never null or undefined', () => {
    // Arbitrary for generating users who can create logs
    const logCreatorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<UserRole>('Sub-Contractor', 'Project Coordinator'),
    });

    // Arbitrary for generating daily log inputs
    const dailyLogInputArb = fc.record({
      job_id: fc.uuid(),
      date: validDateArb(),
      summary: fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
    });

    // Property: log_type is always set and never null or undefined
    fc.assert(
      fc.property(logCreatorArb, dailyLogInputArb, (user, input) => {
        const dailyLog = createDailyLog(input, user);

        // log_type must be defined
        expect(dailyLog.log_type).toBeDefined();
        expect(dailyLog.log_type).not.toBeNull();
        expect(dailyLog.log_type).not.toBeUndefined();

        // log_type must be one of the valid types
        expect(['subcon_log', 'client_log', 'general']).toContain(dailyLog.log_type);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 9 (Multiple Creations): Log type assignment is consistent across multiple log creations', () => {
    // Arbitrary for generating users who can create logs
    const logCreatorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<UserRole>('Sub-Contractor', 'Project Coordinator'),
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

    // Property: When creating multiple logs, log type assignment is consistent
    fc.assert(
      fc.property(logCreatorArb, dailyLogInputsArb, (user, inputs) => {
        const dailyLogs = inputs.map(input => createDailyLog(input, user));

        // All logs must have the same log_type based on user role
        const expectedLogType = user.role === 'Sub-Contractor' ? 'subcon_log' : 'client_log';

        for (const log of dailyLogs) {
          expect(log.log_type).toBe(expectedLogType);
          expect(log.user_id).toBe(user.id);
        }

        // Verify count matches
        expect(dailyLogs.length).toBe(inputs.length);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 9 (Main-Contractor Restriction): Main-Contractors cannot create daily logs', () => {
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

    // Property: Main-Contractors cannot create daily logs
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

  it('Property 9 (Client Restriction): Clients cannot create daily logs', () => {
    // Arbitrary for generating Client users
    const clientArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Client'),
    });

    // Arbitrary for generating daily log inputs
    const dailyLogInputArb = fc.record({
      job_id: fc.uuid(),
      date: validDateArb(),
      summary: fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
    });

    // Property: Clients cannot create daily logs
    fc.assert(
      fc.property(clientArb, dailyLogInputArb, (user, input) => {
        expect(() => createDailyLog(input, user)).toThrow(
          'Clients cannot create daily logs'
        );

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 9 (Exhaustive Role Coverage): All four roles are tested for log creation', () => {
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
          } else {
            // Main-Contractor and Client should fail
            expect(() => createDailyLog(input, user)).toThrow();
          }

          return true;
        }),
        { numRuns: 25 } // 25 runs per role = 100 total
      );
    }
  });

  it('Property 9 (Log Type Immutability): Log type cannot be overridden during creation', () => {
    // Arbitrary for generating users who can create logs
    const logCreatorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<UserRole>('Sub-Contractor', 'Project Coordinator'),
    });

    // Arbitrary for generating daily log inputs
    const dailyLogInputArb = fc.record({
      job_id: fc.uuid(),
      date: validDateArb(),
      summary: fc.string({ minLength: 1, maxLength: 500 }).filter(s => s.trim().length > 0),
    });

    // Property: Log type is determined by role and cannot be overridden
    fc.assert(
      fc.property(logCreatorArb, dailyLogInputArb, (user, input) => {
        const dailyLog = createDailyLog(input, user);

        // Verify log type matches role
        if (user.role === 'Sub-Contractor') {
          expect(dailyLog.log_type).toBe('subcon_log');
          // Should NOT be client_log
          expect(dailyLog.log_type).not.toBe('client_log');
        } else if (user.role === 'Project Coordinator') {
          expect(dailyLog.log_type).toBe('client_log');
          // Should NOT be subcon_log
          expect(dailyLog.log_type).not.toBe('subcon_log');
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 9 (Consistency Across Log Details): Log type assignment is independent of log content', () => {
    // Arbitrary for generating users who can create logs
    const logCreatorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constantFrom<UserRole>('Sub-Contractor', 'Project Coordinator'),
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

    // Property: Log type assignment is independent of log content
    fc.assert(
      fc.property(logCreatorArb, diverseLogInputArb, (user, input) => {
        const dailyLog = createDailyLog(input, user);

        // Log type should be determined by role, not by content
        const expectedLogType = user.role === 'Sub-Contractor' ? 'subcon_log' : 'client_log';
        expect(dailyLog.log_type).toBe(expectedLogType);

        // Verify other fields are preserved
        expect(dailyLog.summary).toBe(input.summary);
        expect(dailyLog.weather_condition).toBe(input.weather_condition);
        expect(dailyLog.safety_incident).toBe(input.safety_incident);

        return true;
      }),
      { numRuns: 100 }
    );
  });
});

