export type HowToStep = { title: string; body: string };

export const OUTPUT_LOG_STEPS: HowToStep[] = [
  { title: 'Pick the order and your stage', body: 'Stages run in this order: Pattern, Cutting, Segregation, Sewing, QC, Pressing, Packing.' },
  { title: 'Enter the pieces finished today, per size', body: 'A stage can only log pieces the stage before it has released. If a size is full, the form tells you how many remain.' },
  { title: 'Save once', body: 'If the connection drops, press Log output again. The same entry is never counted twice. If you see "Already saved", it went through.' },
  { title: 'QC is inspected piece by piece', body: 'At the QC stage the inspection card opens here. The order moves to Pressing only when every piece has passed.' },
];

export const QC_STEPS: HowToStep[] = [
  { title: 'Answer the batch checks', body: 'Mark stitching, color, size, labels and finish as Pass or Fail. Buttons and zip are optional.' },
  { title: 'List the pieces that passed', body: 'Every physical piece is inspected; there is no sampling. Type piece numbers or ranges, like 1-20, 25. A piece that passed is final and cannot be inspected again.' },
  { title: 'Add each piece that failed', body: 'Give its number, pick the defect, and add a note if it is Other. Failed pieces go to the rework queue.' },
  { title: 'Measure if needed', body: 'Enter how many inches a measurement is over (+) or under (−) the spec. More than 1 inch fails the size check and needs a failed piece.' },
  { title: 'Save, then rework and re-test', body: 'After rework, inspect the same piece number again from the rework queue. Each re-test adds a new line to the piece history; nothing is edited or deleted.' },
];
export const QC_FOOTER = 'If your order has a component and size breakdown, you can tag pieces with it. Tag every piece in an entry or none of them: a failed piece takes the passed pieces\' tag unless you change it. Only QC staff or a manager can save QC; any other account sees the server\'s message and nothing is saved.';

export const PAYMENT_STEPS: HowToStep[] = [
  { title: 'Wait for the bank transfer', body: 'The customer pays the full price once, by bank transfer to BDO or Metrobank, after delivery. There is no down payment, partial payment, cash, GCash or e-wallet.' },
  { title: 'Check the bank receipt', body: 'Record the payment only after you have seen the transfer arrive in the bank. Tick the receipt box to confirm it.' },
  { title: 'Record the full balance', body: 'The amount is fixed at the exact balance from the agreed total and cannot be edited. Choose the bank and add the bank reference number if you have it.' },
  { title: 'Check the result', body: 'After saving, the balance shows zero and the order moves from For delivery to Completed. If the server refuses, the payment was not recorded and the message says why.' },
];

export type Guide = { title: string; steps: HowToStep[]; footer?: string };
const g = (title: string, steps: [string, string][], footer?: string): Guide => ({ title, steps: steps.map(([t, body]) => ({ title: t, body })), footer });

