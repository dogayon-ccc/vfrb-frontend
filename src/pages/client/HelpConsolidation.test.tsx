// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import Guides from './Guides';
import AccountSettings from './AccountSettings';
import PageHelp, { PageHelpContext } from '../../components/ui/PageHelp';
import { pageHelpFor, PAGE_HELP_IDS } from './guides/pageHelp';
import { GUIDES } from './guides/content';
import { MIN_ORDER_QTY } from '../../utils/orderQuantity';

vi.mock('axios', () => ({ default: { get: vi.fn(() => Promise.resolve({ data: {} })), post: vi.fn(), patch: vi.fn(), put: vi.fn(), delete: vi.fn(), interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } }, defaults: { headers: { common: {} } } } }));

// jsdom has no scrollIntoView; real browsers do.
Element.prototype.scrollIntoView = vi.fn();

const at = (ui: any, path: string) => render(<MemoryRouter initialEntries={[path]}>{ui}</MemoryRouter>);

describe('Help & Support is the single help destination', () => {
  const hub = <Routes><Route path="/guides" element={<Guides />} /></Routes>;
  it('keeps the FAQ, policies, public guides, contact details and feedback form', () => {
    at(hub, '/guides');
    for (const name of [/^FAQ/, /Terms of Service/, /Privacy Policy/, /How ordering works/, /Design Studio how-to guides/])
      expect(screen.getByRole('link', { name })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /vfrb\.enterprise@gmail\.com/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /report a problem or suggest an idea/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^send feedback$/i })).toBeInTheDocument();
  });
  it('old Settings help and feedback links land on the hub', () => {
    const app = <Routes><Route path="/settings" element={<AccountSettings />} /><Route path="/guides" element={<Guides />} /></Routes>;
    at(app, '/settings?tab=help');
    expect(screen.getByRole('heading', { name: /help & support/i, level: 1 })).toBeInTheDocument();
  });
  it('old feedback link lands on the same hub', () => {
    const app = <Routes><Route path="/settings" element={<AccountSettings />} /><Route path="/guides" element={<Guides />} /></Routes>;
    at(app, '/settings?tab=feedback');
    expect(screen.getByRole('heading', { name: /report a problem or suggest an idea/i })).toBeInTheDocument();
  });
});

describe('PageHelp (the "?" beside a page title)', () => {
  const withEntry = (path: string) => (
    <MemoryRouter><PageHelpContext.Provider value={pageHelpFor(path)}><h1>Title</h1><PageHelp /></PageHelpContext.Provider></MemoryRouter>
  );
  it('renders nothing, and needs no router, when a page has no help entry', () => {
    const { container } = render(<PageHelpContext.Provider value={null}><PageHelp /></PageHelpContext.Provider>);
    expect(container.innerHTML).toBe('');
  });
  it('opens with what the page is for, then closes on Escape and returns focus', () => {
    render(withEntry('/my-designs'));
    const btn = screen.getByRole('button', { name: /about this page: my designs/i });
    expect(btn.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(btn);
    expect(screen.getByRole('region', { name: /about my designs/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /help & support/i })).toHaveAttribute('href', '/guides');
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('region')).toBeNull();
    expect(document.activeElement).toBe(btn);
  });
  it('covers the five customer pages that carry a "?"', () => {
    for (const id of ['dashboard', 'my-designs', 'orders', 'messages', 'settings']) expect(PAGE_HELP_IDS).toContain(id);
    expect(pageHelpFor('/dashboard')?.steps.length).toBeGreaterThan(0);
  });
});

describe('Help copy follows the single order-minimum constant', () => {
  it('quotes MIN_ORDER_QTY in the guides and the order help, never a hard-coded number', () => {
    const sets = JSON.stringify(GUIDES.find(g => g.slug === 'sizes-and-sets'));
    expect(sets).toContain(`${MIN_ORDER_QTY} sets are ${MIN_ORDER_QTY * 2} physical pieces`);
    expect(sets).toContain(`at least ${MIN_ORDER_QTY}`);
    expect(JSON.stringify(pageHelpFor('/order/create'))).toContain(`at least ${MIN_ORDER_QTY}`);
  });
});

describe('PageHelp placement', () => {
  it('portals the panel out of its page header so overflow:hidden parents cannot clip it', () => {
    render(
      <MemoryRouter><div id="clip" style={{ overflow: 'hidden' }}>
        <PageHelpContext.Provider value={pageHelpFor('/dashboard')}><PageHelp /></PageHelpContext.Provider>
      </div></MemoryRouter>);
    fireEvent.click(screen.getByRole('button', { name: /about this page/i }));
    const panel = screen.getByRole('region', { name: /about /i });
    expect(document.getElementById('clip')!.contains(panel)).toBe(false);
  });
});

