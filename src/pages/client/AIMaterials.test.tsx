// Component tests for the AI Materials page against the documented contract. HTTP is mocked (axios-mock-adapter):
// nothing here proves behaviour of the live backend.
import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import axios from 'axios';
import MockAdapter from 'axios-mock-adapter';
import AIMaterials from './AIMaterials';

const http = new MockAdapter(axios);
const ORDERS = [{ order_id: 9, garment_type: 'Polo Shirt', quantity_ordered: 120, status: 'pending' }];
const SHOW = '/api/customer/orders/9/ai-recommendation';

const stored = (status: string, source = 'ai') => ({ recommendation: { rec_id: 1, status, customer_accepted: status === 'accepted', source, notes: '', materials_json: {
  'Cotton-Poly Blend Fabric (Navy)': { category: 'Fabric', unit: 'yard', id: 2, name: 'Cotton-Poly Blend Fabric (Navy)', note: 'Durable and keeps its colour after many washes.', image_url: null, description: 'Breathable blend.', material_code: 'MAT-FAB-002', colour_match: 'near', spec_fit: null },
  'Navy Thread': { category: 'Thread', unit: 'cone', id: 4, name: 'Navy Thread', note: 'Matches the fabric.', image_url: null, description: null, material_code: 'MAT-THR-004', colour_match: 'exact', spec_fit: null },
} } });
const generated = (source = 'ai') => ({ recommendation: 'Suits a school polo.', source, materials: [
  { rec_id: 7, order_id: 9, material_id: 2, material_name: 'Cotton-Poly Blend Fabric (Navy)', category: 'Fabric', unit: 'yard', ai_note: 'Durable fabric.', status: 'pending', customer_accepted: false, colour_match: 'exact', spec_fit: null, image_url: null, description: null, material_code: 'MAT-FAB-002' },
] });

// First read returns `first`, every later read returns `later` (a once-handler followed by a persistent one is unreliable in the mock).
const seq = (first: unknown, later: unknown) => { let n = 0; http.onGet(SHOW).reply(() => [200, n++ === 0 ? first : later]); };
const mount = () => render(<MemoryRouter><AIMaterials/></MemoryRouter>);
const posts = (re: RegExp) => http.history.post.filter((r) => re.test(r.url ?? ''));

beforeEach(() => { http.onGet('/api/customer/orders').reply(200, ORDERS); });
afterEach(() => http.reset());

