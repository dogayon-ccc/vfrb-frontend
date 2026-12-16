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
    ['Go where it needs you', 'Use the sidebar to open Orders, QC, Delivery, Physical Count or Sales & Pay. The dashboard itself changes nothing.'],
  ]),
  orders: g('How Orders works', [
    ['Find an order', 'Search by order number, PO, customer, garment or colour, or pick a status tab. The tabs follow the production stages in order.'],
    ['Open it', 'Select a row to see the proposal, production progress, QC, delivery and payment on one page.'],
    ['Keyboard', 'Press / to search, j and k to move, Enter to open.'],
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
    ['Log work in the Output Log', 'Pieces are logged on the Output Log page. This page only shows the result.'],
  ]),
  'output-log': g('How to log output', [
    ['Pick the order', 'Choose the order. Your stage appears in the Your stage box. A stage can only log pieces that the stage before it has already released.'],
    ['Enter pieces per size', 'Type the pieces finished today in each size box. Total pieces adds them up. Leave a size at 0 if nothing was finished.'],
    ['Press Log output', 'The entry is saved once. If the connection drops, press the button again. The same entry is never counted twice, and "Already saved" means it went through.'],
    ['Check it', 'Open the Today\'s history tab to see every entry saved today.'],
    ['QC stage', 'When the order is at QC, the inspection card opens in place of the size boxes. See How QC inspection works on that card.'],
  ]),
  'set-review': g('How Set Review works', [
    ['Approved sets', 'This lists which top and bottom VFRB sells together. Only approved pairs can be accepted on an order.'],
    ['Uploads waiting', 'Customer uploads that need a decision appear here. A pair stays empty until VFRB approves it in writing.'],
  ]),
  qc: g('How QC works', [
    ['Where to inspect', 'Inspection is done on the Output Log page. Choose an order that is at the QC stage and the QC card opens.'],
    ['Answer the checks', 'Mark each check Pass or Fail. Every piece is inspected. There is no sampling.'],
    ['List the pieces', 'Type the pieces that passed as numbers or ranges, like 1-20, 25. Add each failed piece with its defect. A piece that passed is final.'],
    ['Rework and reinspect', 'A failed piece goes back for rework. When it is fixed, list it as passed in a new entry. Old entries stay on record.'],
    ['This page', 'QC History lists every saved checklist, newest first. It is read-only.'],
  ], 'Only QC staff or a manager can save QC.'),
  delivery: g('How Delivery works', [
    ['Prepare it', 'A delivery appears as Prepared once packing is done. Make sure it has a real address; the server refuses Delivered without one.'],
    ['Move it in transit', 'Update delivery sets In transit. Courier and tracking number are optional.'],
    ['Partial delivery', 'In Mark delivered, set Pieces delivered now below the packed pieces. The order stays open as Partially delivered and shows the running total.'],
    ['Complete the delivery', 'Deliver the last pieces and confirm. The order then closes as Delivered.'],
    ['Pay the full balance', 'In the same step, record the full balance by bank transfer (BDO or Metrobank) once the order is For delivery or Completed, even after a partial delivery. Partial payments are not accepted. Or leave it for Sales & Pay.'],
    ['Print the receipt', 'Receipt opens a delivery receipt with the PO, quantity and size lines. Print makes a Customer copy and a VFRB copy, each with signature lines.'],
    ['Returns', 'A delivered order has Record return, which needs a reason.'],
  ]),
  messages: g('How Messages works', [
    ['Pick a conversation', 'Each thread belongs to one order. Search by order, customer or text, or filter Unread.'],
    ['Cancelled orders', 'Threads for cancelled orders are hidden. Choose the Cancelled chip to show them.'],
    ['Reply', 'Type in the box and press Enter to send. Shift+Enter starts a new line.'],
  ]),
  inventory: g('How Inventory works', [
    ['Read the stock', 'VFRB stock is what VFRB buys: thread, trims, buttons, zippers. Client-supplied lists material customers provide. Transaction log shows every movement.'],
    ['Stock In', 'When goods arrive, choose Stock In, pick the material, enter the quantity and a note such as the delivery it came with, then Record Receipt.'],
    ['Stock Out', 'Use Stock Out when material is issued to production. The Transaction log also shows count adjustments and wastage.'],
    ['Count mode', 'Choose Count mode, enter the shelf count of each material, then Save. Differences are logged as count adjustments.'],
    ['Reorder', 'A material at or below its reorder point is flagged. Create PO starts a purchase.'],
  ]),
  materials: g('How Materials works', [
    ['What this list is', 'Master data: code, category, unit, reorder point and unit cost. Quantities change only in Inventory, so every change is logged.'],
    ['Add or edit', 'Use Add material, or Edit on a row. Choose Client-supplied for fabric that customers provide.'],
    ['Specs', 'Specs not recorded means the technical details are still empty for that material.'],
  ]),
  'physical-count': g('How Physical Count works', [
    ['Log a count', 'Choose Log count, pick the material and enter the quantity on the shelf. You can also press + beside a material under "not counted since Monday".'],
    ['Read the variance', 'The count is compared with system stock. A difference over 5 percent is flagged for a manager.'],
    ['Reconcile', 'A manager opens a flagged count and reconciles it. This can adjust system stock to match the shelf, and the adjustment is logged.'],
    ['Print sheet', 'Print sheet makes a blank counting sheet to take to the shelf.'],
  ], 'Counts are due every Monday.'),
  procurement: g('How Procurement works', [
    ['New RFQ', 'Choose New RFQ, pick the material, the quantity needed, the date needed and any notes.'],
    ['Log the response', 'When the supplier replies, open the RFQ and choose Log response to record their offer.'],
    ['Convert to PO', 'A manager picks the best response and chooses Convert to PO.'],
    ['Receive and match colour', 'When the goods arrive, choose Receive + match color on the PO. Record what came and compare the colour with the order swatch. If a PO is on colour hold, a manager clears it with Confirm color.'],
  ], 'Suppliers have no login. Everything here is entered by VFRB staff.'),
  suppliers: g('How Suppliers works', [
    ['Master data', 'A supplier record holds the contact person, email, phone, address and payment terms.'],
    ['Add or edit', 'Use Add Supplier, or the pencil on a card.'],
    ['No supplier portal', 'Suppliers cannot sign in. Everything here is entered by VFRB staff.'],
  ]),
  transactions: g('How payment works', PAYMENT_STEPS.map((s): [string, string] => [s.title, s.body])),
  invoice: g('How Invoice works', [
    ['Pick an order', 'Search by order number, customer or PO and choose a match. Cancelled orders are not listed. Typing a number and pressing Enter also works.'],
    ['Print', 'Check the total, amount paid and balance due, then print the invoice.'],
  ]),
  reports: g('How Reports works', [
    ['Pick a view', 'Switch between Overview, Sales and the other tabs. Figures come from recorded orders and payments.'],
    ['Charts and tables', 'Each chart has Show as table for the exact numbers. Export CSV is on the page.'],
    ['Manager only', 'Reports are visible to managers. Nothing here edits data.'],
  ]),
  customers: g('How Customers works', [
    ['Find a customer', 'Search or filter by account type.'],
    ['Create an account', 'Create account adds a customer account.'],
    ['Staff accounts', 'Staff and managers are managed in Settings, under Users.'],
  ]),
  feedback: g('How Feedback works', [
    ['What comes in', 'Comments that customers and staff send about the system.'],
    ['Triage', 'Mark a new item Reviewed once read, or Archive it to clear it from the list.'],
  ]),
  showcase: g('How Showcase works', [
    ['Where designs come from', 'A finished order\'s design is archived to that customer\'s own gallery automatically. It reaches this page only if the customer chooses to share it.'],
    ['Approve or reject', 'Approve with a short public label that describes the garment, never a person\'s, school\'s or company\'s name. A reject reason is shown to the customer.'],
    ['Take down', 'Under Published, Remove from showcase hides a design at once. Customers can also withdraw their own.'],
  ], 'Nothing is published without the customer\'s consent and your approval.'),
  'activity-log': g('How the Activity Log works', [
    ['Operations record', 'Shows output logged, stage progress, QC checks, counts, stock movements and PO or RFQ actions.'],
    ['Filter', 'Filter by action type to find one kind of event.'],
    ['Read-only', 'Use it to check who did what and when.'],
  ]),
  'audit-logs': g('How the Audit Log works', [
    ['Security record', 'Sign-ins, failed sign-ins and key changes. Read-only.'],
    ['Versus Activity Log', 'The Activity Log is about daily work. This one is about access and changes.'],
  ]),
  settings: g('How Settings works', [
    ['Your account', 'Profile, Notifications and Password belong to your own account.'],
    ['Company', 'Managers edit the company name, contact details, address and logo.'],
    ['AI guidance and Fabric requirements', 'These two tabs are manager settings.'],
    ['User Management', 'Managers add and manage staff accounts here.'],
  ]),
  users: g('How user accounts work', [
    ['Add a user', 'Choose Add User, pick the account type, then enter the name and an email, a username, or both. Without an email the person signs in with the username.'],
    ['Station or role', 'Production staff are assigned a station, which is their production stage.'],
    ['Find someone', 'Use the search box or the role tabs. Select a person to see their details.'],
    ['Change or stop access', 'Edit account changes the details and can email a password reset link. Deactivate stops sign-in; Activate restores it.'],
  ], 'Only managers can add or change accounts.'),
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
