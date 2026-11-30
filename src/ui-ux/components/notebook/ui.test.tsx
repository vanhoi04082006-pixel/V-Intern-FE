import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { SketchCard } from './ui';

it('preserves the accessible name and busy state of a status card', () => {
  render(<SketchCard as="section" aria-label="Số liệu câu hỏi" aria-busy="true">Đang kiểm tra số liệu</SketchCard>);
  expect(screen.getByRole('region', { name: 'Số liệu câu hỏi' })).toHaveAttribute('aria-busy', 'true');
});
