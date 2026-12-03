# Netease Music Helper Frontend

Tampermonkey userscript for Netease Music mutual playback.

## Install

- Greasy Fork: `https://greasyfork.org/scripts/584818`
- Direct install after publishing:
  `https://update.greasyfork.org/scripts/584818/%E7%BD%91%E6%98%93%E4%BA%91%E9%9F%B3%E4%B9%90%E4%BA%92%E5%8A%A9%E6%92%AD%E6%94%BE%E8%84%9A%E6%9C%AC.user.js`

## Configure

Deploy the backend first, then update `SERVICE_ORIGINS` in `互助脚本.user.js`.
The first entry is canonical and later entries are network-failure fallbacks:

```js
const SERVICE_ORIGINS = ['https://PRIMARY_WORKER_DOMAIN', 'https://FALLBACK_WORKER_DOMAIN'];
```

The script runs on:

```text
*://music.163.com/*
```

Linux.do OAuth binds the local account. After login, the script stores the
Worker's own `musicHelperToken` with Tampermonkey storage. A consumer user may
submit a target and recharge credit immediately; the separate "开通 Helper"
action opens the account-panel shop for limited-stock daily, weekly, monthly or
permanent Helper purchases. Prices and available inventory come from the admin
configuration. No CDK is required; an "已有 CDK" link preserves the existing
redemption flow. The LDC cashier still opens outside the panel and returns to
music; the panel checks the order and refreshes the access token automatically.

Daily and weekly renewals add 24 hours / 7 days to the remaining qualification.
Monthly cards retain the calendar-month rule: expiry is next month's first day
at 00:00 Beijing time. Existing permanent accounts are not changed. Buying
qualification does not recharge credit or override the monthly dispatch rules.
Since 3.9.2, permanent qualification reuses the original daily median and Linux.do
profile pricing. Use the panel's "同步 Linux.do 活跃度 / 永久售价" action before
buying permanent access. The userscript reads the profile in the signed-in
Linux.do popup and transfers it through local Tampermonkey storage; no separate
register storefront is needed. Daily/weekly/monthly prices remain admin-configured
and do not require profile sync. Existing pending orders keep their locked amount.
Read and confirm the risk notice before buying. From 3.9.1 onward, the panel
shop has no embedded Cloudflare verification widget. Other redemption pages
retain their existing verification. If payment creation is uncertain, use the retained order's query action
instead of creating another payment; unresolved payments retain their inventory
until verified by the gateway or administrator.

When a target is submitted as an album ID, the script will upload the album's
track metadata so the backend can randomly assign one concrete song and reserve
credits by that song's duration. Older records without metadata still fall back
to the userscript-side album parsing logic.

When the backend economy flags are enabled, the panel also shows LDC credit
top-up and rcredit redemption controls. rcredit is one balance: bounty jobs pay
`min(2 x credit reward, 30)` rcredit from the emergency pool, and Helpers also
earn the owner's credit 1:1. Only active Helpers may convert credit to rcredit
or withdraw rcredit; consumers and restricted Helpers see no wallet conversion
or withdrawal controls. Disabled economy features remain hidden.
The 4.1.0 shop turns the monthly card into the primary unlimited plan: the backend
calculates its price from the remaining Beijing calendar days, and a floor-price
purchase extends into the next month by its equivalent number of days. Permanent
qualification remains unlimited and profile-priced. Daily and weekly cards remain
activity-only limited-stock plans; they are hidden from the panel when stock is zero.
The panel includes the **应急悬赏** entry for non-Helpers only. It is shown as available when
the backend reports a funded pool and actual backlog pressure; the panel then
joins with `POST /api/join { bounty: true }` and requests `/api/next?bounty=1`.
The mode has no music target and does not erase an already saved target. Accounts
must be at least seven days old and not restricted or banned. A completed bounty
shows the regular and bounty portions separately, while unused funding returns
to the pool. The wallet displays a single merged rcredit balance. Withdrawal is
limited to active Helpers at the common rate; non-Helpers cannot redeem bounty
rcredit.
Emergency availability, supply balancing and slot totals are backend-managed;
the userscript has no local threshold or inventory controls.
The backend also publishes one randomly selected community help day each month.
On that date, a normal consumer account can start the local helper workflow and
earn decayable credit without opening Helper; banned and restricted accounts
remain excluded. The panel reads the Beijing activity date from `/api/me` and
shows the automatically generated announcement.
rcredit redemption and LDC packets use merchant payment orders created with
the recipient's bound EasyPay credentials; the administrator pays the order.
Opening the panel checks for active, unclaimed packets and shows a popup only
when a share is available. There is no separate packet tab. Claiming reserves
one share; server-confirmed payment determines receipt. Campaign expiry and
paying-link expiry never prove that an existing payment was unpaid.

