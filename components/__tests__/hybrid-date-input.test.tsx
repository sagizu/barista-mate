import { render, screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { HybridDateInput } from '../hybrid-date-input';

describe('HybridDateInput', () => {
  it('formats a valid ISO date to dd/MM/yyyy', () => {
    render(<HybridDateInput value="2026-01-15" onChange={vi.fn()} />);
    expect(screen.getByDisplayValue('15/01/2026')).toBeInTheDocument();
  });

  it('does not crash when given a malformed date string', () => {
    render(<HybridDateInput value="not-a-valid-date" onChange={vi.fn()} placeholder="בחר תאריך" />);
    expect(screen.getByPlaceholderText('בחר תאריך')).toHaveValue('');
  });
});
