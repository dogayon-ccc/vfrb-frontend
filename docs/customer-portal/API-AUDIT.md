# Customer Portal API audit (Pass 12)

Source read: `vfrb-capstone` branch `feat/backend-api-hardening-20261210` (read-only). All routes are under `/api/customer` and require a Sanctum bearer token unless noted.
"Real" = checked against a running local backend by `tools/customer-api-smoke.mjs` (Dec 19 run, 22/22). "Source" = read from code, not yet exercised.

| Feature | Method and path | Response shape | Portal uses it | Verified |
|---|---|---|---|---|
| Login / logout | `POST /api/login`, `POST /api/logout` | `{token, user}` | yes | Real |
| Orders list | `GET /orders` | paginator `{data, last_page…}` | yes | Real |
| Order detail | `GET /orders/{id}` | `{order}` | yes | Real |
| Foreign order | `GET /orders/{other}` | 404 | n/a | Real |
| Messages | `GET /messages/{id}` | `{messages}` | yes | Real |
| Designs | `GET /designs` | array | yes | Real |
| Studio draft | `GET /drafts/latest` | `{draft}` | yes | Real |
| Profile | `GET/PUT /profile` | user record | yes (Settings) | read: Source / write: Source |
| Password | `PUT /profile/password` | message | yes | Source |
| Addresses | `GET/POST /shipping-addresses`, `PUT/DELETE /shipping-addresses/{id}` | array of `{shipping_id, label, recipient_name, contact_number, address_line, city, province, postal_code, is_default}` | yes (Settings, order form) | list: Real / writes: Source |
| Default address | no dedicated route: `PUT …/{id}` with `is_default: true` | | yes | Source |
| Billing profiles | `GET/POST/PUT/DELETE /billing-profiles` | array | yes | Source |
| Fabric preferences | `GET/PUT /fabric-preferences` | | yes | Source |
| Notification preferences | `GET/PUT /notification-preferences` | `{email_enabled}` | **new in Pass 12** | Source |
| Order billing | `GET /orders/{id}/billing` | `{invoice|null, receipts[], labels}` | yes (new panel) | Source |
| Invoice / receipt PDF | `GET /invoices/{id}/document`, `/receipts/{id}/document` | PDF | yes | Source |
| Order submit | `POST /orders` | 422 validation; quantity from `size_matrix`, `SetOrder::MIN_PER_PIECE = 100` | yes, unchanged | rejection paths: Real |

## Backend blockers and limits (not worked around in the frontend)
1. **No money for customers.** `/orders/{id}/billing` returns no total, payments or outstanding balance; the backend deliberately gives customers only the proposal quote. A totals/balance view needs a backend decision.
2. **Notification preferences** store only `email_enabled`. No per-event or in-app switches; `theme_*` columns are not accepted by the update route.
3. **No geocoding or geolocation** anywhere, so there is no "Use current location". Coordinates are never collected or sent.
4. **No "set default" endpoint** (works through `PUT`, see above).
5. **Order minimum** is 100 per piece in `SetOrder` and `MIN_ORDER_QTY`; a change to 300 needs both plus the Terms text, after VFRB confirms the unit.

## Authorization
401 without a token, 404 for a foreign order id and token death after logout were verified for real. Ownership checks for invoices (`ownsOrder`) and addresses are Source only.
