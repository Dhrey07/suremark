# Mobile website redesign: implementation report

Scope: public marketing pages below 1024px (phones and tablets). From 1024px up, layout and copy are unchanged. A pixel comparison of ten pages at 1024px and 1440px showed only the footer disclaimer's darker text, plus sub-pixel text smoothing on some headings.

## Pages reviewed

Home, Platform, Solutions (list and detail), Industries (list and detail), Technology, About, Resources (list and article), Book a demo, USSD, navigation and footer.

## Audit findings and results (390px wide)

| Page | Height before | Height after | Words before | Words after |
|---|---|---|---|---|
| Home | 12,302px | 6,883px | 726 | not recounted after the later cut |
| Platform | 9,823px | 5,923px | 749 | not recounted after the later cut |
| Technology | 8,812px | 4,908px | 645 | not recounted after the later cut |
| Solutions | 5,967px | about 2,920px | 187 | 137 |
| Industries | 6,245px | 2,391px | 288 | 61 |
| About | 4,668px | 3,169px | 280 | 158 |

Main problems found: long text lists, one illustrated section on the homepage, scene pictures with an empty lower third, a demo form placed below its explanation, a footer of about 1,500px, a menu that always covered the screen, and scroll reveals that left tall sections blank for too long.

## From text to illustration

- **Hero:** short headline and line, two actions, and a bottle whose QR code is scanned by a phone. The scan plays once and rests on the result.
- **What Suremark does:** three separate scenes for identity, authentication and traceability.
- **One identity:** one picture of the same code at the maker, on the road and in the buyer's hand, captioned Made, Delivered, Verified. An earlier eight-stage version was removed because it showed too much of the internal process.
- **How it works:** removed from the phone layout for the same reason. It stays on the wide layout.
- **Capabilities:** six illustrated tiles, also used on Solutions.
- **Product origin:** a pack whose code leads to "Made by Your company". Used on Technology only; removed from the phone homepage and Platform page on request.
- **Industries:** seven product drawings, also used on Industries and each industry page.
- **Why it matters:** a side-by-side comparison of a plain label and a Suremark identity.
- **Technology:** You, Suremark, Your customers. It replaced a three-layer platform diagram. **Trust:** four small drawings. **Closing band:** a pack, its route and its result.
- **Inner pages:** one-line introductions, and long lists that open on demand. The full text is still on the page.

## New assets

All drawings are original inline SVG in `src/components/illustrations/story.tsx`; there are no image files or new dependencies. Product names, batch numbers and QR patterns are illustrative, and the QR patterns do not encode anything.

## Navigation, footer and forms

- The menu is a panel sized to its content, with Sign in, Book a demo and Verify a product. Keyboard focus stays inside it, Escape closes it, and focus returns to the menu button.
- Book a demo appears in the header after the hero.
- Footer groups collapse on phones. The prototype disclaimer is always visible, with stronger contrast.
- The demo form now comes before the explanation.

## Checks

- No horizontal overflow at 320, 375, 390, 430, 768, 1024, 1280 or 1440px on the pages measured at each width.
- 40 internal links resolve. A demo request was submitted successfully against the local database.
- The page works without JavaScript, and reduced motion shows finished states immediately.
- Simulated slow 4G with a 4x slower processor, one run each: largest paint 2.3s (1.9s before), layout shift 0, transfer 345KB (295KB before).
- Automated tests: 87 of 88 pass. The one failure is the existing `tests/verify.test.ts` expectation.

## Copy decisions

- Phones say "Verified" for the code check. The wide journey reads "Genuine identity confirmed" instead of "Genuine product confirmed", because Suremark confirms a code, not the physical contents.

## Outstanding

- Tested in Chromium emulation only. Check on a real iPhone (Safari) and a mid-range Android phone before launch.
- The homepage sends both the phone and wide layouts, which accounts for most of the extra page weight.
- The installed Next.js 16.4.3 has moderate security advisories. `npm audit` lists 16.0.0 to 16.4.4 as affected.
- Sample packs, verification and report pages were not redesigned.
