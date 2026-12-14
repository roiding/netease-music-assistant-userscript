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
From 4.12.12, choose any amount from 0.01 LDC to the remaining permanent price
on each payment. The panel previews the extra time and outstanding balance.
There is no payment schedule or installment count. The first order locks the
price and monthly conversion rate. Further payments need no new profile sync.
After full payment, permanent access takes effect automatically.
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

## WASM protocol core (local build)

The browser-facing part of the NetEase XEAPI/WEAPI protocol is compiled from
Rust in `wasm-core/` and embedded into the userscript as a base64 binary:

- `npm run build:core` compiles `wasm-core` for `wasm32-unknown-unknown` and
  rewrites `const XEAPI_CORE_WASM_BASE64` in `互助脚本.user.js`.
- The userscript no longer contains the C/S/R envelope construction, the
  X25519/AES-GCM session encoding, the response decryption loop, or the
  WEAPI double-CBC/RSA encoder. It only calls `xeapi_encode`,
  `xeapi_decrypt` and `weapi_encode` on the binary.
- Rules and secrets that must stay private (entitlement, paid draws, pricing,
  content selection, charging) remain server-side in the Worker. The client is
  never authoritative for those decisions.
- `npm run build` additionally produces `dist/互助脚本.user.js` with terser and
  javascript-obfuscator applied to the JS glue; the binary blob is excluded from
  obfuscation and re-inserted verbatim. `dist/` and `node_modules/` are ignored.

Honest limits:

- A WASM binary is not "unreadable source": it can be downloaded, decompiled and
  observed at runtime. It raises the cost substantially but does not make the
  logic impossible to recover.
- The `bsr/sk/get` handshake (HMAC signature, static-key decryption) is still in
  the userscript. Its constants are NetEase protocol values, not user data.
- Greasy Fork rejects obfuscated scripts, so the obfuscated build needs
  self-hosting (`@updateURL` / `@downloadURL` and `USERSCRIPT_UPDATE_URL`). The
  pure WASM change itself does not require obfuscation.
- Absolute secrecy is only possible for code that never leaves the server.
## Musician VIP prerequisites (local integration, not released)

The existing userscript includes a **黑胶任务** tab; there is no second
userscript or separate installation. It is available only to effective Helpers
(permanent or unexpired temporary), excluding consumers, restricted and banned
accounts. Public-help-day and volunteer access do not unlock this feature.
Each action rechecks the signed-in user through the existing `/api/me` endpoint;
publication rechecks again after image upload. Expiry, logout and Helper-account
changes clear the panel and abort pending requests. This is client feature gating,
not a claim that a modified userscript cannot bypass client checks.

- **刷新任务** queries the current browser's NetEase account and
  musician VIP prerequisites. Historical 30-day plays are displayed separately
  from task progress, including the newer percentage-based effective-play task.
  Only the platform's completed status is treated as completion; no fixed
  three-post count, calendar-month period or calculated play deficit is assumed.
  On page load, the script reuses the initial Helper check and queries NetEase
  once without opening the tab or publishing anything. Failed reads can be
  retried manually; repeated access checks do not re-query NetEase.
- **可领取时自动申领黑胶会员** is an explicit opt-in and is off by default.
  Enabling the checkbox immediately refreshes the task state. When NetEase
  reports both `isMusician=true` and `canOpen=true`, the script posts to the
  official WEAPI claim endpoint once per task cycle, using the page's CSRF
  cookie, AES-CBC preset/session encryption, RSA session-key envelope and a
  cross-tab Web Lock. A successful response must be `code=200` with truthy
  `data`; `1801` is treated as already received. Both refresh the task state.
  `1007`, `1802`, `1803`, `301`, malformed responses, timeouts and network
  errors are recorded as terminal for that cycle and are not retried
  automatically. An unknown cycle is never auto-submitted. The default-off
  choice prevents installing an update from silently claiming an entitlement.
  A manual “申领黑胶” button remains available after checking the task state.
- Playback remains in the existing mutual-help workflow. This feature never
  starts another player, reports fabricated listening events, modifies help
  targets, spends credit or stops help when a task appears complete.
