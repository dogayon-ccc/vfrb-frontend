import { MIN_ORDER_QTY } from '../../../utils/orderQuantity';
// One short explainer per customer page, shown by the "?" beside the page title.
// Every line restates what the screen and the guides in content.ts already say; change them together.
export interface PageHelpEntry { id: string; title: string; what: string; steps: string[]; tip?: string; guide?: string }

const ENTRIES: { id: string; test: (p: string) => boolean; help: Omit<PageHelpEntry, 'id'> }[] = [
  { id: 'dashboard', test: p => p === '/dashboard', help: {
    title: 'Your dashboard', what: 'Your starting point: your latest order, your recent designs and what to do next.',
    steps: ['Choose Create an order to start a new one.', 'Open an order to see its stage and any proposal from VFRB.', 'Pick up a recent design from the list below.'],
    tip: 'The bell at the top tells you when VFRB replies or sends a proposal.', guide: 'choose-how-to-start' } },
  { id: 'my-designs', test: p => p.startsWith('/my-designs'), help: {
    title: 'My Designs', what: 'Designs you save in the Studio appear here. A draft shows a Draft label.',
    steps: ['Continue editing a draft, or choose Order this to start an order.', 'Duplicate to edit to try a change without touching the original.', 'A design already in an order shows In an order. Use Reorder to order it again.'],
    guide: 'saved-designs' } },
  { id: 'orders', test: p => p === '/orders', help: {
    title: 'My Orders', what: 'Every order you have placed, with where it is now.',
    steps: ['Open an order to see its five stages: Designed, Submitted, Confirmed, In production and Completed.', 'When VFRB sends a proposal, open the order to accept or decline it.'],
    tip: 'Orders take at least a week. The bell tells you when something changes.', guide: 'after-you-submit' } },
  { id: 'order-detail', test: p => /^\/orders\/[^/]+/.test(p), help: {
    title: 'Your order', what: 'Progress, the proposal from VFRB, and your invoice for this order.',
    steps: ['Follow the five stages across the top.', 'Read any proposal and note from VFRB, then accept or decline.', 'Billing & invoice shows No invoice yet until VFRB issues one. Then you can download it.', 'Use Messages to write to VFRB about this order.'],
    guide: 'after-you-submit' } },
  { id: 'messages', test: p => p.startsWith('/messages'), help: {
    title: 'Messages', what: 'Write to the VFRB team about an order. Replies appear in the same thread.',
    steps: ['Choose the order you are asking about.', 'Write your message and send it.', 'A count on Messages shows replies you have not read yet.'], guide: 'messages-and-contact' } },
  { id: 'settings', test: p => p.startsWith('/settings'), help: {
    title: 'Account settings', what: 'Your profile, delivery, invoice and security details.',
    steps: ['Choose a section from the list.', 'Shipping addresses: your default is filled in when you place an order.', 'Invoice details sets your billing name; Notifications turns order emails on or off.', 'Password and security: change or recover your password. For guides, contact details and feedback, use Help & Support in the menu.'],
    guide: 'invoices-and-payments' } },
  { id: 'new-order', test: p => p === '/new-order', help: {
    title: 'Create an order', what: 'Choose how to start. Both ways finish with the same steps: sizes, delivery and submit.',
    steps: ['Design it in the Studio: choose garments, colours, logos and text yourself.', 'Or upload a picture or drawing of the complete uniform, top and bottom, for VFRB to check.'],
    tip: 'Not sure? The guide takes two minutes.', guide: 'choose-how-to-start' } },
  { id: 'order-create', test: p => p.startsWith('/order/create'), help: {
    title: 'Order a uniform set', what: 'Four steps: Design, Sizes, Delivery and Review.',
    steps: ['Design: confirm your Studio design, or upload a reference for VFRB to check.', `Sizes: fill the size grid. Each piece needs at least ${MIN_ORDER_QTY}.`, 'Delivery: choose VFRB delivers or Pick up at VFRB, and add notes.', 'Review, then submit.'],
    guide: 'sizes-and-sets' } },
];

export const pageHelpFor = (pathname: string): PageHelpEntry | null => {
  const hit = ENTRIES.find(e => e.test(pathname));
  return hit ? { id: hit.id, ...hit.help } : null;
};
export const PAGE_HELP_IDS = ENTRIES.map(e => e.id);
