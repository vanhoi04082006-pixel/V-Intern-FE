import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MeetingCamera } from './meeting-camera';
const stop = vi.fn(), getUserMedia = vi.fn(), error = vi.fn();
const stream = { getTracks: () => [{ stop, addEventListener: vi.fn(), removeEventListener: vi.fn() }] } as unknown as MediaStream;
beforeEach(() => { vi.clearAllMocks(); getUserMedia.mockResolvedValue(stream); vi.stubGlobal('isSecureContext', true); vi.stubGlobal('navigator', { mediaDevices: { getUserMedia } });
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue(); vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });
it('asks for camera only on an explicit click and releases it when leaving the meeting', async () => {
  const { rerender } = render(<MeetingCamera active onError={error} />); expect(getUserMedia).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Bật camera xem trước' }));
  await screen.findByRole('button', { name: 'Tắt camera' }); expect(getUserMedia).toHaveBeenCalledWith({ audio: false, video: { width: { ideal: 640 }, height: { ideal: 360 } } });
  expect(screen.getByText('Chỉ xem trên máy bạn')).toBeInTheDocument();
  rerender(<MeetingCamera active={false} onError={error} />); await waitFor(() => expect(stop).toHaveBeenCalledOnce());
});
it('stops a late camera permission response after the component is closed', async () => {
  let resolve!: (s: MediaStream) => void; getUserMedia.mockReturnValue(new Promise<MediaStream>(r => { resolve = r; }));
  const { unmount } = render(<MeetingCamera active onError={error} />); fireEvent.click(screen.getByRole('button', { name: 'Bật camera xem trước' }));
  unmount(); await act(async () => resolve(stream)); expect(stop).toHaveBeenCalledOnce();
});