describe('stored list', () => {
  beforeEach(() => http.onGet(SHOW).reply(200, stored('ready')));

  it('explains each suggestion, labels the source and states that a person reviews it', async () => {
    mount();
    expect(await screen.findByText('Durable and keeps its colour after many washes.')).toBeInTheDocument();
    expect(screen.getByText('Matches the fabric.')).toBeInTheDocument();
    expect(screen.getAllByText('Why it may suit your Polo Shirt')).toHaveLength(2);
    expect(screen.getByText(/not a stock check and not a purchase/)).toBeInTheDocument();
    expect(screen.getByText('AI suggestion')).toBeInTheDocument();
    expect(screen.getByText('Near colour match')).toBeInTheDocument();
    expect(screen.getByText('Matches your colour')).toBeInTheDocument();
    expect(screen.getByText(/A person reviews this/)).toBeInTheDocument();
    expect(screen.getByText('What these suggestions do not cover')).toBeInTheDocument();
    expect(screen.getByText('Waiting for your answer')).toBeInTheDocument();
  });

  it('never shows quantity, price, stock or internal codes', async () => {
    mount();
    await screen.findByText('Navy Thread');
    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/MAT-[A-Z]{3}-\d{3}/);
    expect(text).not.toMatch(/₱|\bPHP\b|in stock|yardage needed/i);
  });

  it('labels a cached list and a standard fallback list differently', async () => {
    http.onGet(SHOW).reply(200, stored('ready', 'catalog_default'));
    mount();
    expect(await screen.findByText('Standard VFRB materials')).toBeInTheDocument();
  });

  it('accept: a double click sends one request and the decision shown comes from the server', async () => {
    let accepted = false;
    http.onGet(SHOW).reply(() => [200, stored(accepted ? 'accepted' : 'ready')]);
    http.onPost('/api/customer/orders/9/accept-materials').reply(() => { accepted = true; return [200, { message: 'm', materials_accepted: true, already_accepted: false }]; });
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Accept these materials' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByRole('textbox'), 'Navy please');
    const send = within(dialog).getByRole('button', { name: /Accept and tell VFRB/ });
    await Promise.all([user.click(send), user.click(send)]);
    await waitFor(() => expect(screen.getByText('Accepted by you')).toBeInTheDocument());
    expect(posts(/accept-materials/)).toHaveLength(1);
    expect(JSON.parse(posts(/accept-materials/)[0].data)).toEqual({ notes: 'Navy please' });
    expect(screen.queryByRole('button', { name: 'Accept these materials' })).not.toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('decline records the answer and offers the next steps', async () => {
    let rejected = false;
    http.onGet(SHOW).reply(() => [200, stored(rejected ? 'rejected' : 'ready')]);
    http.onPost('/api/customer/orders/9/reject-materials').reply(() => { rejected = true; return [200, { message: 'm', materials_accepted: false }]; });
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Decline these materials' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Decline and tell VFRB/ }));
    await waitFor(() => expect(screen.getByText('Declined by you')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Ask the AI again' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Modify: choose my own materials' })).toBeInTheDocument();
  });

  it('409: the opposite answer already exists, so the current answer is shown and nothing is claimed', async () => {
    http.onPost('/api/customer/orders/9/accept-materials').reply(409, { message: 'x', materials_accepted: false, already_rejected: true });
    seq(stored('ready'), stored('rejected'));
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Accept these materials' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Accept and tell VFRB/ }));
    expect(await within(dialog).findByText('Already answered')).toBeInTheDocument();
    expect(within(dialog).queryByRole('button', { name: /Accept and tell VFRB/ })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.getByText('Declined by you')).toBeInTheDocument());
    expect(screen.getByText(/already declined/i)).toBeInTheDocument();
    expect(screen.queryByText('Accepted by you')).not.toBeInTheDocument();
  });

  it('a repeated answer (200, already_accepted) is reported as a no-op', async () => {
    seq(stored('ready'), stored('accepted'));
    http.onPost('/api/customer/orders/9/accept-materials').reply(200, { message: 'm', materials_accepted: true, already_accepted: true });
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Accept these materials' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Accept and tell VFRB/ }));
    expect(await screen.findByText(/already accepted these materials. Nothing changed/)).toBeInTheDocument();
  });

  it('a repeated decline (200, already_rejected) is a no-op, not a new decision', async () => {
    seq(stored('ready'), stored('rejected'));
    http.onPost('/api/customer/orders/9/reject-materials').reply(200, { message: 'm', materials_accepted: false, already_rejected: true });
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Decline these materials' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Decline and tell VFRB/ }));
    expect(await screen.findByText(/already declined these materials. Nothing changed/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Declined by you')).toBeInTheDocument());
  });

  it('409 the other way: declining after an accepted answer shows Accepted, never Declined', async () => {
    seq(stored('ready'), stored('accepted'));
    http.onPost('/api/customer/orders/9/reject-materials').reply(409, { message: 'x', materials_accepted: true, already_accepted: true });
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Decline these materials' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Decline and tell VFRB/ }));
    expect(await within(dialog).findByText('You already accepted these materials, so they cannot be declined.')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.getByText('Accepted by you')).toBeInTheDocument());
    expect(screen.queryByText('Declined by you')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Decline these materials' })).not.toBeInTheDocument();
  });

  it('409 with a body that names no decision never changes the shown answer', async () => {
    http.onPost('/api/customer/orders/9/accept-materials').reply(409, { message: 'A recommendation is already being generated.' });
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Accept these materials' }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Accept and tell VFRB/ }));
    expect(await screen.findByText(/already being prepared/)).toBeInTheDocument();
    expect(screen.queryByText('Accepted by you')).not.toBeInTheDocument();
    expect(screen.getByText('Waiting for your answer')).toBeInTheDocument();
  });

  it('422: shows the problem inside the dialog and keeps the list and the answer buttons', async () => {
    http.onPost('/api/customer/orders/9/accept-materials').reply(422, { message: 'There is no recommendation to answer yet.' });
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Accept these materials' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Accept and tell VFRB/ }));
    expect(await within(dialog).findByText('There is no recommendation to answer yet.')).toBeInTheDocument();
    expect(screen.getAllByText('Navy Thread').length).toBeGreaterThan(0);
    expect(screen.queryByText('Accepted by you')).not.toBeInTheDocument();
  });

  it('a network failure on accept keeps the dialog open so the customer can retry', async () => {
    http.onPost('/api/customer/orders/9/accept-materials').networkError();
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Accept these materials' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: /Accept and tell VFRB/ }));
    expect(await within(dialog).findByText(/could not reach VFRB/i)).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: /Accept and tell VFRB/ })).toBeEnabled();
    expect(screen.getByText('Waiting for your answer')).toBeInTheDocument();
  });

  it('a failed regenerate keeps the current list and says so', async () => {
    http.onPost('/api/customer/ai/recommend-materials').reply(500, { message: 'Could not generate recommendations. Try again.' });
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Ask the AI again' }));
    expect(await screen.findByText(/Something went wrong on our side/)).toBeInTheDocument();
    expect(screen.getByText('Navy Thread')).toBeInTheDocument();
    expect(screen.getByText('Waiting for your answer')).toBeInTheDocument();
  });

  it('409 locked on regenerate refreshes the stored state instead of replacing it', async () => {
    http.onPost('/api/customer/ai/recommend-materials').reply(409, { message: 'Materials for this order are locked.' });
    seq(stored('ready'), stored('accepted'));
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Ask the AI again' }));
    expect(await screen.findByText(/locked because VFRB has already started work/)).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('Accepted by you')).toBeInTheDocument());
  });
});

