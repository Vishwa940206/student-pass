# Coffee Redeem (café coupon programme)

Students show a 60-second QR at the partner café (e.g. Barista) and get one coffee a week.
The café gives a discount (25% by default). Universities set up as **sponsors** pay the rest
(75%) and settle with the café daily; students from other universities pay the rest at the till.

## Rules (enforced on the server)

| Rule | Where |
|---|---|
| 1 coffee per week (Mon–Sun, Colombo), max 4 per calendar month, 48 per calendar year | `src/lib/coffee/calc.ts` `eligibility()` |
| One coupon = one coffee; a coupon is redeemed once | `CoffeeRedemption.couponId` is unique; redeem locks token, coupon and student rows |
| QR token: 32 random bytes, only its SHA-256 is stored, valid 60 s, a new one cancels the previous one | `issueQr()` |
| Scanned QR can be confirmed by the same staff member for 2 minutes | `CONFIRM_GRACE_SECONDS` |
| Coupon code never leaves the server to students; stored AES-GCM encrypted + hash for duplicates | `imports.ts` (needs `SETTINGS_ENCRYPTION_KEY`) |
| Price, discount and payable are snapshotted on every redemption | `CoffeeRedemption.priceCents/discountCents/payableCents` |
| Payments apply to the oldest days first | `allocatePayments()` |
| Finalised days are locked; corrections are adjustments | `finalize()`, `adjust()` |
| Rate limits: QR 20/min per student, scan 120/min and redeem 60/min per staff member | `service.ts` |

## Who can do what

| | Café admin | Till staff | University admin | Student | Student Pass admin |
|---|---|---|---|---|---|
| Upload coupons, set prices | ✅ | | | | ✅ |
| Scan and redeem (`/barista`) | ✅ | ✅ | | | |
| Dashboards and reports | all universities | | own university | | all |
| Record payments, finalise days, adjust | | | ✅ | | ✅ |
| Confirm a payment was received | ✅ | | | | ✅ |
| Dispute an open day | ✅ | | ✅ | | ✅ |

Café logins are merchant staff of the partner merchant; a Student Pass admin switches each one
between **café admin** and **till staff** in `/admin` → Coffee programme.

## Setting it up in production

1. Vercel → Settings → Environment Variables: `SETTINGS_ENCRYPTION_KEY` = output of `openssl rand -base64 32`
   (never change it afterwards). Redeploy.
2. `/admin` → **Merchants and offers** → New merchant: the café, its outlets and a staff login.
3. `/admin` → **Coffee programme**: choose the café, tick the universities that pay (e.g. Inspire College), save,
   and make the café's login a **café admin**.
4. Café admin signs in → `/barista` → **Prices**: add "Standard coffee", LKR 1,000.
5. **Coupons**: upload the XML, check the preview, import.
6. Students open **Coffee Redeem** (`/coffee`, also on My Pass and in the menu). Till staff use `/barista` (also linked from `/pos`).

## XML format

Names are matched case-insensitively. A university can be its full or short name; a parent
element's values apply to the coupons inside it. `DOCTYPE`/`ENTITY` declarations are refused.

```xml
<coupons university="Inspire College">
  <coupon>
    <code>BRS-7Q2K-91XA</code>            <!-- required: code|couponCode|voucher -->
    <category>Standard coffee</category>  <!-- optional: must match a coffee under Prices -->
    <discount>25</discount>               <!-- optional, percent (default 25) -->
    <expiry>2027-06-30</expiry>           <!-- optional, YYYY-MM-DD or DD/MM/YYYY -->
  </coupon>
  <coupon code="BRS-7Q2K-91XB" university="APIIT" />
</coupons>
```

Limits: 4 MB and 50,000 codes per file. Duplicates (in the file or already uploaded), invalid codes,
unknown universities/categories and already-expired codes are skipped and listed in the preview.

## API (all under `/api/v1`)

| Method & path | Who | What |
|---|---|---|
| `GET /coffee` | student | page state: allowance, price split, history |
| `POST /coffee/qr` | student | assigns a coupon if needed, returns `{ token, expiresAt, ttlSeconds }` |
| `GET /coffee/till` | café | role and outlets |
| `POST /coffee/till/scan` `{ token, locationId }` | café | checks a QR, returns the student's first name and price split |
| `POST /coffee/till/redeem` `{ token, locationId }` + `Idempotency-Key` | café | redeems (201; a retry returns 200 with `replay: true`) |
| `GET /coffee/meta` | finance viewers | filters, permissions |
| `GET /coffee/overview?from&to&institutionId&locationId` | finance viewers | KPIs, per-day, per-university, per-outlet |
| `GET /coffee/redemptions?…` | finance viewers | transactions (latest 200) |
| `GET /coffee/settlements?from&to&institutionId` | finance viewers | daily + monthly rows, balances |
| `POST /coffee/settlements/finalize` `{ institutionId?, day }` | university / platform | lock a past day |
| `POST /coffee/settlements/dispute` `{ institutionId?, day, note \| null }` | finance viewers | flag or clear |
| `POST /coffee/settlements/adjust` `{ institutionId?, day, amountCents, reason }` | university / platform | correction on a finalised day |
| `GET, POST /coffee/payments` | finance viewers / university | list, record |
| `POST /coffee/payments/:id/confirm` | café admin / platform | mark received |
| `POST /coffee/coupons/preview`, `/coffee/coupons/import` `{ xml, fileName, institutionId? }` | café admin | check, then import (one transaction) |
| `GET /coffee/coupons` | finance viewers | stock by university, upload history |
| `GET, POST /coffee/products`, `PATCH /coffee/products/:id` | café admin | coffee prices |
| `GET /coffee/reports/{redemptions,daily,monthly,payments,stock,imports}?format=csv\|xlsx&…` | finance viewers | exports |
| `GET /coffee/audit` | finance viewers | activity log |
| `GET, PUT /admin/coffee`, `PATCH /admin/merchants/:id/staff/:userId` | platform admin | setup and café roles |

University admins are always limited to their own university, whatever `institutionId` they send.

## Tests

`pnpm test` (maths, weeks, XML) and `scripts/smoke-coffee.sh` (75 end-to-end checks: uploads, QR refresh,
expired and reused tokens, two tills racing for one coupon, idempotent retries, weekly limit, price changes,
settlement, payments, disputes, adjustments, exports, permissions).
