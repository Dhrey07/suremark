# Responsive UX overhaul: QA report

Scope: the public website and the authenticated platform (manufacturer workspace, platform administration), tested against the isolated local database (`truora_dev`, seeded demo data). No database schema, API contract, authentication, permission, identity, QR or verification logic was changed.

## 1. Routes audited

Every route below was loaded and measured at all nine viewports (320×640, 360×800, 375×812, 390×844, 430×932, 768×1024, 1024×768, 1280×800, 1440×900): horizontal overflow, elements past the viewport edge, tables wider than their container, console errors, failed requests and tap-target size.

**Public (39):** `/`, `/platform`, `/solutions`, all six `/solutions/[slug]`, `/industries`, all seven `/industries/[slug]`, `/technology`, `/resources`, one `/resources/[slug]` article, `/about`, `/book-a-demo`, `/sign-in`, `/admin/login`, `/forgot-password`, `/verify`, `/report`, `/ussd`, `/privacy`, `/demo`, a `/v/[payload]` QR result, `/manufacturer/onboarding`, and an unknown address (404 page).

**Manufacturer workspace (22):** `/app`, `/app/approvals`, `/app/products`, a product detail page, product edit, new batch from a product, `/app/batches`, a batch detail page, a batch plan (`/app/batches/groups/[id]`), `/app/batches/new`, `/app/line`, a unit detail page, `/app/risk`, `/app/recalls`, `/app/audit`, `/app/notifications`, `/app/organization`, `/app/organization/members`, `/app/organization/roles`, `/app/organization/hierarchy`. Print job pages were checked separately at 375px.

**Platform administration (2):** `/admin`, `/admin/provision`.

Not audited: `/regulator` (no regulator account in the demo seed), `/invite/[token]` and `/reset-password` (need a live single-use token).

## 2. Components redesigned

| Component | Change |
|---|---|
| `components/ui.tsx` `Table`/`Td` | Below 640px every row becomes a stacked record (first column as its title, other cells labelled with their column name). Labels are added on the server from the table head, so there is no layout shift. Above 640px a contained horizontal scroller. `stack={false}` opts out. |
| `components/ui.tsx` `Card`, `MetricCard`, `buttonClass`, `inputClass`, `Tabs` | Cards can shrink inside grids; metric cards are compact on phones; buttons are 44px (md) and 40px (sm) tall on phones and never wrap their label; inputs use 16px text on phones (prevents iOS zoom on focus); tab bars scroll with an edge fade and 44px targets. |
| `components/nav.tsx` `AppShell` | Mobile/tablet tab bar, left slide-in drawer with account and sign-out, 44px header controls, safe-area aware, breadcrumb that truncates instead of overlapping. |
| `components/hierarchy-builder.tsx` | New list view and bottom-sheet role editor for phones, pinch zoom on the chart, mobile save bar, bottom-sheet confirmation. |
| `components/charts.tsx` `StackedDaily` | Draws at the container's real pixel width (labels stay 11px), fewer date labels on narrow screens, tap-to-inspect tooltips that stay on screen. |
| `components/illustrations/logistics-journey.tsx` | New `JourneyCarousel` for screens below 1024px; the wide animated journey stays on large screens. |
| `components/marketing/site-header.tsx` | Mobile menu with accordions and pinned Sign in / Book a demo. |
| `components/site/ui.tsx` | Full-width stacked actions on phones; larger tap areas for arrow links and breadcrumbs. |
| `components/drawer.tsx` | Full-screen on phones, safe-area padding, 44px close control. |
| `components/serialization-steps.tsx` | Compact four-step stepper on phones with the current step described below it. |
| `components/code-check.tsx` | 16-digit code field fits 320px screens. |
| `app/not-found.tsx`, `app/error.tsx` | New branded 404 and error pages. |

## 3. Mobile-specific interaction improvements

- Bottom tab bar (below 1024px) with up to four permitted destinations plus Menu; Menu shows as active when the current page lives in the drawer.
- Drawer, menus and sheets close on Escape, on backdrop tap and after navigation; background scrolling is locked while they are open.
- Hierarchy: select a role, choose who it reports to, move it earlier or later among its siblings, then review and save. The same flow works with a keyboard and a screen reader.
- Chart tooltips open on tap and stay until the next tap.
- Members "Manage" opens inline under the member on phones; role "Archive" confirmation is pinned above the tab bar.
- All interactive controls have a 40 to 44px touch target on phones; nothing depends on hover.

## 4. Tables and visualizations adapted

- Stacked on phones: products, product batches, batches, recent batches (dashboard), recalls, printing queue, print outcomes, audit log, members, invitations, admin demo requests, admin invitations, admin onboarding queue, admin product reviews, regulator tables.
- Dashboard: metrics in a two-column grid on phones; time-range control is a full-width three-way switch.
- Daily verification chart: real-pixel rendering; results bar list and lifecycle meter re-flow.
- Batch plan and unit-identity statistics: two-column grids without empty cells.
- Journey illustration: carousel below 1024px, wide composition above.

## 5. Responsive navigation changes

