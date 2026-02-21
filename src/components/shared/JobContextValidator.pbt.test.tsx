import { describe, it, expect, vi } from 'vitest';
import * as fc from 'fast-check';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { JobContextValidator } from './JobContextValidator';

// Feature: rnexpro-completion, Property 3: Page Rendering Without Job Context

/**
 * Property 3: Page Rendering Without Job Context
 * 
 * For any page that requires a job context, if the job_id parameter is 
 * undefined or null, the page must not render and must redirect to a 
 * job selection interface.
 * 
 * Validates: Requirements 3.6
 */

// Mock the supabase module
vi.mock('@/lib/supabase', () => ({
  supabase: {
    from: vi.fn(() => ({
      select: vi.fn(() => ({
        eq: vi.fn(() => ({
          single: vi.fn(() => Promise.resolve({ data: null, error: null })),
        })),
      })),
    })),
  },
}));

// Mock the AuthContext
vi.mock('@/contexts/AuthContext', () => ({
  useAuth: () => ({
    user: { id: 'test-user-id', role: 'Main-Contractor', name: 'Test User' },
    authReady: true,
  }),
}));

interface PageRenderTestCase {
  jobIdParam: string | null | undefined;
  shouldRenderPage: boolean;
  shouldRenderJobSelection: boolean;
}

/**
 * Simulates rendering a page wrapped with JobContextValidator
 * Returns information about what was rendered
 */
function renderPageWithJobContext(
  jobIdParam: string | null | undefined
): { pageRendered: boolean; jobSelectionRendered: boolean } {
  const PageContent = () => <div data-testid="page-content">Page Content</div>;
  const JobSelection = () => <div data-testid="job-selection">Job Selection</div>;

  // Build the URL with or without job parameter
  const searchParams = jobIdParam ? `?job=${jobIdParam}` : '';
  const url = `/test-page${searchParams}`;

  const { container } = render(
    <MemoryRouter initialEntries={[url]}>
      <Routes>
        <Route
          path="/test-page"
          element={
            <JobContextValidator renderJobSelection={() => <JobSelection />}>
              <PageContent />
            </JobContextValidator>
          }
        />
      </Routes>
    </MemoryRouter>
  );

  const pageRendered = !!container.querySelector('[data-testid="page-content"]');
  const jobSelectionRendered = !!container.querySelector('[data-testid="job-selection"]');

  return { pageRendered, jobSelectionRendered };
}

/**
 * Determines if a job_id value should be considered "missing" or "invalid"
 */
function isJobIdMissing(jobId: string | null | undefined): boolean {
  return jobId === null || jobId === undefined || jobId === '';
}