`互助脚本.user.js` is the public userscript distributed to general users.

## Red Packet Amounts (4.10.4)

The public music script 4.10.4 shows the assigned LDC amount immediately after
claiming a red packet and in the open popup. Requesting/pending claims explicitly
say they are awaiting administrator payment; uncertain claims show the amount
with payment confirmation pending. Only a server `succeeded` claim says 已到账.
Refreshing the popup uses the latest server amount, including administrator
adjustments. Already-claimed packets still do not trigger another automatic popup.

## Realtime Red Packets and Receipts (4.11.0)

Version 4.11.1 keeps an open packet popup visible when clicking outside it or
pressing Escape. Only the explicit close button dismisses it during normal use;
refreshing an exhausted/ended packet shows an empty-state message instead of
closing it. Keyboard focus remains trapped in the dialog. Logout/account changes
still clear private content. Intentionally dismissed packets are not reprompted.

Version 4.11.2 distinguishes registered users without/with a wallet, temporary
Helpers and permanent Helpers. All claims require a bound wallet; only effective
Helpers can bind one. An expired Helper retains the binding and is eligible for
packets that include registered-with-wallet users. Admins can select any of the
three eligible groups together. The wallet card explains this gate and keeps expired users' bindings
visible. Packet badges display the actual selected groups.

Version 4.11.3 makes every published packet visible to all logged-in groups,
including users who cannot claim it. Clicking claims still checks the wallet
and audience on the server. No total/remaining budget or packet counts are sent
to consumer clients or shown in cards; only the user's own assigned amount is
displayed. Previously unshown sold-out/ended packets also open once with their
status. Rendering a visible card records it locally and acknowledges it per
account on the server; future scheduled packets remain hidden. Previously shown
packets remain suppressed.

Version 4.11.4 renders one packet per page with previous/next buttons, instead of
stacking every packet in a long scrolling list. Only cards actually visited
advance a single per-account publication cursor; closing midway preserves later
unseen packets. Local ID arrays are compacted and removed, and the server replaces
per-campaign view rows with one cursor per user. Publication time, not creation
time, orders scheduled packets. Refreshes preserve the current card.
Packets more than 72 hours past their end never appear, regardless of whether
the user has seen/claimed them. This hides old history from new users without
deleting claims, payouts or admin records. On very small screens a single long
card can still scroll for accessibility; the number of packets no longer grows
the dialog height.

From 4.11.5, a shown packet is not necessarily a claimed packet. Opening the
panel again or reloading the page can show still-claimable packets the current
user has not claimed. Closing dismisses background reminders for already-shown
packets on that page; new packets still pop up. Claimed, sold-out, ended or
ineligible packets are not repeated solely because the user has not claimed them.
The display cursor is a watermark for notification deduplication, not a receipt
for each packet or a claim gate. Open **红包** in the panel header to browse recent
packets in the same dialog without relying on push or either display cursor.
The dialog starts on a claimable packet when one is available.

