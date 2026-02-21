import { describe, it, expect } from 'vitest';
import * as fc from 'fast-check';

// Feature: rnexpro-completion, Property 5: Job Search Correctness

/**
 * Property 5: Job Search Correctness
 * 
 * For any search query and set of jobs, all returned results must contain 
 * the search query in either the title or client field (case-insensitive).
 * 
 * Validates: Requirements 5.5
 */

interface Job {
  id: string;
  title: string;
  client: string | null;
  location: string | null;
  start_date: string | null;
  end_date: string | null;
  status: string;
  progress: number;
}

/**
 * Filters jobs by search query (case-insensitive)
 * Matches jobs where title or client contains the search query
 */
function searchJobs(jobs: Job[], searchQuery: string): Job[] {
  const q = searchQuery.trim().toLowerCase();
  
  // Empty search returns all jobs
  if (q === '') {
    return jobs;
  }
  
  return jobs.filter((job) => {
    const matchesTitle = (job.title || '').toLowerCase().includes(q);
    const matchesClient = (job.client || '').toLowerCase().includes(q);
    return matchesTitle || matchesClient;
  });
}

describe('Property 5: Job Search Correctness', () => {
  it('should return only jobs that contain the search query in title or client', () => {
    fc.assert(
      fc.property(
        // Generate an array of jobs
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(fc.date().map(d => d.toISOString().split('T')[0]), { nil: null }),
            end_date: fc.option(fc.date().map(d => d.toISOString().split('T')[0]), { nil: null }),
            status: fc.constantFrom('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 0, maxLength: 20 }
        ),
        // Generate a search query
        fc.string({ maxLength: 50 }),
        (jobs, searchQuery) => {
          const results = searchJobs(jobs, searchQuery);
          const q = searchQuery.trim().toLowerCase();
          
          // If search query is empty, all jobs should be returned
          if (q === '') {
            expect(results.length).toBe(jobs.length);
            return true;
          }
          
          // All returned results must contain the search query in title or client
          for (const job of results) {
            const titleMatches = (job.title || '').toLowerCase().includes(q);
            const clientMatches = (job.client || '').toLowerCase().includes(q);
            
            expect(titleMatches || clientMatches).toBe(true);
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should be case-insensitive when matching search query', () => {
    fc.assert(
      fc.property(
        // Generate jobs with mixed case titles and clients
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(fc.constantFrom('2024-01-01', '2024-06-15', '2024-12-31'), { nil: null }),
            end_date: fc.option(fc.constantFrom('2024-01-01', '2024-06-15', '2024-12-31'), { nil: null }),
            status: fc.constantFrom('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 1, maxLength: 20 }
        ),
        // Generate a search query with mixed case
        fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
        (jobs, searchQuery) => {
          const lowerResults = searchJobs(jobs, searchQuery.toLowerCase());
          const upperResults = searchJobs(jobs, searchQuery.toUpperCase());
          const mixedResults = searchJobs(jobs, searchQuery);
          
          // All three should return the same results (case-insensitive)
          expect(lowerResults.length).toBe(upperResults.length);
          expect(lowerResults.length).toBe(mixedResults.length);
          
          // Verify the same job IDs are returned
          const lowerIds = lowerResults.map(j => j.id).sort();
          const upperIds = upperResults.map(j => j.id).sort();
          const mixedIds = mixedResults.map(j => j.id).sort();
          
          expect(lowerIds).toEqual(upperIds);
          expect(lowerIds).toEqual(mixedIds);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return empty array when no jobs match the search query', () => {
    fc.assert(
      fc.property(
        // Generate jobs with specific titles and clients
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.constantFrom('Project A', 'Project B', 'Project C'),
            client: fc.option(fc.constantFrom('Client X', 'Client Y', 'Client Z'), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(fc.date().map(d => d.toISOString().split('T')[0]), { nil: null }),
            end_date: fc.option(fc.date().map(d => d.toISOString().split('T')[0]), { nil: null }),
            status: fc.constantFrom('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 1, maxLength: 10 }
        ),
        (jobs) => {
          // Search for something that definitely doesn't exist
          const nonExistentQuery = 'ZZZZZ_NONEXISTENT_QUERY_12345';
          const results = searchJobs(jobs, nonExistentQuery);
          
          // Should return empty array
          expect(results.length).toBe(0);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle empty search query by returning all jobs', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(fc.constantFrom('2024-01-01', '2024-06-15', '2024-12-31'), { nil: null }),
            end_date: fc.option(fc.constantFrom('2024-01-01', '2024-06-15', '2024-12-31'), { nil: null }),
            status: fc.constantFrom('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 0, maxLength: 20 }
        ),
        (jobs) => {
          // Test with empty string
          const emptyResults = searchJobs(jobs, '');
          expect(emptyResults.length).toBe(jobs.length);
          
          // Test with whitespace only
          const whitespaceResults = searchJobs(jobs, '   ');
          expect(whitespaceResults.length).toBe(jobs.length);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle null client values correctly', () => {
    fc.assert(
      fc.property(
        // Generate jobs with null clients
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.constant(null),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(fc.date().map(d => d.toISOString().split('T')[0]), { nil: null }),
            end_date: fc.option(fc.date().map(d => d.toISOString().split('T')[0]), { nil: null }),
            status: fc.constantFrom('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 1, maxLength: 10 }
        ),
        fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
        (jobs, searchQuery) => {
          const results = searchJobs(jobs, searchQuery);
          
          // Should not throw error with null clients
          // Results should only match based on title
          for (const job of results) {
            const titleMatches = (job.title || '').toLowerCase().includes(searchQuery.trim().toLowerCase());
            expect(titleMatches).toBe(true);
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should match partial strings in title or client', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 5, maxLength: 50 }).filter(s => s.trim().length >= 5),
        (baseString) => {
          // Create a job with the base string in title
          const jobWithTitle: Job = {
            id: 'job-1',
            title: `Project ${baseString} Alpha`,
            client: 'Some Client',
            location: 'Location',
            start_date: '2024-01-01',
            end_date: '2024-12-31',
            status: 'active',
            progress: 50,
          };
          
          // Create a job with the base string in client
          const jobWithClient: Job = {
            id: 'job-2',
            title: 'Some Project',
            client: `Client ${baseString} Corp`,
            location: 'Location',
            start_date: '2024-01-01',
            end_date: '2024-12-31',
            status: 'active',
            progress: 50,
          };
          
          // Create a job without the base string
          const jobWithout: Job = {
            id: 'job-3',
            title: 'Different Project',
            client: 'Different Client',
            location: 'Location',
            start_date: '2024-01-01',
            end_date: '2024-12-31',
            status: 'active',
            progress: 50,
          };
          
          const jobs = [jobWithTitle, jobWithClient, jobWithout];
          
          // Search for the base string
          const results = searchJobs(jobs, baseString);
          
          // Should match the first two jobs but not the third
          expect(results.length).toBeGreaterThanOrEqual(2);
          expect(results.some(j => j.id === 'job-1')).toBe(true);
          expect(results.some(j => j.id === 'job-2')).toBe(true);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle special characters in search query', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(fc.date().map(d => d.toISOString().split('T')[0]), { nil: null }),
            end_date: fc.option(fc.date().map(d => d.toISOString().split('T')[0]), { nil: null }),
            status: fc.constantFrom('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 1, maxLength: 10 }
        ),
        // Generate search query with special characters
        fc.string({ minLength: 1, maxLength: 20 }),
        (jobs, searchQuery) => {
          // Should not throw error with special characters
          const results = searchJobs(jobs, searchQuery);
          
          // Verify all results match the query
          const q = searchQuery.trim().toLowerCase();
          if (q !== '') {
            for (const job of results) {
              const titleMatches = (job.title || '').toLowerCase().includes(q);
              const clientMatches = (job.client || '').toLowerCase().includes(q);
              expect(titleMatches || clientMatches).toBe(true);
            }
          }
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should return consistent results for the same query', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(fc.date().map(d => d.toISOString().split('T')[0]), { nil: null }),
            end_date: fc.option(fc.date().map(d => d.toISOString().split('T')[0]), { nil: null }),
            status: fc.constantFrom('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 1, maxLength: 20 }
        ),
        fc.string({ maxLength: 50 }),
        (jobs, searchQuery) => {
          // Run search multiple times
          const results1 = searchJobs(jobs, searchQuery);
          const results2 = searchJobs(jobs, searchQuery);
          const results3 = searchJobs(jobs, searchQuery);
          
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

  it('should not match jobs where query is not in title or client', () => {
    fc.assert(
      fc.property(
        fc.string({ minLength: 10, maxLength: 20 }).filter(s => {
          const trimmed = s.trim();
          // Ensure the string doesn't contain common substrings
          return trimmed.length >= 10 && 
                 !trimmed.includes('A') && 
                 !trimmed.includes('B') && 
                 !trimmed.includes('C') && 
                 !trimmed.includes('D');
        }),
        (searchQuery) => {
          // Create jobs that definitely don't contain the search query
          const jobs: Job[] = [
            {
              id: 'job-1',
              title: 'AAAA',
              client: 'BBBB',
              location: searchQuery, // Query is in location, not title/client
              start_date: '2024-01-01',
              end_date: '2024-12-31',
              status: 'active',
              progress: 50,
            },
            {
              id: 'job-2',
              title: 'CCCC',
              client: 'DDDD',
              location: 'Location',
              start_date: '2024-01-01',
              end_date: '2024-12-31',
              status: 'active',
              progress: 50,
            },
          ];
          
          const results = searchJobs(jobs, searchQuery);
          
          // Should not match any jobs (query is only in location, not title/client)
          expect(results.length).toBe(0);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });

  it('should handle whitespace in search query correctly', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            id: fc.uuid(),
            title: fc.string({ minLength: 1, maxLength: 100 }),
            client: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            location: fc.option(fc.string({ minLength: 1, maxLength: 100 }), { nil: null }),
            start_date: fc.option(fc.date().map(d => d.toISOString().split('T')[0]), { nil: null }),
            end_date: fc.option(fc.date().map(d => d.toISOString().split('T')[0]), { nil: null }),
            status: fc.constantFrom('pending', 'active', 'completed', 'on-hold'),
            progress: fc.integer({ min: 0, max: 100 }),
          }),
          { minLength: 1, maxLength: 10 }
        ),
        fc.string({ minLength: 1, maxLength: 20 }).filter(s => s.trim().length > 0),
        (jobs, searchQuery) => {
          // Add whitespace around the query
          const queryWithWhitespace = `  ${searchQuery}  `;
          
          const results1 = searchJobs(jobs, searchQuery);
          const results2 = searchJobs(jobs, queryWithWhitespace);
          
          // Should return the same results (whitespace is trimmed)
          expect(results1.length).toBe(results2.length);
          
          const ids1 = results1.map(j => j.id).sort();
          const ids2 = results2.map(j => j.id).sort();
          
          expect(ids1).toEqual(ids2);
          
          return true;
        }
      ),
      { numRuns: 100 }
    );
  });
});
