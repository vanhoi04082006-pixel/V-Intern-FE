import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { resendCommunication } from './system';
beforeEach(() => vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'http://qa.vintern.test/api/v1'));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it('sends explicit uncertain-delivery acknowledgement and preserves a queue receipt', async () => {
  const fetcher=vi.fn<typeof fetch>(async () => Response.json({ queued: true }));
  vi.stubGlobal('fetch',fetcher);
  expect(await resendCommunication('qa-mail',true)).toEqual({ queued: true });
  expect(JSON.parse(String(fetcher.mock.calls[0][1]?.body))).toEqual({ acknowledgeUncertain: true });
});

it.each([null, {}, { queued: false }])('does not treat an unconfirmed queue response as success: %j', async payload => {
  vi.stubGlobal('fetch',vi.fn(async () => Response.json(payload)));
  await expect(resendCommunication('qa-mail')).rejects.toBeDefined();
});