- Publishing requires a fresh task read, a user-written title/body, one owned or
  licensed JPEG/PNG/WebP image (up to 5 MB), and explicit confirmation of the
  destination NetEase account and content. Version 4.11.19 switches NOS token
  allocation (`/api/nos/token/alloc` -> `/xeapi/nos/token/alloc`) and note
  submission (`/xeapi/note/share/friends/resource`) onto the same `C` / `S` / `R`
  XEAPI envelope used by deletion, acquiring the anti-cheat token before image
  upload and aborting without uploading or locking if verification fails. Note
  that `SPlayer-Dev/ncm-api-rs` only provides the underlying XEAPI transport
  and 85 music/account routes, not note-publish or note-delete business routes.
  It does not silently fall back to EAPI or publish
  multiple notes to force progress. Auto-delete is an explicit opt-in and is
  off by default.
- The web assets define `/api/event/delete`, but a manual attempt with that
  endpoint returned `{"msg":"illegal request!","code":403}`. That result only
  shows the web call shape was rejected; it does not prove the account lacks
  delete permission. A mobile capture from the same account shows the app
  deleting a note with `POST /xeapi/event/delete`; the public `crossgg` source
  shows a different EAPI request. The user's browser EAPI delete and the
  page-owned web `event-del` route were both rejected with `403`, so 4.11.14
  switched to the app's XEAPI `C` / `S` / `R` envelope. The local 4.11.19
  implementation follows the Android reference: a `bsr/sk/get` key exchange,
  X25519 wrapping and `POST /xeapi/event/delete` on `interface3.music.163.com`.
  The receipt's event ID is kept as a string to avoid precision loss.
  The mobile capture is from iOS, so it cannot be treated as a byte-for-byte
  fixture for the Android key material or request headers. `crossgg`'s public
  note deletion is EAPI, not XEAPI; its separately implemented XEAPI path uses
  the older `B` / `S` / `R` envelope, while the current app capture uses
  `C` / `S` / `R`. Do not replay or reuse captured credentials or ciphertext.
  Auto-delete is opt-in, acts only after the same task cycle records a higher
  picture-note day count, and marks failed or ambiguous deletions instead of
  treating them as success. A legacy EAPI/web delete failure with no XEAPI
  marker is rearmed once for this path; once attempted via XEAPI, failed or
  uncertain deletions stay terminal across reloads and future upgrades.
- The receipt is scoped to Helper and NetEase identities, with at most one
  confirmed publication per Beijing day and a cross-tab Web Lock. Ambiguous
  submissions remain locked even across days. The recovery button appears only
  when a publication needs checking and requires the
  user to verify in NetEase that no note was published; it never resubmits.
  An explicit `code=250` plus `安全验证分享异常`, with no receipt or pending
  polling, instead records `security-blocked`. A persistent notice disables
  script publication across refreshes, logins and days; the ordinary
  uncertain-result unlock cannot clear it. When an eligible picture-note task is
  still incomplete, the panel offers an official-composer handoff that prepares
  and copies the hashtag body in memory, opens `https://music.163.com/#/friend`,
  and refreshes NetEase task state after the user publishes manually. Official
  manual posts have no script receipt and are never auto-deleted. There is no
  retry, alternate-endpoint fallback,
  fabricated validation token or automatic CAPTCHA handling. Official-client
  verification does not prove userscript compatibility or automatically resume
  publication. Other 250 messages or conflicting receipts remain uncertain.
- The XEAPI delete reads the NetEase login cookie in memory and sends it only to
  the validated NetEase XEAPI host; it is not copied to the Helper service,
  persisted or exported. NOS uploads use anonymous extension requests, a narrow
  validated NetEase hostname, HTTPS and only the allocated upload token. Draft
  text/images remain in memory, not GM storage.

### Image transport diagnostics

The Tampermonkey metadata declares `@connect 127.net` (covering subdomains
without a `*.127.net` pattern), `interface.music.163.com`,
`interface3.music.163.com`. Runtime upload requests are
still limited to HTTPS `wanproxy.127.net/lbs` discovery and validated
`nosup-*.127.net` upload nodes. Reinstall the updated script to apply metadata
permission changes; reloading the music page alone cannot update those grants.