Version 4.11.6 adds timed registration packets. The popup acknowledges signup
without showing an amount. At the deadline the backend allocates the amounts
and prepares pending payout records in signup order. The assigned amount is
shown on refresh after allocation, and payment still requires the administrator
to act in the existing payment assistant.

- New packets arrive through a scoped authenticated WebSocket, with exponential
  reconnect backoff, heartbeat and catch-up on visibility/reconnection.
- Scheduled packets are invisible until their start; the backend enforces start,
  end, wallet binding and optional active Helper eligibility (temporary/permanent).
- Red/gold popup cards display audience, deadline, availability and the
  assigned amount. There is still no separate red-packet tab or automatic claim.
- Confirmed redemption and red-packet payments create private receipt cards.
  Click “我知道了” to acknowledge; offline unread receipts appear next time.
  Other accounts cannot fetch or acknowledge them. Switching accounts discards
  stale responses. A notification itself never causes a payment or claim.
- Keep a logged-in music page open for realtime delivery. Closing the browser
  stops WebSockets; this is not background/system Web Push. Platform scheduling
  can delay broadcast; the release time is enforced server-side regardless.

Public script updates remain on Greasy Fork. The standalone payment assistant
stays on 1.0.8 and is not modified by this release.

## Administrator Userscript: `Linux.do自动付款助手.user.js`

A standalone userscript designed specifically for the administrator, kept
separate from the public music script. It is stored in this repository; the
public music script is the Greasy Fork release artifact.

Features:
- Runs on `https://credit.linux.do/*` and the admin management console (`https://roiding.dpdns.org/admin`).
- Verifies `credit.linux.do` login state and strictly validates that the logged-in Linux.do UID matches the administrator (`207121`).
- Locally manages the 6-digit payment security code via Tampermonkey storage (`GM_setValue`); only credit.linux.do receives it when paying. Do not sync or share script storage.
- Reads up to 50 pending rcredit redemptions and 50 red-packet claims (`GET /api/admin/redemptions/auto-pay-tasks`) without creating orders. Each task has a type-qualified identity; packet payouts never debit rcredit.
- Performs zero-trust double-checking against Linux.do's official order API (`status === pending`, payee, amount, payer UID) before submitting payment.
- Batch auto-pays verified orders in one click and reports confirmation back to the Worker backend.

Version 1.0.8 checks Credit identity, queries payment details and submits payment
with native same-origin `fetch` and `credentials: include` on credit.linux.do.
It no longer uses extension requests for Credit cookies. The management page
syncs administrator credentials and lists orders, but does not infer Credit
login status cross-site or execute payments. After opening the management page,
use **前往 Credit 核验并付款** and open the assistant there. HTTP 401/403,
HTML challenge pages, invalid responses and network failures have separate
diagnostics and all block payment; no payment request is automatically retried.
Cookies are neither copied nor persisted by the assistant.

Version 1.0.7 also sends `X-Requested-With: XMLHttpRequest` to the allowlisted
same-origin Credit endpoints, matching the official client and the successful
manual-payment HAR. Credit's CSRF middleware rejects mutation requests without
that header with HTTP 403 even when login and GET order queries work. HTTP 403
diagnostics distinguish explicit CSRF rejection, HTML verification pages and
other permission/risk errors without dumping response bodies or secrets. A
payment error never triggers automatic payment retry or replacement. The
assistant title and batch-start log display the current version; update the installed
Tampermonkey copy and reload the existing Credit tab before using it.

Unavailable checkout links (404, expired or non-pending) are reported to the
backend with the signed task, without posting a payment. The backend performs
an independent creator query. Already-paid orders settle; other results block
the link from batching. Blocked tasks remain visible but are excluded from the
confirmed batch total. Repeated list refreshes cannot revive a reported link.
Refreshing orders performs a creator-side recheck of blocked attempts. There
is no human-confirmation override. A paid result settles; an unequivocal
missing-order result or a successful zero query after 15 minutes can allow a replacement.
Ambiguous results remain blocked; `status=0` before the deadline or a checkout 404 alone never
triggers retry or payment. Packet success requires server claim settlement,
not merely an acknowledgement from the checkout payment endpoint.

