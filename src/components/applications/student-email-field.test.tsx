import { expect, it } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { StudentEmailField, studentEmail } from './student-email-field';

it('preserves leading zeroes and appends the fixed institutional suffix', () => {
  expect(studentEmail('00124001276')).toBe('00124001276@lachong.edu.vn');
});
it.each(['', '124@gmail.com', '124@lachong.edu.vn', '１２４', '124 001', '124+1', '124\n', '1'.repeat(65)])('rejects malformed student code %s', value => {
  expect(studentEmail(value)).toBeNull();
});
it('exposes a text field, immutable suffix and Outlook instructions', () => {
  render(<StudentEmailField id="student-code" value="124001276" onChange={() => {}} />);
  const input = screen.getByRole('textbox', { name: 'Mã sinh viên' });
  expect(input).toHaveAttribute('type', 'text');
  expect(screen.getByText('@lachong.edu.vn')).toBeVisible();
  expect(screen.getByText(/124001276@lachong.edu.vn/)).toBeVisible();
  expect(screen.getByRole('link', { name: 'Mở Outlook' })).toHaveAttribute('href', 'https://outlook.office.com/mail/');
  fireEvent.change(input, { target: { value: 'abc' } });
});