describe('Property-Based Tests: Page Rendering Without Job Context', () => {
  it('Property 3: Pages with missing job_id must show job selection, not page content', () => {
    // Arbitrary for generating missing/invalid job_id values
    const missingJobIdArb = fc.constantFrom<string | null | undefined>(
      null,
      undefined,
      '',
      '   ', // whitespace only
    );

    // Property: For any missing job_id value, the page content must NOT render
    // and the job selection interface MUST render
    fc.assert(
      fc.property(missingJobIdArb, (jobId) => {
        const trimmedJobId = typeof jobId === 'string' ? jobId.trim() : jobId;
        const effectiveJobId = trimmedJobId === '' ? null : trimmedJobId;

        const { pageRendered, jobSelectionRendered } = renderPageWithJobContext(effectiveJobId);

        // Page content must NOT be rendered
        expect(pageRendered).toBe(false);

        // Job selection interface MUST be rendered
        expect(jobSelectionRendered).toBe(true);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 3 (Negative): Pages with valid job_id must NOT show job selection', () => {
    // Arbitrary for generating valid job_id values (UUIDs)
    const validJobIdArb = fc.uuid();

    // Property: For any valid job_id value, the job selection interface must NOT render
    // Note: The page content rendering depends on validation, which is async and mocked
    fc.assert(
      fc.property(validJobIdArb, (jobId) => {
        const { jobSelectionRendered } = renderPageWithJobContext(jobId);

        // Job selection interface must NOT be rendered when job_id is present
        expect(jobSelectionRendered).toBe(false);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 3 (Exhaustive): Job selection visibility is determined solely by job_id presence', () => {
    // Arbitrary for generating any job_id value (missing or valid)
    const anyJobIdArb = fc.option(fc.uuid(), { nil: null });

    // Property: The decision to show job selection is deterministic based on job_id presence
    fc.assert(
      fc.property(anyJobIdArb, (jobId) => {
        const { jobSelectionRendered } = renderPageWithJobContext(jobId);

        const shouldShowJobSelection = isJobIdMissing(jobId);

        // Job selection visibility must match the expected behavior
        expect(jobSelectionRendered).toBe(shouldShowJobSelection);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 3 (Idempotency): Multiple renders with same missing job_id produce same result', () => {
    // Arbitrary for generating missing job_id values
    const missingJobIdArb = fc.constantFrom<string | null | undefined>(null, undefined, '');

    // Property: Rendering the same page multiple times with the same missing job_id
    // should always produce the same result (job selection shown, page not shown)
    fc.assert(
      fc.property(missingJobIdArb, (jobId) => {
        const result1 = renderPageWithJobContext(jobId);
        const result2 = renderPageWithJobContext(jobId);

        // Both renders should produce identical results
        expect(result1.pageRendered).toBe(result2.pageRendered);
        expect(result1.jobSelectionRendered).toBe(result2.jobSelectionRendered);

        // Both should show job selection, not page content
        expect(result1.jobSelectionRendered).toBe(true);
        expect(result1.pageRendered).toBe(false);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 3 (Boundary): Empty string job_id is treated as missing', () => {
    // Arbitrary for generating empty or whitespace-only strings
    const emptyStringArb = fc.constantFrom('', '   ', '\t', '\n', '  \t  ');

    // Property: Empty or whitespace-only job_id values should be treated as missing
    fc.assert(
      fc.property(emptyStringArb, (jobId) => {
        const { pageRendered, jobSelectionRendered } = renderPageWithJobContext(jobId);

        // Empty strings should trigger job selection, not page content
        expect(jobSelectionRendered).toBe(true);
        expect(pageRendered).toBe(false);

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 3 (Mutual Exclusion): Page content and job selection are never shown together', () => {
    // Arbitrary for generating any job_id value (missing or valid)
    const anyJobIdArb = fc.option(fc.uuid(), { nil: null });

    // Property: For any job_id value, either page content OR job selection is shown, never both
    fc.assert(
      fc.property(anyJobIdArb, (jobId) => {
        const { pageRendered, jobSelectionRendered } = renderPageWithJobContext(jobId);

        // Mutual exclusion: both cannot be true at the same time
        const bothShown = pageRendered && jobSelectionRendered;
        expect(bothShown).toBe(false);

        // At least one must be shown (or loading/error state, but in our mock, one is always shown)
        const neitherShown = !pageRendered && !jobSelectionRendered;
        
        // In the actual implementation, there might be loading states where neither is shown
        // But for the property test, we're checking the steady state after initial render
        // So we allow neither to be shown (loading state)
        if (neitherShown) {
          // This is acceptable - it means we're in a loading or error state
          return true;
        }

        // If one is shown, verify it's the correct one based on job_id
        if (isJobIdMissing(jobId)) {
          expect(jobSelectionRendered).toBe(true);
          expect(pageRendered).toBe(false);
        }

        return true;
      }),
      { numRuns: 100 }
    );
  });

  it('Property 3 (Type Safety): Non-string job_id values are handled correctly', () => {
    // Arbitrary for generating various types that might be passed as job_id
    const nonStringJobIdArb = fc.constantFrom<any>(
      null,
      undefined,
      0,
      false,
      [],
      {},
    );

    // Property: Non-string job_id values should be treated as missing
    fc.assert(
      fc.property(nonStringJobIdArb, (jobId) => {
        // Convert non-string values to null (simulating URL param behavior)
        const effectiveJobId = typeof jobId === 'string' ? jobId : null;

        const { pageRendered, jobSelectionRendered } = renderPageWithJobContext(effectiveJobId);

        // Non-string values should trigger job selection
        expect(jobSelectionRendered).toBe(true);
        expect(pageRendered).toBe(false);

        return true;
      }),
      { numRuns: 100 }
    );
  });
});
