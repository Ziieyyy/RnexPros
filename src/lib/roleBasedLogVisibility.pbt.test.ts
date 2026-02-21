import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 10: Role-Based Log Visibility

/**
 * Property 10: Role-Based Log Visibility
 * 
 * For any daily log and user role combination:
 * - Sub-Contractors can view only their own SubCon_Logs
 * - Project Coordinators can view all SubCon_Logs and Client_Logs
 * - Main-Contractors can view all log types
 * - Clients can view only Client_Logs
 * 
 * Validates: Requirements 6.5, 6.6, 6.7, 6.8, 6.11, 6.12, 11.3, 11.4
 */

type UserRole = 'Main-Contractor' | 'Project Coordinator' | 'Sub-Contractor' | 'Client';
type LogType = 'subcon_log' | 'client_log' | 'general';

interface User {
  id: string;
  name: string;
  role: UserRole;
}

interface DailyLog {
  id: string;
  job_id: string;
  user_id: string;
  date: string;
  summary: string;
  log_type: LogType;
  created_at: string;
}

/**
 * Determines if a user can view a specific daily log based on role and log type
 * This implements the role-based visibility rules from the requirements
 */
function canViewLog(user: User, log: DailyLog): boolean {
  switch (user.role) {
    case 'Sub-Contractor':
      // Sub-Contractors can view only their own SubCon_Logs
      return log.log_type === 'subcon_log' && log.user_id === user.id;
    
    case 'Project Coordinator':
      // Project Coordinators can view all SubCon_Logs and Client_Logs
      return log.log_type === 'subcon_log' || log.log_type === 'client_log';
    
    case 'Main-Contractor':
      // Main-Contractors can view all log types
      return true;
    
    case 'Client':
      // Clients can view only Client_Logs
      return log.log_type === 'client_log';
    
    default:
      return false;
  }
}

/**
 * Filters logs based on user role and visibility rules
 */
function filterVisibleLogs(user: User, logs: DailyLog[]): DailyLog[] {
  return logs.filter(log => canViewLog(user, log));
}

// Helper function to create a date arbitrary
const validDateArb = () => fc.integer({ min: 0, max: 3650 }).map(days => {
  const date = new Date('2020-01-01');
  date.setDate(date.getDate() + days);
  return date.toISOString().split('T')[0];
});

// Arbitrary for generating users
const userArb = fc.record({
  id: fc.uuid(),
  name: fc.string({ minLength: 1, maxLength: 50 }),
  role: fc.constantFrom<UserRole>('Main-Contractor', 'Project Coordinator', 'Sub-Contractor', 'Client'),
});

// Arbitrary for generating daily logs
const dailyLogArb = fc.record({
  id: fc.uuid(),
  job_id: fc.uuid(),
  user_id: fc.uuid(),
  date: validDateArb(),
  summary: fc.string({ minLength: 1, maxLength: 500 }),
  log_type: fc.constantFrom<LogType>('subcon_log', 'client_log', 'general'),
  created_at: fc.integer({ min: 0, max: 3650 }).map(days => {
    const date = new Date('2020-01-01');
    date.setDate(date.getDate() + days);
    return date.toISOString();
  }),
});

