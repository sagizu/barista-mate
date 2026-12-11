import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { GuestUpgradeBanner } from '@/components/guest-upgrade-banner';

const mockUseAuth = vi.fn();
const mockUpgradeGuestToGoogle = vi.fn();

vi.mock('@/lib/auth-context', () => ({
  useAuth: () => mockUseAuth(),
}));

vi.mock('@/lib/auth', () => ({
  upgradeGuestToGoogle: () => mockUpgradeGuestToGoogle(),
}));

vi.mock('@/lib/analytics', () => ({
  trackEvent: vi.fn(),
}));

describe('GuestUpgradeBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    window.sessionStorage.clear();
  });

  it('does not render for registered users', () => {
    mockUseAuth.mockReturnValue({
      user: { uid: 'reg-1', isAnonymous: false },
    });

    const { container } = render(<GuestUpgradeBanner beanCount={3} />);
    expect(container.firstChild).toBeNull();
  });

  it('renders generic guest prompt when beanCount is 0 and triggers Google upgrade', async () => {
    mockUseAuth.mockReturnValue({
      user: { uid: 'anon-1', isAnonymous: true },
    });
    mockUpgradeGuestToGoogle.mockResolvedValue({ ok: true });

    render(<GuestUpgradeBanner beanCount={0} />);

    expect(screen.getByText(/אתה גולש במצב אורח/)).toBeInTheDocument();
    const upgradeButton = screen.getByRole('button', { name: 'שדרג עם Google' });
    fireEvent.click(upgradeButton);

    await waitFor(() => {
      expect(mockUpgradeGuestToGoogle).toHaveBeenCalledTimes(1);
    });
  });

  it('shows bean-count copy when guest has saved beans and can be dismissed', () => {
    mockUseAuth.mockReturnValue({
      user: { uid: 'anon-2', isAnonymous: true },
    });

    render(<GuestUpgradeBanner beanCount={2} />);

    expect(screen.getByText(/שמרת כבר 2 פולים במצב אורח/)).toBeInTheDocument();

    const closeButton = screen.getByRole('button', { name: 'סגור הודעת אורח' });
    fireEvent.click(closeButton);

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
  });
});