- Public: accordion mobile menu with pinned actions; menu closes on any link tap; 44px trigger with `aria-controls`.
- App: tab bar, drawer with organization, all permitted sections and account; header shows the current page; detail pages (units, print jobs) map to their parent section so the header is never blank.

## 6. Hierarchy builder improvements

- List view (default on phones, available everywhere) with indentation, collapse/expand, member and report counts, unsaved-change markers.
- Bottom-sheet editor on phones; side panel from 768px.
- Position control shows "n of N" and disables at the ends.
- Two-finger pinch zoom on the chart; drag, pan, zoom buttons and wheel zoom unchanged on desktop.
- Mobile save bar above the tab bar; confirmation as a bottom sheet.
- Server validation, cycle protection and persistence are unchanged (same save action).

## 7. Performance

- The wide journey animation is shown only from 1024px; phones get static stage scenes in a native scroll-snap carousel (no animation loop, no JavaScript timers).
- The chart renders only after measuring its container, with a fixed-height placeholder (no layout shift).
- Stacked tables are pure CSS with server-rendered labels (no client JavaScript).
- No new dependencies.

## 8. Accessibility

- Stacked tables keep each value's column name next to it.
- Proper `aria-expanded`/`aria-controls` on menu, drawer and accordion triggers; `aria-current` on active tabs and steps; sheets are labelled dialogs.
- Visible focus rings retained; status changes announced (`role="status"`, `aria-live`).
- Reduced motion respected (carousel scroll, journey animation).
- Long words in headings wrap instead of overflowing.

## 9. Viewport testing report

Automated audit: 54 routes × 9 viewports = 486 page loads (signed in as the seeded manufacturer owner and platform administrator where needed).

| Check | Result |
|---|---|
| Horizontal page overflow | **None** on any route at any viewport (after fixes) |
| Console errors or failed requests (5xx) | None, apart from the intentional 404 test page |
| Tables wider than the screen on phones | None: all stack below 640px |
| Tables wider than their card from 768px | Products (below 1440px), product batches, batches, recalls, audit log, members, admin queues: these scroll inside their card by design, with the page itself fixed |
| Items flagged but not visible | Role "Archive" confirmations while closed (they render inside a closed `<details>`); when opened on a phone the panel is fully on screen |

Issues found by the audit and fixed:

| Issue | Where | Fix |
|---|---|---|
| Page 249px too wide on phones | Dashboard | Cards and split grids can shrink (`min-w-0`) |
| Page up to 256px too wide at 768 and 1024px | Products, team members | A visually hidden header label escaped its scroll container; container is now positioned and the header row is hidden when rows stack |
| Page 18px too wide at 320px | Batch detail | Split-grid columns can shrink below their content width |
| Page 3px too wide at 320px | Product detail | Long unbreakable product names in headings now wrap |
| Header breadcrumb overlapping actions at 768px | All app pages | Organization name truncates and appears from 1280px |
| Products table clipping its "Open" action at 1440px | Products | Product code moved into the product cell |
| Unstyled default 404 | Unknown addresses | Branded 404 page |
| Hero journey below the fold and sideways scrolling | Home | Stage carousel below 1024px |
| Sign in / Book a demo buried in the mobile menu | Public header | Accordions and pinned actions |
| Chart labels about 4px tall on phones | Dashboard | Real-pixel chart rendering |
| Hierarchy canvas unusable on phones | Organizational hierarchy | List view and bottom-sheet editor |
| Code field placeholder clipped at 375px | Verify | Fluid size and spacing |
| Empty grey cell in unit statistics | Batch detail | Odd last item spans both columns |
| Mobile header blank on unit and print-job pages | App shell | Mapped to their parent section |

Workflows exercised on a 375×812 touch viewport against the local database:

| Workflow | Result |
|---|---|
| Register a product | Pass: created and submitted for review |
| Platform admin approves the product (phone) | Pass |
| Create batches from the approved product | Pass: redirected to the new batch plan |
| Invite an employee | Pass: invitation saved, single-use link shown (email delivery not configured locally) |
| Members "Manage" panel | Pass: opens inline, no overflow |
| Create a role, then archive it | Pass: popover fully on screen, role archived |
| Hierarchy: change reporting line, save, confirm persisted, restore original order | Pass: saved to the database and restored exactly |
| Manual code verification and QR verification | Pass: results readable, no overflow |
| Public mobile menu, accordions, 404 page | Pass |

Typecheck and production build pass; test suite 64 of 65 (the one failure is the pre-existing `tests/verify.test.ts` expectation, unchanged engine).

## 10. Remaining issues and limits

- Not tested on physical devices; all checks used Chromium device emulation (touch and mobile viewport). Safari-specific behaviour (iOS keyboard, safe areas) is untested.
- Camera-based QR scanning is not part of the app (verification starts from the phone's own camera opening the QR link), so nothing was added or tested there.
- `/regulator`, `/invite/[token]` and `/reset-password` were not audited (see section 1).
- The permission picker in role forms is a long grouped list on phones; it is usable but not collapsible.
- Test records created locally: one product ("Fanta Mobile QA …"), its batch plan, one invitation and an archived role, all in `truora_dev` only.
