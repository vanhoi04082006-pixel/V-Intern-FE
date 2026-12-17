import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MeetingDisplay } from './meeting-display';
const capture = vi.fn(), report = vi.fn();
function source(surface?: string) {
  const track = Object.assign(new EventTarget(), { stop: vi.fn(), readyState: 'live', getSettings: () => ({ displaySurface: surface }) });
  return { track, stream: { getVideoTracks: () => [track], getTracks: () => [track] } as unknown as MediaStream };
}
beforeEach(() => {
  vi.clearAllMocks(); vi.stubGlobal('isSecureContext', true); vi.stubGlobal('navigator', { mediaDevices: { getDisplayMedia: capture } });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(); vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
it('requests a low-frame-rate, audio-free source only after an explicit click and reports no image content', async () => {
  const f = source('monitor'); capture.mockResolvedValue(f.stream);
  render(<MeetingDisplay active onSignal={report} />); expect(capture).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Chọn nguồn chia sẻ màn hình' }));
  await screen.findByText('Đang mở: Toàn màn hình');
  expect(capture).toHaveBeenCalledWith({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 5, max: 5 } } });
  expect(report.mock.calls).toEqual([['screen_share_monitor']]);
  fireEvent.click(screen.getByRole('button', { name: 'Dừng chia sẻ màn hình' }));
  expect(f.track.stop).toHaveBeenCalledOnce(); expect(report.mock.calls).toEqual([['screen_share_monitor'], ['screen_share_stopped']]);
});
it.each(['window', 'browser', undefined, 'untrusted-window-title'])('does not claim whole-screen capture for source %s', async value => {
  const f = source(value); capture.mockResolvedValue(f.stream);
  render(<MeetingDisplay active onSignal={report} />); fireEvent.click(screen.getByRole('button', { name: 'Chọn nguồn chia sẻ màn hình' }));
  await screen.findByText('Nguồn này không xác nhận bạn đang chia sẻ toàn màn hình.');
  expect(report).toHaveBeenCalledWith(value === 'window' ? 'screen_share_window' : value === 'browser' ? 'screen_share_browser' : 'screen_share_unknown');
  expect(screen.queryByText('untrusted-window-title')).not.toBeInTheDocument();
});
it('stops tracks on lost consent or leave and ignores a late permission response', async () => {
  const f = source('monitor'); let resolve!: (stream: MediaStream) => void;
  capture.mockReturnValue(new Promise<MediaStream>(r => { resolve = r; }));
  const { rerender } = render(<MeetingDisplay active onSignal={report} />);
  fireEvent.click(screen.getByRole('button', { name: 'Chọn nguồn chia sẻ màn hình' }));
  rerender(<MeetingDisplay active={false} onSignal={report} />);
  await act(async () => resolve(f.stream)); expect(f.track.stop).toHaveBeenCalledOnce(); expect(report).not.toHaveBeenCalled();
});
it('releases an active capture on unmount and warns when the browser ends capture', async () => {
  const f = source('browser'); capture.mockResolvedValue(f.stream);
  const { unmount } = render(<MeetingDisplay active onSignal={report} />);
  fireEvent.click(screen.getByRole('button', { name: 'Chọn nguồn chia sẻ màn hình' })); await screen.findByText('Đang mở: Một tab trình duyệt');
  act(() => f.track.dispatchEvent(new Event('ended')));
  expect(f.track.stop).toHaveBeenCalledOnce(); expect(report).toHaveBeenLastCalledWith('screen_share_stopped');
  expect(screen.getByText(/Trình duyệt đã dừng chia sẻ/)).toBeInTheDocument();
  unmount(); expect(f.track.stop).toHaveBeenCalledOnce();
});
it('handles denied permission without rejection or telemetry and allows another explicit attempt', async () => {
  capture.mockRejectedValue(new DOMException('Permission denied', 'NotAllowedError'));
  render(<MeetingDisplay active onSignal={report} />); fireEvent.click(screen.getByRole('button', { name: 'Chọn nguồn chia sẻ màn hình' }));
  await screen.findByText(/thao tác này không làm bạn trượt phỏng vấn/); expect(report).not.toHaveBeenCalled();
  const f = source('monitor'); capture.mockResolvedValue(f.stream);
  fireEvent.click(screen.getByRole('button', { name: 'Chọn nguồn chia sẻ màn hình' })); await screen.findByText('Đang mở: Toàn màn hình');
});
it('cancels a pending selection and releases its eventual stream without reporting it', async () => {
  const f = source('monitor'); let resolve!: (stream: MediaStream) => void;
  capture.mockReturnValue(new Promise<MediaStream>(r => { resolve = r; }));
  render(<MeetingDisplay active onSignal={report} />); fireEvent.click(screen.getByRole('button', { name: 'Chọn nguồn chia sẻ màn hình' }));
  fireEvent.click(screen.getByRole('button', { name: 'Hủy yêu cầu chia sẻ màn hình' }));
  await act(async () => resolve(f.stream)); expect(f.track.stop).toHaveBeenCalledOnce(); expect(report).not.toHaveBeenCalled();
});
