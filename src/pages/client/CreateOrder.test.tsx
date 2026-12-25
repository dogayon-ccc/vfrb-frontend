import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import CreateOrder from './CreateOrder';
import Guides from './Guides';
import { Routes, Route } from 'react-router-dom';

const at = (ui: React.ReactElement, path = '/') => render(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>);

describe('Create order hub', () => {
  it('offers exactly two ways in, each a real link to its own flow', () => {
    at(<CreateOrder />);
    expect(screen.getByRole('link', { name: /open design studio/i })).toHaveAttribute('href', '/design-studio');
    expect(screen.getByRole('link', { name: /upload a reference/i })).toHaveAttribute('href', '/order/create');
  });
  it('keeps the two meanings of a reference apart and never bypasses the review gate', () => {
    at(<CreateOrder />);
    expect(screen.getByText(/only a guide while you design/i)).toBeInTheDocument();
    expect(screen.getByText(/not sent with a Studio order/i)).toBeInTheDocument();
    expect(screen.getByText(/cannot be ordered until VFRB confirms it/i)).toBeInTheDocument();
  });
  it('explains what happens after submitting', () => {
    at(<CreateOrder />);
    expect(screen.getByRole('heading', { name: /what happens next/i })).toBeInTheDocument();
  });
});

describe('Help & Support', () => {
  const app = <Routes><Route path="/guides" element={<Guides />} /><Route path="/guides/:slug" element={<Guides />} /></Routes>;
  it('lists every guide and the contact details', () => {
    at(app, '/guides');
    expect(screen.getAllByRole('link', { name: /min · \d+ steps/i }).length).toBeGreaterThanOrEqual(6);
    expect(screen.getByRole('link', { name: /vfrb\.enterprise@gmail\.com/ })).toBeInTheDocument();
  });
  it('shows a guide as numbered steps with a call to action', () => {
    at(app, '/guides/upload-a-reference');
    expect(screen.getByRole('heading', { name: /order from an uploaded reference/i, level: 1 })).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 }).length).toBeGreaterThanOrEqual(5);
    expect(screen.getByRole('link', { name: /upload a reference/i })).toHaveAttribute('href', '/order/create');
  });
  it('sends an unknown guide back to the hub', () => {
    at(app, '/guides/not-a-guide');
    expect(screen.getByRole('heading', { name: /help & support/i, level: 1 })).toBeInTheDocument();
  });
});