describe('array-format materials_json (PHP list serialization)', () => {
  it('shows real names and reasons, never 0/1 positions', async () => {
    http.onGet(SHOW).reply(200, { recommendation: { rec_id: 1, status: 'ready', source: 'ai', notes: '', materials_json: [
      { category: 'Fabric', unit: 'yard', id: 2, name: 'Cotton-Poly Blend Fabric (Navy)', note: 'Durable.' },
      { category: 'Thread', unit: 'cone', id: 4, name: 'Navy Thread', note: 'Matches.' },
    ] } });
    mount();
    expect(await screen.findByText('Cotton-Poly Blend Fabric (Navy)')).toBeInTheDocument();
    expect(screen.getByText('Navy Thread')).toBeInTheDocument();
    expect(screen.getByText('Durable.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /^[01]$/ })).not.toBeInTheDocument();
  });
});

describe('no list yet', () => {
  beforeEach(() => http.onGet(SHOW).reply(200, { recommendation: null }));

  it('shows an honest empty state, and one request for a double click', async () => {
    http.onPost('/api/customer/ai/recommend-materials').reply(200, generated('catalog_default'));
    const user = userEvent.setup();
    mount();
    const go = await screen.findByRole('button', { name: 'Get AI material suggestions' });
    expect(screen.getByText('No suggestions yet')).toBeInTheDocument();
    await Promise.all([user.click(go), user.click(go)]);
    expect(await screen.findByText('Standard VFRB materials')).toBeInTheDocument();
    expect(screen.getByText('Suits a school polo.')).toBeInTheDocument();
    expect(screen.getByText('Durable fabric.')).toBeInTheDocument();
    expect(posts(/recommend-materials/)).toHaveLength(1);
  });

  it('422 from the recommend call is shown as given by the server', async () => {
    http.onPost('/api/customer/ai/recommend-materials').reply(422, { message: 'This order cannot be recommended for.' });
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Get AI material suggestions' }));
    expect(await screen.findByText('This order cannot be recommended for.')).toBeInTheDocument();
    expect(screen.getByText('No suggestions yet')).toBeInTheDocument();
  });

  it('429 asks the customer to wait', async () => {
    http.onPost('/api/customer/ai/recommend-materials').reply(429);
    const user = userEvent.setup();
    mount();
    await user.click(await screen.findByRole('button', { name: 'Get AI material suggestions' }));
    expect(await screen.findByText(/Too many requests/)).toBeInTheDocument();
  });
});

describe('load failures', () => {
  it('shows a retry when the stored list cannot be read, and recovers', async () => {
    let n = 0; http.onGet(SHOW).reply(() => (n++ === 0 ? [500] : [200, stored('ready')]));
    const user = userEvent.setup();
    mount();
    expect(await screen.findByText("Couldn't load suggestions for this order")).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Navy Thread')).toBeInTheDocument();
  });

  it('a malformed body is an error, not an empty list', async () => {
    http.onGet(SHOW).reply(200, { recommendation: { status: 'weird', materials_json: {} } });
    mount();
    expect(await screen.findByText("Couldn't load suggestions for this order")).toBeInTheDocument();
  });

  it('a 403 (not a customer) is explained', async () => {
    http.onGet(SHOW).reply(403);
    mount();
    expect(await screen.findByText(/customer accounts only/)).toBeInTheDocument();
  });

  it('no orders shows the order empty state', async () => {
    http.onGet('/api/customer/orders').reply(200, []);
    mount();
    expect(await screen.findByText('No orders yet')).toBeInTheDocument();
  });
});
