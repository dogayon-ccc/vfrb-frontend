import { MIN_ORDER_QTY } from '../../../utils/orderQuantity';
// Customer tutorials. Each line mirrors what the order screens do today (wizard, My Designs, Order Detail); change both together.
export interface GuideStep { title: string; body: string }
export type GuideIcon = 'start' | 'designs' | 'upload' | 'sets' | 'track' | 'invoice' | 'chat';
export interface Guide {
  slug: string; title: string; summary: string; minutes: number; icon: GuideIcon;
  steps: GuideStep[]; tip?: string; cta?: { label: string; to: string };
}

// Routes a guide may link to; guides.test.ts keeps this list and the content in step.
export const GUIDE_LINKS = ['/new-order', '/design-studio', '/order/create', '/my-designs', '/orders', '/messages', '/settings?tab=billing', '/settings?tab=help'] as const;

export const GUIDES: Guide[] = [
  {
    slug: 'choose-how-to-start', icon: 'start', minutes: 2,
    title: 'Which way should I start?',
    summary: 'Design in the Studio, or upload a reference. Both end in the same steps.',
    steps: [
      { title: 'Design it in the Studio', body: 'Choose garments, colours, logos and text yourself. Your design is saved and travels with the order, so you never enter it twice.' },
      { title: 'Or upload a reference', body: 'Already have a picture or drawing of the complete uniform, top and bottom? Upload it. VFRB checks the file before you can order.' },
      { title: 'Know what each reference means', body: 'A reference photo you add inside the Studio is only a guide while you design. It is not sent with a Studio order. The file you upload to place an order is the one VFRB checks and, if needed, reviews.' },
      { title: 'Both finish the same way', body: 'Sizes, delivery, then submit. VFRB reviews the order and sends you a proposal.' },
    ],
    tip: 'If a detail matters and is not in the design, write it in your order notes.',
    cta: { label: 'Create an order', to: '/new-order' },
  },
  {
    slug: 'saved-designs', icon: 'designs', minutes: 1,
    title: 'Using My Designs',
    summary: 'Find, continue, reuse and reorder what you have made.',
    steps: [
      { title: 'Save in the Studio', body: 'Designs you save appear in My Designs. A draft shows a Draft label.' },
      { title: 'Choose an action', body: 'Continue editing a draft, Order this to start an order, or Duplicate to edit to try a change without touching the original.' },
      { title: 'Reorder what you have ordered', body: 'A design that is already in an order shows In an order. Use Reorder, or Reorder the set, to order it again.' },
    ],
    cta: { label: 'Open My Designs', to: '/my-designs' },
  },
  {
    slug: 'upload-a-reference', icon: 'upload', minutes: 3,
    title: 'Order from an uploaded reference',
    summary: 'How the file check works and what each result means.',
    steps: [
      { title: 'Choose a clear file', body: 'Use a JPG, PNG or one-page PDF of the complete uniform: the top and the bottom.' },
      { title: 'Wait for the check', body: 'The file is checked automatically. A multi-page or unreadable PDF needs VFRB review, so a single-page image is faster.' },
      { title: 'Read the result', body: 'A complete set that is found can continue. A file that needs review is on hold: you cannot order it until VFRB confirms it. A file that is not accepted tells you why, and you can choose another.' },
      { title: 'Confirm the set', body: 'Tick that this is the complete set you want to order, then continue. Earlier approved uploads are listed so you can use them again.' },
      { title: 'Enter sizes, then delivery', body: 'Fill the size grid for the top and the bottom, choose VFRB delivers or Pick up at VFRB, add notes, and submit.' },
    ],
    tip: 'Only a top, or only a bottom, will not be accepted. VFRB takes complete sets.',
    cta: { label: 'Upload a reference', to: '/order/create' },
  },
  {
    slug: 'sizes-and-sets', icon: 'sets', minutes: 2,
    title: 'Sets, pieces and sizes',
    summary: 'What a set is and how the size grid is checked.',
    steps: [
      { title: 'A set is one top plus one bottom', body: 'You order sets. A dress is a single full-length garment and is not forced into a set.' },
      { title: `${MIN_ORDER_QTY} sets are ${MIN_ORDER_QTY * 2} physical pieces`, body: `You are billed by sets; production counts the physical pieces. Your order page shows both, for example ${MIN_ORDER_QTY} sets and ${MIN_ORDER_QTY * 2} pieces.` },
      { title: 'Fill the size grid', body: `Tops and bottoms each have a row of sizes from XS to 3XL. Each piece needs at least ${MIN_ORDER_QTY}, and tops and bottoms must match.` },
      { title: 'Fix what the form points out', body: 'If a total is short or the two rows differ, the form says by how many. The server checks the same rules when you submit.' },
    ],
  },
  {
    slug: 'after-you-submit', icon: 'track', minutes: 2,
    title: 'After you submit',
    summary: 'Review, proposal, production and where to follow along.',
    steps: [
      { title: 'Your order is Submitted', body: 'It appears in My Orders. The order page shows five stages: Designed, Submitted, Confirmed, In production and Completed.' },
      { title: 'VFRB reviews it', body: 'Orders take at least a week. VFRB reviews the order, then sends a proposal with a delivery date. The bell at the top tells you when it arrives.' },
      { title: 'Read and answer the proposal', body: 'Open the order to see the proposal and any note from VFRB, then accept or decline it.' },
      { title: 'Follow production', body: 'The order moves to In production and then Completed. Nothing is needed from you while it is being made, unless VFRB writes to you.' },
    ],
    cta: { label: 'Go to My Orders', to: '/orders' },
  },
  {
    slug: 'invoices-and-payments', icon: 'invoice', minutes: 1,
    title: 'Invoices and payments',
    summary: 'Where your invoice appears and how to keep your billing details.',
    steps: [
      { title: 'Open the order', body: 'Billing & invoice sits at the top of the order page.' },
      { title: 'Wait for VFRB to issue it', body: 'Until then it says No invoice yet. When an invoice is issued it appears there with its status.' },
      { title: 'Download your copies', body: 'Invoices and payment acknowledgements can be downloaded as PDF.' },
      { title: 'Keep your billing details current', body: 'Set your billing name, company and address under Settings, Invoice details.' },
    ],
    cta: { label: 'Open invoice details', to: '/settings?tab=billing' },
  },
  {
    slug: 'messages-and-contact', icon: 'chat', minutes: 1,
    title: 'Messages and contacting VFRB',
    summary: 'Ask about an order, and other ways to reach us.',
    steps: [
      { title: 'Message about an order', body: 'Open Messages, choose the order, and write to the VFRB team. Replies appear in the same thread.' },
      { title: 'Spot new replies', body: 'A count on Messages shows replies you have not read yet.' },
      { title: 'Watch the bell', body: 'Updates such as a new proposal show in the notifications at the top.' },
      { title: 'Call or email', body: 'Phone, email and address are on this page.' },
    ],
    cta: { label: 'Open Messages', to: '/messages' },
  },
];

export const guideBySlug = (slug?: string) => GUIDES.find(g => g.slug === slug);