Uploads follow the observed web client: query LBS with the allocated bucket,
then POST a Blob with the allocated NOS token and confirm the image metadata.
The earlier raw ArrayBuffer/PUT combination is removed. A separate 60-second
deadline aborts hung requests because Tampermonkey's fetch mode (selected by
`anonymous` / `redirect`) may not honor its `timeout` option on Chrome.
No cookies or upload tokens are printed in diagnostic messages.

The **调试与异常处理 → 测试图片查询连接（不上传）** button checks only public
node discovery after validating Helper access. Success does not prove that a
particular image can be uploaded. Publishing shows four stages (allocate,
discover, transfer, confirm) and transport errors identify the stage and host.
An image-transport failure stops before note submission and does not create a
published receipt. Requests are not automatically retried. A manual test on
2026-12-03 reached submission; the inspected note page did not show a new note.
An earlier attempt used EAPI and still failed. The user subsequently supplied
a real response: `code=250`, `message=安全验证分享异常`, no event or id, and
`needPolling=false`. This establishes a server-side security-verification
rejection, not a plaintext-API bug. The exact
verification prerequisite is still unverified. Merely having a logged-in
cookie or matching encryption does not prove that publication is permitted.

Version 4.11.10 replaced the experimental EAPI publishing attempt with the
page-owned web composer request path, and hardened SDK loading, token timeout
and failure classification. Version 4.11.11 added opt-in automatic deletion
after a verified progress increase and resumes pending checks after a page
reload. Version 4.11.14 replaced the rejected EAPI/web deletes with the app's
XEAPI `C` / `S` / `R` envelope. Version 4.11.16 keeps the same envelope but
uses one coherent Android device identity: matching UA, `x-appver`, OS,
device ID and identity cookies, sent through `GM_xmlhttpRequest` so the browser
cannot substitute its desktop UA. Version 4.11.19 unifies NOS token allocation,
note publication and note deletion on that `C` / `S` / `R` XEAPI transport
(`bsr/sk/get`, X25519 + AES-128-GCM session wrapping, URL-safe unpadded `C` and
standard Base64 `S`/`R`), fixes a `payload` TDZ shadowing bug in
`musicianXeapiRequest`, adds local deadline enforcement and a same-origin
`/xeapi/` fallback when `GM_cookie` cannot read HttpOnly `MUSIC_U`, adds an
explicit debug button to test-delete the recorded published note, and preserves
64-bit integer IDs during XEAPI response
decoding. A 2026-12-02 real-account attempt through the web composer accepted a
public note; a later XEAPI publish attempt returned `code=250`
(`安全验证分享异常`) because the payload had been copied from the daily-song
share flow (`checkToken`, `pubSource=dailySongShare`, `needsGuardianToken`,
song-share session fields). XEAPI deletion itself succeeded. Since 4.11.22 both
publication and deletion use XEAPI, and publication sends only the minimal note
body documented by `3899/ncmm` (`title`, `msg`, `type=noresource`, `pics`,
`uuid`, `addComment`, `privacySetting`, `socialSpaceVisible`). Publication and
deletion still need a real end-to-end run on the new payload.
Only numeric HTTP/API codes and the local outcome are persisted; the known
security message is mapped to fixed local copy. Raw responses, cookies and
validation tokens are not logged or stored. Non-JSON/empty responses remain
uncertain without assuming they are encrypted. Old uncertain records contain
no saved response and cannot be retroactively reclassified from their state
alone; installing this version does not unlock them or require a new post.
A `security-blocked` receipt written by an older publisher version is not
reused as a permanent lock: it can be cleared through the reviewed-resolve
button, while a block written by the current version stays locked.

This implementation has mocked regression coverage and one user-reported
successful authenticated publication on the web path. That report does not prove
every account, cross-tab case or subsequent task-credit change is reliable. If
the endpoint requires additional verification or changes protocol, the feature
stops rather than claiming success or retrying publication. Task credit still
requires real-account verification. Automatic deletion and automatic WEAPI VIP
claiming are implemented locally but still need a real logged-in browser
verification; the claim path has only synthetic encryption/response tests. The
local candidate is 4.12.12 with a backend minimum of 4.12.10. These changes
have not been published to Greasy Fork or deployed to the Worker.

### Manual publishing and paid note library (4.12.0)

