import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MeetingSignals } from './meeting-signals';

const api = vi.hoisted(() => ({ getMeetingSignalState: vi.fn(), changeMeetingSignalConsent: vi.fn(), recordMeetingSignal: vi.fn() }));
vi.mock('@/ui-ux/lib/api/interview-meeting', () => api);
const id = '00000000-0000-4000-8000-000000000001';
const off = { enabled: true, policyVersion: 'browser-signals-v2', retentionDays: 7, granted: false, roomVersion: 4, consentVersion: 0 };
const on = { ...off, granted: true, consentVersion: 1 };

beforeEach(() => {
  vi.resetAllMocks();
  vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(true);
  api.getMeetingSignalState.mockResolvedValue(off);
  api.recordMeetingSignal.mockResolvedValue({});
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

it('only sends the scoped event after consent has been acknowledged', async () => {
  api.changeMeetingSignalConsent.mockResolvedValue(on);
  render(<MeetingSignals sessionId={id} roomVersion={4} />);
  const optIn = await screen.findByRole('button', { name: 'Bật chia sẻ' });
  fireEvent.blur(window);
  expect(api.recordMeetingSignal).not.toHaveBeenCalled();
  fireEvent.click(optIn);
  await screen.findByRole('button', { name: 'Tắt chia sẻ' });
  expect(api.changeMeetingSignalConsent).toHaveBeenCalledWith(id, {
    granted: true, policyVersion: 'browser-signals-v2', roomVersion: 4, consentVersion: 0,
  }, expect.any(AbortSignal));
  fireEvent.blur(window);
  await waitFor(() => expect(api.recordMeetingSignal).toHaveBeenCalledOnce());
  expect(api.recordMeetingSignal.mock.calls[0]?.[1]).toEqual({ id: expect.any(String), observedAt: expect.any(String),
    roomVersion: 4, consentVersion: 1, type: 'window_blurred' });
  fireEvent.focus(window);
  expect(api.recordMeetingSignal).toHaveBeenCalledOnce();
});

it('stops reporting when revocation starts and stays paused if the write outcome is unknown', async () => {
  api.getMeetingSignalState.mockResolvedValue(on);
  let rejectUpdate!: (reason: Error) => void;
  api.changeMeetingSignalConsent.mockReturnValue(new Promise((_, reject) => { rejectUpdate = reject; }));
  render(<MeetingSignals sessionId={id} roomVersion={4} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Tắt chia sẻ' }));
  fireEvent.blur(window);
  expect(api.recordMeetingSignal).not.toHaveBeenCalled();
  await act(async () => rejectUpdate(new Error('connection interrupted')));
  fireEvent.click(screen.getByRole('button', { name: 'Tải lại lựa chọn' }));
  await screen.findByText(/Máy chủ ghi nhận đã bật/);
  fireEvent.blur(window);
  expect(api.recordMeetingSignal).not.toHaveBeenCalled();
});

it('tears down listeners and pending requests when leaving the room', async () => {
  api.getMeetingSignalState.mockResolvedValue(on);
  api.recordMeetingSignal.mockReturnValue(new Promise(() => {}));
  const view = render(<MeetingSignals sessionId={id} roomVersion={4} />);
  await screen.findByRole('button', { name: 'Tắt chia sẻ' });
  fireEvent.blur(window);
  const pending = api.recordMeetingSignal.mock.calls[0]?.[2] as AbortSignal;
  expect(pending.aborted).toBe(false);
  view.unmount();
  expect(pending.aborted).toBe(true);
  fireEvent.online(window);
  expect(api.recordMeetingSignal).toHaveBeenCalledOnce();
});

it('exposes display capture only under acknowledged consent and stops it as soon as revocation starts', async () => {
  api.getMeetingSignalState.mockResolvedValue(on);
  let rejectUpdate!: (reason: Error) => void;
  api.changeMeetingSignalConsent.mockReturnValue(new Promise((_, reject) => { rejectUpdate = reject; }));
  const track = Object.assign(new EventTarget(), { stop: vi.fn(), readyState: 'live', getSettings: () => ({ displaySurface: 'monitor' }) });
  const getDisplayMedia = vi.fn().mockResolvedValue({ getTracks: () => [track], getVideoTracks: () => [track] });
  vi.stubGlobal('isSecureContext', true); vi.stubGlobal('navigator', { onLine: true, mediaDevices: { getDisplayMedia } });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(); vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
  render(<MeetingSignals sessionId={id} roomVersion={4} />);
  fireEvent.click(await screen.findByRole('button', { name: 'Chọn nguồn chia sẻ màn hình' }));
  await screen.findByText('Đang mở: Toàn màn hình');
  await waitFor(() => expect(api.recordMeetingSignal).toHaveBeenCalledOnce());
  expect(api.recordMeetingSignal.mock.calls[0]?.[1]).toMatchObject({ type: 'screen_share_monitor', roomVersion: 4, consentVersion: 1 });
  fireEvent.click(screen.getByRole('button', { name: 'Tắt chia sẻ' }));
  expect(track.stop).toHaveBeenCalledOnce();
  expect(screen.queryByRole('button', { name: 'Chọn nguồn chia sẻ màn hình' })).not.toBeInTheDocument();
  await act(async () => rejectUpdate(new Error('unknown write outcome')));
  expect(screen.getByText(/Máy chủ chưa xác nhận thay đổi/)).toBeInTheDocument();
  expect(api.recordMeetingSignal).toHaveBeenCalledOnce();
});

it('serializes a later event behind the send interval instead of dropping it while the first request runs', async () => {
  api.getMeetingSignalState.mockResolvedValue(on);
  const view = render(<MeetingSignals sessionId={id} roomVersion={4} />);
  await screen.findByRole('button', { name: 'Tắt chia sẻ' });
  fireEvent.blur(window); fireEvent.focus(window);
  await waitFor(() => expect(api.recordMeetingSignal).toHaveBeenCalledTimes(2), { timeout: 6500 });
  expect(api.recordMeetingSignal.mock.calls.map(call => call[1].type)).toEqual(['window_blurred', 'window_focused']);
  const first = api.recordMeetingSignal.mock.calls[0]?.[1], second = api.recordMeetingSignal.mock.calls[1]?.[1];
  expect(first.id).not.toBe(second.id); expect(second.consentVersion).toBe(first.consentVersion);
  view.unmount();
}, 8000); // Includes the real 5.1-second privacy/rate-limit dispatch interval.
