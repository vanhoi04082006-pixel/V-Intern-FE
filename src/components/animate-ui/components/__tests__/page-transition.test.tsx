import { act, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { PageTransition, PageTransitionShared } from '../page-transition';

const view = vi.hoisted(() => ({
  reduce: false,
  onAnimationStart: undefined as undefined | ((name: string, type: string) => void),
}));
const originalAnimate = Object.getOwnPropertyDescriptor(document.documentElement, 'animate');

vi.mock('next/navigation', () => ({ usePathname: () => '/intern/work' }));
vi.mock('motion/react-animate-view', () => ({
  AnimateView: ({ children, onAnimationStart }: { children: ReactNode; onAnimationStart?: typeof view.onAnimationStart }) => {
    view.onAnimationStart = onAnimationStart;
    return <div data-testid="native-view-transition">{children}</div>;
  },
}));
vi.mock('@animate-ui/react/utils/motion', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@animate-ui/react/utils/motion')>()),
  useShouldReduceMotion: () => view.reduce,
}));

afterEach(() => {
  view.reduce = false;
  view.onAnimationStart = undefined;
  Reflect.deleteProperty(document, 'activeViewTransition');
  if (originalAnimate) Object.defineProperty(document.documentElement, 'animate', originalAnimate);
  else Reflect.deleteProperty(document.documentElement, 'animate');
  vi.restoreAllMocks();
});

it('renders page content without native transitions when reduced motion is requested', () => {
  view.reduce = true;
  render(<PageTransition><h1>Công việc của tôi</h1></PageTransition>);
  expect(screen.getByRole('heading', { name: 'Công việc của tôi' })).toBeVisible();
  expect(screen.queryByTestId('native-view-transition')).toBeNull();
});

it('keeps page transitions available when motion is allowed', () => {
  render(<PageTransition><h1>Công việc của tôi</h1></PageTransition>);
  expect(screen.getByTestId('native-view-transition')).toBeInTheDocument();
});

it('does not create a shared-element native transition when motion is reduced', () => {
  view.reduce = true;
  render(<PageTransitionShared name="reduced-shared">Dự án</PageTransitionShared>);
  expect(screen.getByText('Dự án')).toBeVisible();
  expect(screen.queryByTestId('native-view-transition')).toBeNull();
});

it('cleans up a shared radius animation when resizing aborts the native transition', async () => {
  let rejectTransition!: (reason: Error) => void;
  const finished = new Promise<void>((_, reject) => { rejectTransition = reject; });
  Object.defineProperty(document, 'activeViewTransition', { configurable: true, value: { finished } });
  const cancel = vi.fn();
  Object.defineProperty(document.documentElement, 'animate', {
    configurable: true,
    value: vi.fn(() => ({ cancel })),
  });
  const { rerender } = render(<PageTransitionShared name="resize-abort" style={{ borderRadius: '4px' }} />);
  rerender(<PageTransitionShared name="resize-abort" style={{ borderRadius: '12px' }} />);
  act(() => view.onAnimationStart?.('resize-abort', 'share'));
  rejectTransition(new DOMException('Transition was aborted because of invalid state. Viewport size changed', 'AbortError'));
  await waitFor(() => expect(cancel).toHaveBeenCalledOnce());
  // An uncaught rejected cleanup promise is reported by Vitest as an error,
  // just as Chromium reports it to the real browser's pageerror collector.
});
