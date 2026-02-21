import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 7: Required Job Fields Validation

/**
 * Property 7: Required Job Fields Validation
 * 
 * For any job creation attempt, if any of the required fields 
 * (title, client, location, start_date, end_date) are missing or empty, 
 * the operation must be rejected with a validation error.
 * 
 * Validates: Requirements 5.1
 */

interface JobCreationData {
  title?: string | null;
  client?: string | null;
  location?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  description?: string;
  status?: string;
  progress?: number;
}

interface ValidationResult {
  isValid: boolean;
  errors: Record<string, string>;
}

/**
 * Validates job creation data for required fields
 * Returns validation result with errors for missing/empty fields
 */
function validateJobCreation(jobData: JobCreationData): ValidationResult {
  const errors: Record<string, string> = {};

  // Check title
  if (!jobData.title || jobData.title.trim() === '') {
    errors.title = 'Title is required';
  }

  // Check client
  if (!jobData.client || jobData.client.trim() === '') {
    errors.client = 'Client is required';
  }

  // Check location
  if (!jobData.location || jobData.location.trim() === '') {
    errors.location = 'Location is required';
  }

  // Check start_date
  if (!jobData.start_date || jobData.start_date.trim() === '') {
    errors.start_date = 'Start date is required';
  }

  // Check end_date
  if (!jobData.end_date || jobData.end_date.trim() === '') {
    errors.end_date = 'End date is required';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Simulates job creation with validation
 * Throws an error if validation fails
 */
function createJobWithValidation(jobData: JobCreationData): { success: boolean; data?: any; error?: string } {
  const validation = validateJobCreation(jobData);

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
      ...jobData,
      created_at: new Date().toISOString(),
    },
  };
}