- **手动发布图文** is no longer hidden under the debug section. After a
  confirmed successful publish, the title, body and the same image file are
  submitted to `POST /api/notes/library`. Image bytes go to the private R2
  bucket `netease-music-note-images` through the Worker; the note body and
  metadata stay in D1. A failed upload is reported but never rolls back or
  republishes the NetEase note.
- **每日从图文库自动发布** is an explicit opt-in and off by default. When it
  is enabled and today's notebook task is still incomplete, a task refresh asks
  the server for one note (`POST /api/notes/library/draw`), then publishes it
  through the existing XEAPI pipeline. The server enforces at most one draw per
  Helper per Beijing day, never serves the Helper's own contribution, and
  reuses the same note without charging again if the day's draw already exists.
- Drawing costs `NOTE_LIBRARY_DRAW_PRICE_LDC` (default 1) from the payer's LDC
  wallet balance, not from `credit`. A zero balance stops publication and tells
  the user to top up. Publication failures and unknown results follow the
  existing no-retry rule; the draw is not automatically refunded.
- Contribution and draw errors never retry automatically.
  `insufficient_ldc_balance`, `note_library_empty`, `note_image_too_large` and
  `note_contribution_limit` are surfaced as plain messages.
- 4.12.4 runs the musician refresh automatically every 15 minutes (and when the
  page becomes visible after 10 idle minutes) for active Helpers, so library
  draws, publication and the scheduled delete check no longer need a manual
  refresh. The Web Lock prevents two tabs from publishing at once.
- 4.12.3 collapses manual publishing into a details block. Published notes
  enter a `pending` review queue; only approved notes are drawn. Auto-publish
  now costs 5 LDC per note (server-configurable). Review results and top-up
  confirmations arrive over the existing notification WebSocket.
- 4.12.2 hides only the **黑胶** tab from non-Helpers and falls back to the
  互助 tab if a saved tab is no longer allowed. The wallet stays visible to all
  logged-in users for credit top-up and balances. The tab bar is a flex row, so
  3/4 visible tabs share the width automatically.
- 4.12.11 adds multi-image publishing (1–9 photos) with client-side Canvas
  compression before upload/contribution, persistent offline catch-up for live
  notices (`/api/notifications/notices`), R2 cleanup on rejected review items,
  D1 draw indexing with once-daily failed-note replacement, and size-optimized
  WASM (`opt-level = "z"`).

### Web publisher investigation

The inspected `3899/ncmm` checkout contains v1.2.11 public distribution files,
not the full Go publishing source. Do not describe the older reference as a
verified match for the current ncmm release.

On 2026-12-03 the public script loaded by `https://music.163.com/friend`
(`core_bed3a891fcb580c670f4f4c1580f79b0.js`) declares the web share route as
`/api/share/friends/resource`; its request wrapper converts applicable requests
to WEAPI and includes CSRF. The built-in share composer obtains `checkToken`
from its own verification SDK before submitting text and picture metadata. If
an activity is supplied, it sends `actId` and may prepend the activity hashtag.
This supports investigating the existing web composer instead of assuming EAPI
is required. It does not prove that a typed hashtag alone earns VIP task credit,
or that an absent token is the sole cause of the observed security rejection.

Next verification should compare the musician task progress before and after the
successful publication, then continue only if NetEase records the expected daily
progress. Preserve existing locks; do not probe alternate publishing routes with
real content, fabricate verification values, or call every non-JSON response
encrypted. 4.11.22 replaces the earlier web-composer publication with the minimal
XEAPI note body. The user has since confirmed real-account XEAPI publication and
deletion succeed; task-progress credit after publication still needs a real
check.
The server-side content pool is implemented in the Worker (see the backend
README): notes are contributed by users through manual publishing, stored in D1
with images in R2, and drawn once per Helper per Beijing day. Selection,
cooldowns and charging are enforced server-side rather than by repeatedly
drawing in the browser.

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
is versioned separately from the public music script.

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

Version 1.0.9 keeps a batch running when a single order fails: the failing
order is skipped, its Linux.do error is surfaced for manual review, and the
remaining orders are still paid. This prevents one frozen withdrawal or packet
claim (for example `测试模式下无法处理订单`) from blocking everyone else.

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
