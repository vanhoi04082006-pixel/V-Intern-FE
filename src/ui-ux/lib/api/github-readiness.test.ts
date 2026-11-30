import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { getRepositoryAccount } from './github';

beforeEach(() => vi.stubEnv('NEXT_PUBLIC_API_BASE_URL', 'http://qa.vintern.test/api/v1'));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

it.each([true, false])('preserves the server repository readiness flag: %s', async ready => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ configured: true, connected: true, login: 'qa-owner', ready })));
  expect(await getRepositoryAccount()).toMatchObject({ connected: true, ready });
});

it('keeps readiness unknown when the response does not contain evidence of readiness', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ configured: true, connected: true, login: 'qa-owner' })));
  expect(await getRepositoryAccount()).toHaveProperty('ready', null);
});
