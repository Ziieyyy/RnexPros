import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 12: Client Comment Restriction

/**
 * Property 12: Client Comment Restriction
 * 
 * For any attempt by a Client to comment on a log, the operation must succeed 
 * only if the log type is 'client_log'.
 * 
 * Validates: Requirements 6.10
 */

type LogType = "subcon_log" | "client_log" | "general";
type UserRole = "Main-Contractor" | "Project Coordinator" | "Sub-Contractor" | "Client";

interface User {
  id: string;
  role: UserRole;
}

interface DailyLog {
  id: string;
  log_type: LogType;
  user_id: string;
}

/**
 * Normalizes log type strings to canonical form
 */
function normalizeLogType(raw: unknown): LogType {
  const s = String(raw || "").toLowerCase().trim();
  if (s === "subcon_log" || s === "subcon" || s === "sub-con") return "subcon_log";
  if (s === "client_log" || s === "client") return "client_log";
  return "general";
}

/**
 * Determines if a user can comment on a log based on role and log type
 * This is the implementation from DailyLogDetailPage.tsx
 */
function canComment(user: User | null, logDetail: DailyLog | null): boolean {
  if (!user || !logDetail) return false;

  const logType = normalizeLogType(logDetail.log_type);

  // Client: Can comment on Client_Logs only
  if (user.role === "Client") {
    return logType === "client_log";
  }

  // Project Coordinator and Main-Contractor: Can comment on all logs
  if (user.role === "Project Coordinator" || user.role === "Main-Contractor") {
    return true;
  }

  // Sub-Contractor: Can comment on own SubCon_Logs
  if (user.role === "Sub-Contractor") {
    return logType === "subcon_log" && logDetail.user_id === user.id;
  }

  return false;
}

describe('Property-Based Tests: Client Comment Restriction', () => {
  it('Property 12: Clients can ONLY comment on client_log type logs', () => {
    // Arbitrary for generating user IDs
    const userIdArb = fc.uuid();

    // Arbitrary for generating log IDs
    const logIdArb = fc.uuid();

    // Arbitrary for generating log types
    const logTypeArb = fc.constantFrom<LogType>("subcon_log", "client_log", "general");

    // Arbitrary for generating Client users
    const clientUserArb = userIdArb.map(id => ({
      id,
      role: "Client" as const,
    }));

    // Arbitrary for generating daily logs
    const dailyLogArb = fc.record({
      id: logIdArb,
      log_type: logTypeArb,
      user_id: userIdArb,
    });

    // Property: For any Client user and any daily log,
    // canComment returns true if and only if log_type is 'client_log'
    fc.assert(
      fc.property(clientUserArb, dailyLogArb, (user, log) => {
        const result = canComment(user, log);
        const expectedResult = normalizeLogType(log.log_type) === "client_log";
        
        return result === expectedResult;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 12 (Negative): Clients cannot comment on subcon_log type logs', () => {
    // Arbitrary for generating user IDs
    const userIdArb = fc.uuid();

    // Arbitrary for generating log IDs
    const logIdArb = fc.uuid();

    // Arbitrary for generating Client users
    const clientUserArb = userIdArb.map(id => ({
      id,
      role: "Client" as const,
    }));

    // Arbitrary for generating SubCon logs
    const subconLogArb = fc.record({
      id: logIdArb,
      log_type: fc.constant<LogType>("subcon_log"),
      user_id: userIdArb,
    });

    // Property: For any Client user and any SubCon log,
    // canComment must return false
    fc.assert(
      fc.property(clientUserArb, subconLogArb, (user, log) => {
        const result = canComment(user, log);
        
        return result === false;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 12 (Positive): Clients can comment on client_log type logs', () => {
    // Arbitrary for generating user IDs
    const userIdArb = fc.uuid();

    // Arbitrary for generating log IDs
    const logIdArb = fc.uuid();

    // Arbitrary for generating Client users
    const clientUserArb = userIdArb.map(id => ({
      id,
      role: "Client" as const,
    }));

    // Arbitrary for generating Client logs
    const clientLogArb = fc.record({
      id: logIdArb,
      log_type: fc.constant<LogType>("client_log"),
      user_id: userIdArb,
    });

    // Property: For any Client user and any Client log,
    // canComment must return true
    fc.assert(
      fc.property(clientUserArb, clientLogArb, (user, log) => {
        const result = canComment(user, log);
        
        return result === true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 12 (Edge Case): Clients cannot comment on general type logs', () => {
    // Arbitrary for generating user IDs
    const userIdArb = fc.uuid();

    // Arbitrary for generating log IDs
    const logIdArb = fc.uuid();

    // Arbitrary for generating Client users
    const clientUserArb = userIdArb.map(id => ({
      id,
      role: "Client" as const,
    }));

    // Arbitrary for generating general logs
    const generalLogArb = fc.record({
      id: logIdArb,
      log_type: fc.constant<LogType>("general"),
      user_id: userIdArb,
    });

    // Property: For any Client user and any general log,
    // canComment must return false
    fc.assert(
      fc.property(clientUserArb, generalLogArb, (user, log) => {
        const result = canComment(user, log);
        
        return result === false;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 12 (Comparison): Non-Client roles have different comment permissions', () => {
    // Arbitrary for generating user IDs
    const userIdArb = fc.uuid();

    // Arbitrary for generating log IDs
    const logIdArb = fc.uuid();

    // Arbitrary for generating non-Client roles
    const nonClientRoleArb = fc.constantFrom<UserRole>(
      "Main-Contractor",
      "Project Coordinator",
      "Sub-Contractor"
    );

    // Arbitrary for generating non-Client users
    const nonClientUserArb = fc.record({
      id: userIdArb,
      role: nonClientRoleArb,
    });

    // Arbitrary for generating SubCon logs
    const subconLogArb = fc.record({
      id: logIdArb,
      log_type: fc.constant<LogType>("subcon_log"),
      user_id: userIdArb,
    });

    // Property: For non-Client roles, commenting on SubCon logs may be allowed
    // (depending on the specific role and ownership)
    // This verifies that the Client restriction is unique
    fc.assert(
      fc.property(nonClientUserArb, subconLogArb, (user, log) => {
        const result = canComment(user, log);
        
        // Main-Contractor and Project Coordinator can always comment
        if (user.role === "Main-Contractor" || user.role === "Project Coordinator") {
          return result === true;
        }
        
        // Sub-Contractor can comment on own logs
        if (user.role === "Sub-Contractor") {
          return result === (log.user_id === user.id);
        }
        
        return true; // Should not reach here
      }),
      { numRuns: 100 }
    );
  });
});