// One short guide per admin screen, shown from the "?" in the top bar. Each line describes what the screen does today.
export const GUIDES: Record<string, Guide> = {
  dashboard: g('How the dashboard works', [
    ['Read the counts', 'The tiles show orders in production, QC holds, deliveries waiting, stock counts to reconcile and this month\'s revenue.'],
    ['Open the page that needs you', 'Use the sidebar to go to Orders, QC, Delivery, Physical Count or Sales & Pay. The dashboard itself does not change anything.'],
  ]),
  orders: g('How Orders works', [
    ['Find an order', 'Search by order number or customer, or pick a status tab. Tabs follow the production stages in order.'],
    ['Open it', 'Select an order to see its proposal, production and payment on one page.'],
  ]),
  'order-detail': g('How an order moves', [
    ['Send the proposal', 'A pending order needs a total above zero, a note of 10 to 5000 characters and a promised date at least 7 days ahead.'],
    ['The customer decides', 'The customer accepts or declines. A decline needs a reason. Acceptance moves the order forward.'],
    ['Manual confirm', 'Confirm Order stays off until the order has a promised date. Confirming by hand skips the customer\'s acceptance.'],
    ['Production, then payment', 'Production follows Pattern, Cutting, Segregation, Sewing, QC, Pressing, Packing. Payment is recorded after delivery.'],
  ]),
  production: g('How Production Orders works', [
    ['Pick an order', 'The list shows orders in production. Filter by stage, then open one.'],
    ['Follow the stages', 'Each order goes Pattern, Cutting, Segregation, Sewing, QC, Pressing, Packing. Progress is counted per size.'],
  ]),
  'production-detail': g('How production tracking works', [
    ['Read each stage', 'Every stage tab shows pieces finished per size against what was ordered.'],
    ['Log work in Output Log', 'Pieces are logged on the Output Log page. This page only shows the result.'],
  ]),
  'output-log': g('How the Output Log works', OUTPUT_LOG_STEPS.map((s): [string, string] => [s.title, s.body])),
  'set-review': g('How Set Review works', [
    ['Approved sets', 'This lists which top and bottom VFRB sells together. Only approved pairs can be accepted on an order.'],
    ['Uploads waiting', 'Customer uploads that need a decision appear here. A pair stays empty until VFRB approves it in writing.'],
  ]),
  qc: g('How QC History works', [
    ['Read-only record', 'Every submitted QC checklist is listed, newest first. Filter by all, no failures or had failures.'],
    ['Inspect pieces elsewhere', 'Pieces are inspected on the Output Log page when an order is at the QC stage. Records are never edited.'],
  ]),
  delivery: g('How Delivery works', [
    ['Prepared deliveries', 'Packed orders show as Prepared. Choose Mark delivered, set the pieces delivered and add notes.'],
    ['Payment with delivery', 'You can record the full bank payment in the same step, or later from Sales & Pay.'],
    ['Print the receipt', 'Receipt opens a delivery receipt with the PO, quantity and size lines. Print makes a Customer copy and a VFRB copy, each with signature lines.'],
    ['Returns', 'A delivered order has Record return, which needs a note.'],
  ]),
  messages: g('How Messages works', [
    ['Pick a conversation', 'Each thread belongs to one order. Search by order, customer or text, or filter Unread.'],
    ['Cancelled orders', 'Threads for cancelled orders are hidden. Choose the Cancelled chip to show them.'],
    ['Reply', 'Type in the box and press Enter to send. Shift+Enter starts a new line.'],
  ]),
  inventory: g('How Inventory works', [
    ['Three views', 'VFRB stock is what VFRB buys, Client-supplied lists customer-provided material, and Transaction log shows every movement.'],
    ['Move stock', 'Stock In records a goods receipt, Stock Out a goods issue. Count mode and wastage adjust the balance.'],
    ['Reorder flag', 'A material at or below its reorder point is flagged. Create PO starts a purchase.'],
  ]),
  materials: g('How Materials works', [
    ['Master data', 'This is the list of materials with unit and reorder point. Stock quantities live in Inventory.'],
    ['Add or edit', 'Use Add material, or select a row to edit it.'],
  ]),
  'physical-count': g('How Physical Count works', [
    ['Count the shelf', 'Log the counted quantity for a material. The variance is worked out against system stock.'],
    ['Review variances', 'A variance over 5 percent is flagged for a manager. Reconciling can adjust system stock, and the adjustment is logged.'],
    ['Weekly rhythm', 'Due this week shows materials not counted since Monday.'],
  ]),
  procurement: g('How Procurement works', [
    ['RFQ, then PO', 'Request a quote from a supplier, then turn it into a purchase order.'],
    ['Receive and match', 'On delivery, record the goods receipt and match the received colour against the order swatch.'],
  ], 'Suppliers have no login. Everything here is entered by VFRB staff.'),
  suppliers: g('How Suppliers works', [
    ['Master data', 'Suppliers are records kept by VFRB: contact person, number, email, address and payment terms.'],
    ['No supplier portal', 'Suppliers cannot sign in. Add or edit them here only.'],
  ]),
  transactions: g('How payment works', PAYMENT_STEPS.map((s): [string, string] => [s.title, s.body])),
  invoice: g('How Invoice works', [
    ['Pick an order', 'Search by order number, customer or PO and choose a match. Cancelled orders are not listed. Typing a number and pressing Enter also works.'],
    ['Print', 'Check the total, amount paid and balance due, then print the invoice.'],
  ]),
  reports: g('How Reports works', [
    ['Pick a view', 'Switch between Overview, Sales and the other tabs. Figures come from recorded orders and payments.'],
    ['Manager only', 'Reports are visible to managers. Nothing here edits data.'],
  ]),
  customers: g('How Customers works', [
    ['Read-only list', 'Registered customers appear here with their type. Search or filter to find one.'],
    ['Changes', 'Customers manage their own profile. Staff accounts are in Settings.'],
  ]),
  feedback: g('How Feedback works', [
    ['What comes in', 'Comments customers and staff send about the system.'],
    ['Triage', 'Mark a new item Reviewed once read, or Archive it to clear it from the list.'],
  ]),
  showcase: g('How Showcase works', [
    ['Where designs come from', 'A finished order\'s design is archived to that customer\'s own gallery automatically. It reaches this page only if the customer chooses to share it.'],
    ['Approve or reject', 'Approve with a short public label that describes the garment, never a person\'s, school\'s or company\'s name. A reject reason is shown to the customer.'],
    ['Take down', 'Under Published, Remove from showcase hides a design at once. Customers can also withdraw their own.'],
  ], 'Nothing is published without the customer\'s consent and your approval.'),
  'activity-log': g('How the Activity Log works', [
    ['Operations record', 'Shows output logged, stage progress, QC checks, counts and stock movements.'],
    ['Read-only', 'Use it to check who did what and when.'],
  ]),
  'audit-logs': g('How the Audit Log works', [
    ['Security record', 'Sign-ins, failed sign-ins and key changes. Read-only.'],
    ['Versus Activity Log', 'The Activity Log is about daily work. This one is about access and changes.'],
  ]),
  settings: g('How Settings works', [
    ['Your preferences', 'Notifications and appearance for your own account.'],
    ['Users', 'Managers add and manage staff accounts from the Users tab.'],
  ]),
};

// /admin/orders/12 -> order-detail, /admin/designs/showcase-queue -> showcase
export function guideKey(pathname: string): string {
  const parts = pathname.replace(/^\/admin\/?/, '').split('/').filter(Boolean);
  if (parts.length === 0) return 'dashboard';
  if (parts[0] === 'orders') return parts[1] ? 'order-detail' : 'orders';
  if (parts[0] === 'production') return parts[1] ? 'production-detail' : 'production';
  if (parts[0] === 'designs') return 'showcase';
  if (parts[0] === 'users') return 'settings';
  return parts[0];
}
export const guideFor = (pathname: string): Guide | null => GUIDES[guideKey(pathname)] ?? null;