describe('Property 7: Required Job Fields Validation', () => {
  it('should reject job creation when title is missing or empty', () => {
    fc.assert(
      fc.property(
        fc.record({
          title: fc.constantFrom(undefined, null, '', '   '),
          client: fc.string({ minLength: 1, maxLength: 100 }),
          location: fc.string({ minLength: 1, maxLength: 100 }),
          start_date: fc.date().map(d => d.toISOString().split('T')[0]),
          end_date: fc.date().map(d => d.toISOString().split('T')[0]),
        }),
        (jobData) => {
          const result = createJobWithValidation(jobData);
          
          // Should fail validation
          expect(result.success).toBe(false);
          expect(result.error).toBeDefined();
          expect(result.error).toContain('title');
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject job creation when client is missing or empty', () => {
    fc.assert(
      fc.property(
        fc.record({
          title: fc.string({ minLength: 1, maxLength: 100 }),
          client: fc.constantFrom(undefined, null, '', '   '),
          location: fc.string({ minLength: 1, maxLength: 100 }),
          start_date: fc.date().map(d => d.toISOString().split('T')[0]),
          end_date: fc.date().map(d => d.toISOString().split('T')[0]),
        }),
        (jobData) => {
          const result = createJobWithValidation(jobData);
          
          // Should fail validation
          expect(result.success).toBe(false);
          expect(result.error).toBeDefined();
          expect(result.error).toContain('client');
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject job creation when location is missing or empty', () => {
    fc.assert(
      fc.property(
        fc.record({
          title: fc.string({ minLength: 1, maxLength: 100 }),
          client: fc.string({ minLength: 1, maxLength: 100 }),
          location: fc.constantFrom(undefined, null, '', '   '),
          start_date: fc.date().map(d => d.toISOString().split('T')[0]),
          end_date: fc.date().map(d => d.toISOString().split('T')[0]),
        }),
        (jobData) => {
          const result = createJobWithValidation(jobData);
          
          // Should fail validation
          expect(result.success).toBe(false);
          expect(result.error).toBeDefined();
          expect(result.error).toContain('location');
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject job creation when start_date is missing or empty', () => {
    fc.assert(
      fc.property(
        fc.record({
          title: fc.string({ minLength: 1, maxLength: 100 }),
          client: fc.string({ minLength: 1, maxLength: 100 }),
          location: fc.string({ minLength: 1, maxLength: 100 }),
          start_date: fc.constantFrom(undefined, null, '', '   '),
          end_date: fc.date().map(d => d.toISOString().split('T')[0]),
        }),
        (jobData) => {
          const result = createJobWithValidation(jobData);
          
          // Should fail validation
          expect(result.success).toBe(false);
          expect(result.error).toBeDefined();
          expect(result.error).toContain('start_date');
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject job creation when end_date is missing or empty', () => {
    fc.assert(
      fc.property(
        fc.record({
          title: fc.string({ minLength: 1, maxLength: 100 }),
          client: fc.string({ minLength: 1, maxLength: 100 }),
          location: fc.string({ minLength: 1, maxLength: 100 }),
          start_date: fc.date().map(d => d.toISOString().split('T')[0]),
          end_date: fc.constantFrom(undefined, null, '', '   '),
        }),
        (jobData) => {
          const result = createJobWithValidation(jobData);
          
          // Should fail validation
          expect(result.success).toBe(false);
          expect(result.error).toBeDefined();
          expect(result.error).toContain('end_date');
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should reject job creation when multiple required fields are missing', () => {
    fc.assert(
      fc.property(
        fc.record({
          title: fc.option(fc.constantFrom('', '   '), { nil: undefined }),
          client: fc.option(fc.constantFrom('', '   '), { nil: undefined }),
          location: fc.option(fc.constantFrom('', '   '), { nil: undefined }),
          start_date: fc.option(fc.constantFrom('', '   '), { nil: undefined }),
          end_date: fc.option(fc.constantFrom('', '   '), { nil: undefined }),
        }),
        (jobData) => {
          const result = createJobWithValidation(jobData);
          
          // Should fail validation
          expect(result.success).toBe(false);
          expect(result.error).toBeDefined();
          
          // Count how many fields are missing
          const validation = validateJobCreation(jobData);
          const errorCount = Object.keys(validation.errors).length;
          
          // At least one field should be invalid
          expect(errorCount).toBeGreaterThan(0);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should accept job creation when all required fields are provided', () => {
    fc.assert(
      fc.property(
        fc.record({
          // Generate non-empty strings with at least one non-whitespace character
          title: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          client: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          location: fc.string({ minLength: 1, maxLength: 100 }).filter(s => s.trim().length > 0),
          start_date: fc.date().map(d => d.toISOString().split('T')[0]),
          end_date: fc.date().map(d => d.toISOString().split('T')[0]),
          description: fc.option(fc.string({ maxLength: 500 }), { nil: undefined }),
          status: fc.option(fc.constantFrom('pending', 'in-progress', 'completed', 'on-hold'), { nil: undefined }),
          progress: fc.option(fc.integer({ min: 0, max: 100 }), { nil: undefined }),
        }),
        (jobData) => {
          const result = createJobWithValidation(jobData);
          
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

  it('should reject job creation when required fields contain only whitespace', () => {
    fc.assert(
      fc.property(
        fc.record({
          // Generate strings with only whitespace using array of whitespace chars
          title: fc.array(fc.constantFrom(' ', '\t', '\n'), { minLength: 1, maxLength: 10 }).map(arr => arr.join('')),
          client: fc.array(fc.constantFrom(' ', '\t', '\n'), { minLength: 1, maxLength: 10 }).map(arr => arr.join('')),
          location: fc.array(fc.constantFrom(' ', '\t', '\n'), { minLength: 1, maxLength: 10 }).map(arr => arr.join('')),
          start_date: fc.array(fc.constantFrom(' ', '\t'), { minLength: 1, maxLength: 5 }).map(arr => arr.join('')),
          end_date: fc.array(fc.constantFrom(' ', '\t'), { minLength: 1, maxLength: 5 }).map(arr => arr.join('')),
        }),
        (jobData) => {
          const result = createJobWithValidation(jobData);
          
          // Should fail validation for all fields
          expect(result.success).toBe(false);
          expect(result.error).toBeDefined();
          
          const validation = validateJobCreation(jobData);
          
          // All required fields should have errors
          expect(validation.errors.title).toBeDefined();
          expect(validation.errors.client).toBeDefined();
          expect(validation.errors.location).toBeDefined();
          expect(validation.errors.start_date).toBeDefined();
          expect(validation.errors.end_date).toBeDefined();
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});