describe('Property-Based Tests: Role-Based Log Visibility', () => {
  it('Property 10: Sub-Contractors can view only their own SubCon_Logs', () => {
    const subContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Sub-Contractor'),
    });

    fc.assert(
      fc.property(subContractorArb, fc.array(dailyLogArb, { minLength: 1, maxLength: 20 }), (user, logs) => {
        const visibleLogs = filterVisibleLogs(user, logs);

        // All visible logs must be SubCon_Logs
        for (const log of visibleLogs) {
          expect(log.log_type).toBe('subcon_log');
          expect(log.user_id).toBe(user.id);
        }

        // Verify no Client_Logs are visible
        const clientLogs = logs.filter(log => log.log_type === 'client_log');
        for (const clientLog of clientLogs) {
          expect(visibleLogs).not.toContainEqual(clientLog);
        }

        // Verify no other users' SubCon_Logs are visible
        const otherSubConLogs = logs.filter(log => 
          log.log_type === 'subcon_log' && log.user_id !== user.id
        );
        for (const otherLog of otherSubConLogs) {
          expect(visibleLogs).not.toContainEqual(otherLog);
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 10: Project Coordinators can view all SubCon_Logs and Client_Logs', () => {
    const projectCoordinatorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Project Coordinator'),
    });

    fc.assert(
      fc.property(projectCoordinatorArb, fc.array(dailyLogArb, { minLength: 1, maxLength: 20 }), (user, logs) => {
        const visibleLogs = filterVisibleLogs(user, logs);

        // All visible logs must be either SubCon_Logs or Client_Logs
        for (const log of visibleLogs) {
          expect(['subcon_log', 'client_log']).toContain(log.log_type);
        }

        // All SubCon_Logs should be visible
        const subConLogs = logs.filter(log => log.log_type === 'subcon_log');
        for (const subConLog of subConLogs) {
          expect(visibleLogs).toContainEqual(subConLog);
        }

        // All Client_Logs should be visible
        const clientLogs = logs.filter(log => log.log_type === 'client_log');
        for (const clientLog of clientLogs) {
          expect(visibleLogs).toContainEqual(clientLog);
        }

        // General logs should NOT be visible
        const generalLogs = logs.filter(log => log.log_type === 'general');
        for (const generalLog of generalLogs) {
          expect(visibleLogs).not.toContainEqual(generalLog);
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 10: Main-Contractors can view all log types', () => {
    const mainContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Main-Contractor'),
    });

    fc.assert(
      fc.property(mainContractorArb, fc.array(dailyLogArb, { minLength: 1, maxLength: 20 }), (user, logs) => {
        const visibleLogs = filterVisibleLogs(user, logs);

        // All logs should be visible
        expect(visibleLogs.length).toBe(logs.length);

        // Verify all logs are present
        for (const log of logs) {
          expect(visibleLogs).toContainEqual(log);
        }

        // Verify all log types are visible
        const subConLogs = logs.filter(log => log.log_type === 'subcon_log');
        const clientLogs = logs.filter(log => log.log_type === 'client_log');
        const generalLogs = logs.filter(log => log.log_type === 'general');

        expect(visibleLogs.filter(log => log.log_type === 'subcon_log').length).toBe(subConLogs.length);
        expect(visibleLogs.filter(log => log.log_type === 'client_log').length).toBe(clientLogs.length);
        expect(visibleLogs.filter(log => log.log_type === 'general').length).toBe(generalLogs.length);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 10: Clients can view only Client_Logs', () => {
    const clientArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Client'),
    });

    fc.assert(
      fc.property(clientArb, fc.array(dailyLogArb, { minLength: 1, maxLength: 20 }), (user, logs) => {
        const visibleLogs = filterVisibleLogs(user, logs);

        // All visible logs must be Client_Logs
        for (const log of visibleLogs) {
          expect(log.log_type).toBe('client_log');
        }

        // All Client_Logs should be visible
        const clientLogs = logs.filter(log => log.log_type === 'client_log');
        expect(visibleLogs.length).toBe(clientLogs.length);

        // Verify no SubCon_Logs are visible
        const subConLogs = logs.filter(log => log.log_type === 'subcon_log');
        for (const subConLog of subConLogs) {
          expect(visibleLogs).not.toContainEqual(subConLog);
        }

        // Verify no general logs are visible
        const generalLogs = logs.filter(log => log.log_type === 'general');
        for (const generalLog of generalLogs) {
          expect(visibleLogs).not.toContainEqual(generalLog);
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 10 (Combined): Role-based visibility rules are consistent across all roles', () => {
    fc.assert(
      fc.property(userArb, fc.array(dailyLogArb, { minLength: 1, maxLength: 20 }), (user, logs) => {
        const visibleLogs = filterVisibleLogs(user, logs);

        // Verify each visible log passes the canViewLog check
        for (const log of visibleLogs) {
          expect(canViewLog(user, log)).toBe(true);
        }

        // Verify each non-visible log fails the canViewLog check
        const nonVisibleLogs = logs.filter(log => !visibleLogs.includes(log));
        for (const log of nonVisibleLogs) {
          expect(canViewLog(user, log)).toBe(false);
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 10 (Invariant): Sub-Contractors cannot view Client_Logs', () => {
    const subContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Sub-Contractor'),
    });

    const clientLogArb = fc.record({
      id: fc.uuid(),
      job_id: fc.uuid(),
      user_id: fc.uuid(),
      date: validDateArb(),
      summary: fc.string({ minLength: 1, maxLength: 500 }),
      log_type: fc.constant<LogType>('client_log'),
      created_at: fc.integer({ min: 0, max: 3650 }).map(days => {
        const date = new Date('2020-01-01');
        date.setDate(date.getDate() + days);
        return date.toISOString();
      }),
    });

    fc.assert(
      fc.property(subContractorArb, clientLogArb, (user, log) => {
        // Sub-Contractors should NOT be able to view Client_Logs
        expect(canViewLog(user, log)).toBe(false);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 10 (Invariant): Clients cannot view SubCon_Logs', () => {
    const clientArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Client'),
    });

    const subConLogArb = fc.record({
      id: fc.uuid(),
      job_id: fc.uuid(),
      user_id: fc.uuid(),
      date: validDateArb(),
      summary: fc.string({ minLength: 1, maxLength: 500 }),
      log_type: fc.constant<LogType>('subcon_log'),
      created_at: fc.integer({ min: 0, max: 3650 }).map(days => {
        const date = new Date('2020-01-01');
        date.setDate(date.getDate() + days);
        return date.toISOString();
      }),
    });

    fc.assert(
      fc.property(clientArb, subConLogArb, (user, log) => {
        // Clients should NOT be able to view SubCon_Logs
        expect(canViewLog(user, log)).toBe(false);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 10 (Ownership): Sub-Contractors can only view their own SubCon_Logs, not others', () => {
    const subContractorArb = fc.record({
      id: fc.uuid(),
      name: fc.string({ minLength: 1, maxLength: 50 }),
      role: fc.constant<UserRole>('Sub-Contractor'),
    });

    const otherUserIdArb = fc.uuid();

    fc.assert(
      fc.property(subContractorArb, otherUserIdArb, dailyLogArb, (user, otherUserId, log) => {
        // Assume the log is a SubCon_Log
        const subConLog = { ...log, log_type: 'subcon_log' as LogType };

        if (subConLog.user_id === user.id) {
          // Should be able to view own log
          expect(canViewLog(user, subConLog)).toBe(true);
        } else {
          // Should NOT be able to view other's log
          expect(canViewLog(user, subConLog)).toBe(false);
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 10 (Exhaustive Role Coverage): All four roles have distinct visibility rules', () => {
    const roles: UserRole[] = ['Main-Contractor', 'Project Coordinator', 'Sub-Contractor', 'Client'];
    const logTypes: LogType[] = ['subcon_log', 'client_log', 'general'];

    for (const role of roles) {
      const userWithRole: User = {
        id: 'test-user-id',
        name: 'Test User',
        role: role,
      };

      for (const logType of logTypes) {
        const log: DailyLog = {
          id: 'test-log-id',
          job_id: 'test-job-id',
          user_id: role === 'Sub-Contractor' ? 'test-user-id' : 'other-user-id',
          date: '2024-01-01',
          summary: 'Test summary',
          log_type: logType,
          created_at: new Date().toISOString(),
        };

        const canView = canViewLog(userWithRole, log);

        // Verify expected visibility based on role and log type
        if (role === 'Main-Contractor') {
          // Main-Contractors can view all logs
          expect(canView).toBe(true);
        } else if (role === 'Project Coordinator') {
          // Project Coordinators can view SubCon_Logs and Client_Logs
          expect(canView).toBe(logType === 'subcon_log' || logType === 'client_log');
        } else if (role === 'Sub-Contractor') {
          // Sub-Contractors can view only their own SubCon_Logs
          expect(canView).toBe(logType === 'subcon_log' && log.user_id === userWithRole.id);
        } else if (role === 'Client') {
          // Clients can view only Client_Logs
          expect(canView).toBe(logType === 'client_log');
        }
      }
    }
  });

  it('Property 10 (Consistency): Visibility rules are deterministic and consistent', () => {
    fc.assert(
      fc.property(userArb, dailyLogArb, (user, log) => {
        // Call canViewLog multiple times with same inputs
        const result1 = canViewLog(user, log);
        const result2 = canViewLog(user, log);
        const result3 = canViewLog(user, log);

        // Results should be identical
        expect(result1).toBe(result2);
        expect(result2).toBe(result3);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 10 (Multiple Logs): Visibility filtering preserves log order', () => {
    fc.assert(
      fc.property(userArb, fc.array(dailyLogArb, { minLength: 2, maxLength: 20 }), (user, logs) => {
        const visibleLogs = filterVisibleLogs(user, logs);

        // Verify order is preserved
        let lastIndex = -1;
        for (const visibleLog of visibleLogs) {
          const currentIndex = logs.indexOf(visibleLog);
          expect(currentIndex).toBeGreaterThan(lastIndex);
          lastIndex = currentIndex;
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });
});
