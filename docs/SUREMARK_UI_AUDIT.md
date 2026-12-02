# Suremark rebrand and UI/UX audit

Scope: the brand migration from Truora to Suremark and a refinement of the authentication experience and the authenticated platform. The verification engine, credentials, identity generation, API contracts, database schema and permission logic are unchanged.

## 1. Brand migration

| Area | Change |
|---|---|
| Name in copy, titles, metadata, emails, PDFs | "Truora" replaced with "Suremark" in 40 files (public site, auth, app, admin, emails, production-record PDF, docs). |
| Mark | New `BrandMark` (an open verification ring broken by one scan point, with a check stroke). Replaces `TruoraMark`. |
| Wordmark | Sentence-case "Suremark" instead of spaced capitals. |
| Favicon and app icon | `src/app/icon.svg` (same mark). |
| Web manifest | `src/app/manifest.ts` (name, colours, icon). |
| Email header | Sentence-case wordmark. |

Deliberately unchanged (internal, not user-visible): the `truora.sidebar` preference key, local database names (`truora_dev`), the dev-server launch names and environment variable names. Renaming them would reset preferences or break local tooling without any visible benefit.

## 2. Problems found and what changed

| Problem | Where | Fix |
|---|---|---|
| Sign-in brand panel used glowing blurs, a floating 3D card stack and glass effects | Sign-in, admin sign-in | New light panel on the right: one statement with deliberate line breaks, short supporting text, one framed illustration, three plain facts. |
| Four auth layouts that did not match | Sign-in, admin, `/login`, forgot, reset, invitation | One `AuthLayout`: form on the left (logo, centred form, quiet footer), panel on the right from 1024px; phones show the form only. Panel content varies by purpose and stays pinned while the form scrolls. |
| Form fields stacked with almost no space between them | Every form using `space-y-*` | `ActionForm` wraps fields in a `display: contents` fieldset, so spacing classes now also apply to that fieldset. Fixes vertical rhythm app-wide. |
| Password fields had a text "Show" link or no toggle | Sign-in, reset, invitation | Shared `PasswordInput` with an eye / eye-off icon button (`aria-pressed`, 44px target). |
| Invalid invitations said "Your access is ready" | Invitation | Ended invitations use the neutral workspace panel. |
| Dark navy sidebar against a light product | All workspace pages | Light sidebar: white surface, navy text, quiet active state with a thin navy marker; organization shown as plain text. |
| Seven KPI cards with boxed icons, a dark hero card and duplicated figures | Dashboard | Title "Dashboard" (matches the breadcrumb); one four-figure strip; authenticated and warning totals moved into the verification chart heading; total identities stays in the lifecycle card. No data removed. |
| Boxed icons beside every card heading; shadows on every card | All pages | `CardHeader` no longer renders icons; cards are border-only. |
| Icon-tile statistics built three different ways | Products, team members, product detail, dashboard | Shared `StatStrip`: figures in one bordered strip separated by hairlines. |
| Dark navy headers with grid patterns and glows | Company profile, product detail, unit identity | Light headers. The unit QR stays large on white for scanning. |
| Product → batch → cartons → units chain as dark tile with icons and arrows | Batch detail | Light four-part strip with the current item marked by a navy top rule. |
| Thick coloured edge on every alert card | Suspicious activity | Removed; severity is carried by its labelled badge. |
| Title Case badges ("Platform Review"), uppercase stat labels | Badges, batch plan | Sentence case everywhere. |
| Boxed icon in every empty state | Empty states | Small muted icon, title and guidance only. |
| No loading or in-shell error state | Workspace, admin, regulator | `loading.tsx` skeletons and `error.tsx` states that keep navigation available. |
| Role cards with tinted icon squares and hover shadows | Roles & permissions | Plain cards with hairline detail rows. |
| Serialization stepper with dark current step | New batch | Current step marked by a navy border and filled step number. |

## 3. Suremark design system (summary)

- **Colour:** navy for primary actions and text, warm white (`paper`) page background, white surfaces, `sand` for brand panels, hairline borders (`line`, `line-strong`), one teal accent (`signal`) used only for small markers. Status colours: green (success), amber (warning or pending), red (error or recalled), violet (simulated), always with a text label.
- **Type:** Inter throughout; light (300) for page titles and figures, medium (500) for card titles and labels, regular body; JetBrains Mono only for codes and identifiers; sentence case.
- **Spacing:** page padding 16/24/40px by breakpoint; card padding 20 to 24px; form fields 20px apart; sections 24 to 32px apart.
- **Components:** `Card`, `CardHeader`, `StatStrip`, `Table` (stacks on phones), `Badge`, `Notice`, `EmptyState`, `Tabs`, `Pagination`, `Drawer`, `Field`, `inputClass`, `buttonClass` (primary, secondary, ghost, danger, accent), `PasswordInput`, `AuthLayout`, `PageSkeleton`, `PageError`.
- **Radii:** 8px for controls, 12px for cards; no glass, glows or gradients in the product.

## 4. Validation

Run against the local seeded database at 1440, 1280, 1024, 768, 430, 390 and 375px:

| Check | Result |
|---|---|
| Routes loaded | 52 (public and auth 23, manufacturer workspace 26 including batch tabs and drawers, platform admin 2, regulator 1), 364 page loads |
| Horizontal overflow, clipped elements | None |
| Console errors, failed requests (5xx) | None |
| Remaining "Truora" text on any rendered page | None |
| Sign-in (manufacturer, platform admin, regulator) | Works |
| Forms | Invitation sent and its activation page opened (desktop and phone); the permission guard correctly refused roles the inviter does not hold |
| TypeScript | No errors |
| Production build | Passes; `icon.svg` and the web manifest are generated |
| Test suite | 64 of 65; the one failure is the pre-existing `tests/verify.test.ts` expectation in the unchanged verification engine |

## 5. Known limits

- There is no ESLint configuration in the project, so "no linting errors" was checked with the TypeScript compiler's unused-code check instead. The only finding left is an unused import inside the verification engine (`src/lib/verify.ts`), which this work does not modify.
- Settings beyond the company profile (personal account, security, notification preferences, integrations) do not exist as pages in this application, so there was nothing to restyle there; no placeholder pages were added.
