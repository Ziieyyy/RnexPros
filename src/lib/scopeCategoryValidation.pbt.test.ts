import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 24: Scope Category Validation

/**
 * Property 24: Scope Category Validation
 * 
 * For any daily log with scope category 6 (Other) selected, 
 * the other_scope text field must be non-empty.
 * 
 * Additionally validates:
 * - Valid scope categories are integers 0-6
 * - The scope field is an integer array
 * 
 * Validates: Requirements 16.2
 */

interface DailyLogScopeData {
  scope: number[];
  other_scope?: string | null;
}

interface ValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
}

/**
 * Validates daily log scope data
 * Returns validation result with errors for invalid scope configuration
 */
function validateDailyLogScope(logData: DailyLogScopeData): ValidationResult {
  const errors: Record<string, string> = {};

  // Validate scope is an array
  if (!Array.isArray(logData.scope)) {
    errors.scope = 'Scope must be an integer array';
    return { isValid: false, errors };
  }

  // Validate all scope values are integers between 0-6
  for (const category of logData.scope) {
    if (!Number.isInteger(category) || category < 0 || category > 6) {
      errors.scope = 'All scope categories must be integers between 0 and 6';
      break;
    }
  }

  // If scope contains 6 (Other), other_scope must be non-empty
  if (logData.scope.includes(6)) {
    if (!logData.other_scope || logData.other_scope.trim() === '') {
      errors.other_scope = 'Other scope description is required when category 6 (Other) is selected';
    }
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Simulates daily log creation with scope validation
 */
function createDailyLogWithScopeValidation(
  logData: DailyLogScopeData
): { success: boolean; data?: any; error?: string } {
  const validation = validateDailyLogScope(logData);

  if (!validation.isValid) {
    const errorMessages = Object.entries(validation.errors)
      .map(([field, message]) => `${field}: ${message}`)
      .join(', ');
    return {
      success: false,
      error: `Validation failed: ${errorMessages}`,
    };
  }

  return {
    success: true,
    data: {
      id: 'generated-uuid',
      ...logData,
      created_at: new Date().toISOString(),
    },
  };
}

describe('Property 24: Scope Category Validation', () => {
  it('should reject daily log when scope contains 6 (Other) but other_scope is missing', () => {
    fc.assert(
      fc.property(
        fc.record({
          // Generate scope array that includes 6
          scope: fc.array(fc.integer({ min: 0, max: 6 }), { minLength: 1, maxLength: 7 })
            .filter(arr => arr.includes(6)),
          other_scope: fc.constantFrom(undefined, null, '', '   '),
        }),
        (logData) => {
          const result = createDailyLogWithScopeValidation(logData);
          
          // Should fail validation
          expect(result.success).toBe(false);
          expect(result.error).toBeDefined();
          expect(result.error).toContain('other_scope');
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should accept daily log when scope contains 6 (Other) and other_scope is provided', () => {
    fc.assert(
      fc.property(
        fc.record({
          // Generate scope array that includes 6
          scope: fc.array(fc.integer({ min: 0, max: 6 }), { minLength: 1, maxLength: 7 })
            .filter(arr => arr.includes(6)),
          other_scope: fc.string({ minLength: 1, maxLength: 200 })
            .filter(s => s.trim().length > 0),
        }),
        (logData) => {
          const result = createDailyLogWithScopeValidation(logData);
          
          // Should succeed validation
          expect(result.success).toBe(true);
          expect(result.data).toBeDefined();
          expect(result.error).toBeUndefined();
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should accept daily log when scope does not contain 6 and other_scope is missing', () => {
    fc.assert(
      fc.property(
        fc.record({
          // Generate scope array that does NOT include 6
          scope: fc.array(fc.integer({ min: 0, max: 5 }), { minLength: 1, maxLength: 6 }),
          other_scope: fc.constantFrom(undefined, null),
        }),
        (logData) => {
          const result = createDailyLogWithScopeValidation(logData);
          
          // Should succeed validation (other_scope not required)
          expect(result.success).toBe(true);
          expect(result.data).toBeDefined();
          expect(result.error).toBeUndefined();
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject daily log when scope contains invalid category values', () => {
    fc.assert(
      fc.property(
        fc.record({
          // Generate scope array with at least one invalid value (outside 0-6)
          scope: fc.array(
            fc.oneof(
              fc.integer({ min: -100, max: -1 }),
              fc.integer({ min: 7, max: 100 })
            ),
            { minLength: 1, maxLength: 5 }
          ),
          other_scope: fc.option(fc.string({ minLength: 1, maxLength: 200 }), { nil: undefined }),
        }),
        (logData) => {
          const result = createDailyLogWithScopeValidation(logData);
          
          // Should fail validation
          expect(result.success).toBe(false);
          expect(result.error).toBeDefined();
          expect(result.error).toContain('scope');
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject daily log when scope contains non-integer values', () => {
    fc.assert(
      fc.property(
        fc.record({
          // Generate scope array with non-integer values
          scope: fc.array(
            fc.oneof(
              fc.double({ min: 0.1, max: 6.9, noNaN: true }),
              fc.constant(NaN),
              fc.constant(Infinity)
            ),
            { minLength: 1, maxLength: 5 }
          ) as fc.Arbitrary<number[]>,
          other_scope: fc.option(fc.string({ minLength: 1, maxLength: 200 }), { nil: undefined }),
        }),
        (logData) => {
          const result = createDailyLogWithScopeValidation(logData);
          
          // Should fail validation
          expect(result.success).toBe(false);
          expect(result.error).toBeDefined();
          expect(result.error).toContain('scope');
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should accept daily log when scope is empty array', () => {
    fc.assert(
      fc.property(
        fc.record({
          scope: fc.constant([]),
          other_scope: fc.option(fc.string({ minLength: 1, maxLength: 200 }), { nil: undefined }),
        }),
        (logData) => {
          const result = createDailyLogWithScopeValidation(logData);
          
          // Should succeed validation (empty scope is valid)
          expect(result.success).toBe(true);
          expect(result.data).toBeDefined();
          expect(result.error).toBeUndefined();
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should accept daily log when scope contains valid categories (0-6) without duplicates', () => {
    fc.assert(
      fc.property(
        fc.record({
          // Generate unique scope categories between 0-6
          scope: fc.uniqueArray(fc.integer({ min: 0, max: 6 }), { minLength: 1, maxLength: 7 }),
          // If 6 is included, provide other_scope, otherwise optional
          other_scope: fc.string({ minLength: 1, maxLength: 200 })
            .filter(s => s.trim().length > 0),
        }),
        (logData) => {
          // Conditionally set other_scope based on whether 6 is in scope
          const testData = {
            ...logData,
            other_scope: logData.scope.includes(6) ? logData.other_scope : undefined,
          };
          
          const result = createDailyLogWithScopeValidation(testData);
          
          // Should succeed validation
          expect(result.success).toBe(true);
          expect(result.data).toBeDefined();
          expect(result.error).toBeUndefined();
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject daily log when scope contains 6 and other_scope is only whitespace', () => {
    fc.assert(
      fc.property(
        fc.record({
          scope: fc.array(fc.integer({ min: 0, max: 6 }), { minLength: 1, maxLength: 7 })
            .filter(arr => arr.includes(6)),
          // Generate strings with only whitespace
          other_scope: fc.array(fc.constantFrom(' ', '\t', '\n'), { minLength: 1, maxLength: 10 })
            .map(arr => arr.join('')),
        }),
        (logData) => {
          const result = createDailyLogWithScopeValidation(logData);
          
          // Should fail validation
          expect(result.success).toBe(false);
          expect(result.error).toBeDefined();
          expect(result.error).toContain('other_scope');
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should accept daily log when scope contains multiple valid categories including 6 with other_scope', () => {
    fc.assert(
      fc.property(
        fc.record({
          // Generate scope array with multiple categories including 6
          scope: fc.array(fc.integer({ min: 0, max: 6 }), { minLength: 2, maxLength: 7 })
            .filter(arr => arr.includes(6) && arr.length >= 2),
          other_scope: fc.string({ minLength: 1, maxLength: 200 })
            .filter(s => s.trim().length > 0),
        }),
        (logData) => {
          const result = createDailyLogWithScopeValidation(logData);
          
          // Should succeed validation
          expect(result.success).toBe(true);
          expect(result.data).toBeDefined();
          expect(result.error).toBeUndefined();
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});
