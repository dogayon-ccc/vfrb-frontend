// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import { NotificationsSection } from '../../pages/client/settings/NotificationsSection';
import SavedAddressPicker, { addrText } from './SavedAddressPicker';
import CustomerInvoicePanel from './CustomerInvoicePanel';

vi.mock('axios', () => ({ default: { get: vi.fn(), put: vi.fn(), post: vi.fn(), interceptors: { request: { use: vi.fn() }, response: { use: vi.fn() } }, defaults: { headers: { common: {} } } } }));
const get = axios.get as unknown as ReturnType<typeof vi.fn>;
const put = axios.put as unknown as ReturnType<typeof vi.fn>;
const inRouter = (ui: any) => render(<MemoryRouter>{ui}</MemoryRouter>);
beforeEach(() => { get.mockReset(); put.mockReset(); });
afterEach(cleanup);

describe('Notifications settings (email_enabled)', () => {
  const sw = () => screen.getByRole('switch') as HTMLInputElement;
  it('shows the saved value and sends it to the server when changed', async () => {
    get.mockResolvedValue({ data: { email_enabled: true } });
    put.mockResolvedValue({ data: { email_enabled: false } });
    inRouter(<NotificationsSection />);
    await waitFor(() => expect(sw().checked).toBe(true));
    fireEvent.click(sw());
    expect(put).toHaveBeenCalledWith('/api/customer/notification-preferences', { email_enabled: false });
    await waitFor(() => expect(sw().checked).toBe(false));
  });
  it('reads again when the first response omits the value, instead of showing "off"', async () => {
    get.mockResolvedValueOnce({ status: 201, data: { user_id: 1 } }).mockResolvedValue({ data: { email_enabled: true } });
    inRouter(<NotificationsSection />);
    await waitFor(() => expect(sw().checked).toBe(true));
    expect(get).toHaveBeenCalledTimes(2);
  });
  it('keeps the old value and says so when saving fails', async () => {
    get.mockResolvedValue({ data: { email_enabled: true } });
    put.mockRejectedValue({ response: { data: {} } });
    inRouter(<NotificationsSection />);
    await waitFor(() => expect(sw().checked).toBe(true));
    fireEvent.click(sw());
    expect(await screen.findByText(/your setting was not changed/i)).toBeInTheDocument();
    expect(sw().checked).toBe(true);
  });
  it('offers retry, and no switch, when the setting cannot be loaded', async () => {
    get.mockRejectedValue(new Error('down'));
    inRouter(<NotificationsSection />);
    expect(await screen.findByRole('button', { name: /retry/i })).toBeInTheDocument();
    expect(screen.queryByRole('switch')).toBeNull();
  });
});

const HOME = { shipping_id: 1, label: 'School', recipient_name: 'Ana', contact_number: '09171234567', address_line: '1 Rizal St', city: 'Calamba', province: 'Laguna', postal_code: '4027', is_default: true };
const OTHER = { shipping_id: 2, label: 'Office', address_line: '2 Mabini St', city: 'Biñan', province: 'Laguna', is_default: false };

describe('Saved addresses in the order form', () => {
  it('fills the default address once when the field is empty, and lets the customer choose another', async () => {
    get.mockResolvedValue({ data: [HOME, OTHER] });
    const onPick = vi.fn();
    inRouter(<SavedAddressPicker value="" onPick={onPick} />);
    await waitFor(() => expect(onPick).toHaveBeenCalledWith('1 Rizal St, Calamba, Laguna 4027'));
    fireEvent.click(screen.getByRole('button', { name: /office/i }));
    expect(onPick).toHaveBeenLastCalledWith(addrText(OTHER));
  });
  it('never overwrites an address the customer already typed', async () => {
    get.mockResolvedValue({ data: [HOME] });
    const onPick = vi.fn();
    inRouter(<SavedAddressPicker value="Somewhere else" onPick={onPick} />);
    await screen.findByRole('button', { name: /school/i });
    expect(onPick).not.toHaveBeenCalled();
  });
  it('points to Settings when nothing is saved', async () => {
    get.mockResolvedValue({ data: [] });
    inRouter(<SavedAddressPicker value="" onPick={() => {}} />);
    expect((await screen.findByRole('link', { name: /add one in settings/i })).getAttribute('href')).toBe('/settings?tab=shipping');
  });
  it('says when loading fails and can retry', async () => {
    get.mockRejectedValueOnce(new Error('down')).mockResolvedValue({ data: [HOME] });
    inRouter(<SavedAddressPicker value="x" onPick={() => {}} />);
    fireEvent.click(await screen.findByRole('button', { name: /try again/i }));
    expect(await screen.findByRole('button', { name: /school/i })).toBeInTheDocument();
  });
});

const order = (id: number) => ({ id, garment: 'T Shirt + Shorts', isSet: true, quantity: 100, pieces: 200 });
const invoice = { invoice_id: 7, invoice_number: 'INV-0007', status: 'issued', issued_at: '2026-12-01', billed_to_name: 'Test School' };

describe('Customer invoice details', () => {
  it('has an honest empty state before an invoice exists', async () => {
    get.mockResolvedValue({ data: { invoice: null, receipts: [] } });
    const { container } = inRouter(<CustomerInvoicePanel order={order(901)} />);
    expect(await screen.findByText(/no invoice yet/i)).toBeInTheDocument();
    // Order Detail's CSS hides the billing card unless it contains `.ob`, and collapses it on `data-empty`.
    expect(container.querySelector('.ob[data-empty]')).not.toBeNull();
  });
  it('shows the invoice with sets and physical pieces, and no money figures', async () => {
    get.mockResolvedValue({ data: { invoice, receipts: [] } });
    const { container } = inRouter(<CustomerInvoicePanel order={order(902)} />);
    expect(await screen.findByText('INV-0007')).toBeInTheDocument();
    expect(screen.getByText('100 sets')).toBeInTheDocument();
    expect(screen.getByText('200 garment pieces')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/₱|balance|total/i);
  });
  it('downloads the server PDF, and reports a failed download', async () => {
    get.mockImplementation((url: string) => (url.endsWith('/billing') ? Promise.resolve({ data: { invoice, receipts: [] } }) : Promise.reject(new Error('down'))));
    inRouter(<CustomerInvoicePanel order={order(903)} />);
    fireEvent.click(await screen.findByRole('button', { name: /download billing invoice inv-0007/i }));
    expect(get).toHaveBeenCalledWith('/api/customer/invoices/7/document', { params: { format: 'pdf' }, responseType: 'blob' });
    expect(await screen.findByRole('alert')).toHaveTextContent(/couldn’t open inv-0007/i);
  });
});
