// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import ProfileMenu from './ProfileMenu';

const setup = (onSignOut = vi.fn()) => {
  render(<MemoryRouter><button>outside</button><ProfileMenu name="Ana Cruz" email="ana@example.test" initials="AC" onSignOut={onSignOut} /></MemoryRouter>);
  return { trigger: screen.getByRole('button', { name: /account menu for ana cruz/i }), onSignOut };
};

describe('ProfileMenu', () => {
  it('starts closed and opens with focus on the first item', () => {
    const { trigger } = setup();
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByText('Account settings')).toBeNull();
    fireEvent.click(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('true');
    expect(document.activeElement).toBe(screen.getByRole('link', { name: /account settings/i }));
  });
  it('Escape closes it and returns focus to the trigger', () => {
    const { trigger } = setup();
    fireEvent.click(trigger);
    fireEvent.keyDown(document.activeElement, { key: 'Escape' });
    expect(screen.queryByText('Account settings')).toBeNull();
    expect(document.activeElement).toBe(trigger);
  });
  it('closes on an outside press', () => {
    const { trigger } = setup();
    fireEvent.click(trigger);
    fireEvent.pointerDown(screen.getByText('outside'));
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
  });
  it('arrow keys move through items and wrap', () => {
    const { trigger } = setup();
    fireEvent.click(trigger);
    fireEvent.keyDown(document.activeElement, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: /sign out/i }));
    fireEvent.keyDown(document.activeElement, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(screen.getByRole('link', { name: /account settings/i }));
  });
  it('Sign out calls the handler', () => {
    const { trigger, onSignOut } = setup();
    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: /sign out/i }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });
});
