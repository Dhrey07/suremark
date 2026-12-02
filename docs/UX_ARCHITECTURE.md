# Product experience and information architecture

## Product identity

The experience is branded **Suremark**: "Trust in every product." Suremark turns physical products into verifiable digital identities. The brand is enterprise, minimal and confident: deep midnight navy surfaces, a rich blue primary, white and soft off-white working surfaces, and a restrained electric-cyan signal accent used only for emphasis (scan points, active states). Status colors (green, amber, red) are reserved for outcomes and always paired with an icon and a text label.

Internal identifiers (database entities, API routes, cookie names, package name) are unchanged; only presentation was rebranded.

The interface follows four principles:

1. Lead with the user's next decision, not the underlying module.
2. Keep cryptography in the trust layer; show people product codes, batches, quality review and clear outcomes.
3. Use hierarchy and whitespace, not color, to distinguish what matters.
4. Never claim more than the evidence supports: a verified identity is not a quality, safety or regulatory certification.

## Design system

Tokens live in `src/app/globals.css` (`@theme`): brand (muted blue), navy (deep navy, primary actions), signal (teal, the single accent), ink and ink-soft (text), surfaces (`paper` warm white, `mist`, `sand`, `sand-deep`, `line`, `line-strong`), light shadows (`card`, `raised`, `float`), easing and keyframes (`fade-up`, `journey-route`, `journey-pulse`, `journey-tag` and others). There are no gradients or glass effects. Typography: Inter for everything, light weight (300 to 400) for headings, sentence case throughout, JetBrains Mono for codes only. Buttons and inputs use restrained radii (`rounded-md` on the public site, `rounded-lg` in the app).

Public website building blocks live in `src/components/site/ui.tsx` (`Container`, `Section`, `Kicker`, `H1` to `H3`, `Lead`, `Body`, `Statement`, `PrimaryLink`, `SecondaryLink`, `ArrowLink`, `Breadcrumbs`, `PageIntro`, `SplitRow`, `NumberedList`, `CheckList`, `DemoBand`). Page content (solutions, industries, articles, navigation) is in `src/content/site.ts`. Illustrations are original isometric SVG: `components/illustrations/iso.tsx` (primitives), `logistics-journey.tsx` (animated hero), `scenes.tsx` (per-industry scenes) and `diagrams.tsx` (product hierarchy, verification flow, platform overview, identity events, organization hierarchy).

Reusable primitives in `src/components/ui.tsx`: `Card`, `CardHeader`, `PageHeader`, `Badge` (dot + label), `MetricCard`, `Stat`, `buttonClass`/`ButtonLink` (primary, secondary, accent, danger, ghost; sm/md/lg), `inputClass`, `Field`, `FormSection`, `Notice`, `EmptyState`, `Skeleton`, `Table`/`Td`, `KeyValueGrid`, `Tabs`, `Pagination`. Icons: `src/components/icons.tsx`. Charts: `src/components/charts.tsx` (palette validated for color-vision deficiency; every chart has a tooltip and a table fallback).

## Public experience

- `/`: home. Hero with an animated logistics journey (origin, manufacturing, serialization, quality, warehouse, distribution, retail, verification; slow SVG motion, a static frame under reduced motion, horizontally scrollable on small screens), then introduction, how it works, capabilities, product identity, industries, why it matters, technology, enterprise trust and a closing call to action.
- `/platform`, `/solutions` and `/solutions/[slug]` (6), `/industries` and `/industries/[slug]` (7), `/technology` (business-level, no internals), `/resources` (`?category=` filter) and `/resources/[slug]` (editorial articles), `/about`.
- `/book-a-demo`: name, work email, company, job title, industry, company size, country, phone, objective and message. Stored in `demo_requests` (migration 0012 adds company size and objective), rate limited, audited, and announced to platform administrators. The success message appears only after the row is written. `/contact` redirects here.
- `/sign-in`: manufacturer sign-in. There is no public registration; access is by invitation only.
- Navigation: Platform, Solutions (menu), Industries (menu), Technology, Resources, About, plus Sign in and Book a demo, with a full-screen mobile menu.
- `/verify` and `/v/[payload]`: mobile-first consumer verification with distinct Verified / Suspicious / Invalid / Not found / Unavailable states. Status, headline and message always come from the verification engine.
- `/ussd`, `/report`, `/privacy`, `/demo` (demo mode, sign-in required).

Platform administration lives at `/admin` (sign-in at `/admin/login`). Old `/platform/...` admin addresses redirect there, since `/platform` is now the public platform page.

## Manufacturer workspace

A collapsible navy sidebar (tooltips when collapsed, mobile drawer) groups existing screens only:

- **Overview:** Dashboard, Approvals
- **Product management:** Products, Batches
- **Operations:** Serialization (new production run), Printing & reconciliation
- **Authentication:** Verify product (public flow), Suspicious activity, Recalls
- **Organization:** Company profile, Team members, Roles & permissions, Organizational hierarchy, Notifications
- **Reporting:** Audit log

Items remain permission-aware and mirror server-side checks; hiding an item never replaces authorization. The top bar shows breadcrumbs, a verify shortcut, help, notifications (unread count) and the user menu.

The dashboard reads `tenantOverview` plus a read-only, tenant-scoped `verificationActivity` model (`src/lib/dashboard.ts`) for the 7/30/90-day verification chart and regional breakdown.

## Platform and regulator workspaces

Both use the same shell. Platform: network overview, manufacturer governance and product review. Regulator: read-only national overview.

## Responsive behavior

- Sidebar becomes a drawer below `lg`; tables scroll horizontally rather than hiding operational relationships.
- Primary public actions are at least 48px high; operational controls at least 40px.
- Large headings use bounded `clamp()` sizing.
- Reduced-motion preferences remove nonessential movement; scroll reveals render immediately.