After matching the order fields, the assistant records the official checkout
ID and expiry through an admin-bound signed task for diagnostics. Under the
administrator-selected policy, the backend independently queries the creator:
`code=1,status=0` plus at least 15 minutes since the payment attempt's creation
means locally expired. It rejects mismatched returned merchant, business number
or amount and never expires on query/network errors. No transaction-history
API, saved checkout expiry or specific trade-time string is required. This is
not gateway cancellation; late callbacks remain tracked. A locally expired
order may be re-prepared once before any payment POST. The assistant 1.0.6
already supports this backend decision; this policy change needs no script update.

Version 1.0.8 adds a native Tampermonkey update channel, independent of the
public music script's Greasy Fork release:

- Install/download: https://raw.githubusercontent.com/roiding/netease-music-assistant-userscript/main/Linux.do%E8%87%AA%E5%8A%A8%E4%BB%98%E6%AC%BE%E5%8A%A9%E6%89%8B.user.js
- Metadata checks: https://raw.githubusercontent.com/roiding/netease-music-assistant-userscript/main/Linux.do%E8%87%AA%E5%8A%A8%E4%BB%98%E6%AC%BE%E5%8A%A9%E6%89%8B.meta.js

Install/update once from the URL to bootstrap older copies without update
metadata. Keep Tampermonkey's automatic update checking enabled; subsequent
version bumps are checked on its configured schedule, not instantly on Git push.
The panel also has an **安装 / 检查新版** link. Reload Credit after updating and
do not update during an active payment batch. Keep the script's name, namespace
and storage keys unchanged so updates do not create a second copy. Disable any
duplicate older installation. No custom remote-code loader, additional host
permission or credential forwarding is used for updates.

For future assistant releases, bump the userscript version and visible version
labels, copy its exact metadata header into `Linux.do自动付款助手.meta.js`, run
the backend's assistant/release tests, and push both files to `main`. The test
suite requires metadata to match the executable header exactly.

The assistant prepares orders
only after batch confirmation, rechecks original orders before replacement, and
stops on uncertain results instead of blindly retrying. Keep the
reserved balance until the original payment has been reconciled.

The public music script is distributed through Greasy Fork. Do not add GitHub/jsDelivr
metadata URLs to the userscript header; Greasy Fork should be the install origin.
The in-panel "更新脚本" button receives its URL from the Worker
`GREASYFORK_SCRIPT_ID` / `USERSCRIPT_UPDATE_URL` configuration.

## Release Notes

Version 4.11.7 labels roiding's red-packet allocations as **仅参与，不发放**,
including timed signup, confirmation and assigned amounts. These shares consume
packet budget but never appear as awaiting payment or received funds. Helper
purchase copy now explains finite-card stacking and permanent override; monthly
pricing still uses remaining-month/minimum-price rules. The backend migrations
listed in its README must precede this userscript release.

Whenever the frontend is released:

1. Edit `互助脚本.user.js`.
2. Push the frontend repository so the configured webhook triggers Greasy Fork.
3. Keep the script version aligned with backend `USERSCRIPT_LATEST_VERSION`.
4. Keep backend `GREASYFORK_SCRIPT_ID` set to `584818`.
5. Verify the Greasy Fork install URL serves the new header:
   ```bash
   curl -sS 'https://update.greasyfork.org/scripts/584818/%E7%BD%91%E6%98%93%E4%BA%91%E9%9F%B3%E4%B9%90%E4%BA%92%E5%8A%A9%E6%92%AD%E6%94%BE%E8%84%9A%E6%9C%AC.user.js' | sed -n '1,8p'
   ```

From `v3.2.1` onward, the script also sends its version to the Worker so the
backend can show a stronger in-panel upgrade prompt when you raise the minimum
supported version.
