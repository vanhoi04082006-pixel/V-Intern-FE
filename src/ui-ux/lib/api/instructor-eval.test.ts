import { afterEach, expect, it, vi } from 'vitest';
import { runCodeReview } from './instructor-eval';

const request = vi.hoisted(() => vi.fn());
vi.mock('./client', () => ({ request }));
afterEach(() => vi.clearAllMocks());

it('reads the real POST code-review array contract and preserves every returned result', async () => {
  request.mockImplementationOnce(async (_route, parse) => parse([
    { id: 'latest', submissionId: 'submission', status: 'awaiting_instructor', result: { score: 90, summary: 'Review awaits instructor confirmation.' } },
    { id: 'older', submissionId: 'submission', status: 'failed', errorCode: 'AI_UNAVAILABLE', result: null },
  ]));
  await expect(runCodeReview('submission')).resolves.toMatchObject([
    { id: 'latest', status: 'awaiting_instructor', score: 90 },
    { id: 'older', status: 'failed', errorCode: 'AI_UNAVAILABLE', summary: null },
  ]);
  expect(request).toHaveBeenCalledWith('/submissions/submission/code-reviews', expect.any(Function), { method: 'POST', body: {} });
});

it('accepts an empty response without fabricating a completed review', async () => {
  request.mockImplementationOnce(async (_route, parse) => parse([]));
  await expect(runCodeReview('submission')).resolves.toEqual([]);
});

it('rejects malformed result rows and encodes the submission path', async () => {
  request.mockImplementationOnce(async (_route, parse) => parse([{ id: 4 }]));
  await expect(runCodeReview('unsafe/id')).rejects.toThrow();
  expect(request.mock.calls[0][0]).toBe('/submissions/unsafe%2Fid/code-reviews');
});
