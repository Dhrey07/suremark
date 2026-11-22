/**
 * Public website content. Every claim here describes a capability implemented in Truora.
 * No customer names, testimonials, certifications or statistics are invented.
 */

export type Solution = {
  slug: string;
  name: string;
  short: string;
  headline: string;
  intro: string;
  problem: { title: string; body: string };
  approach: { title: string; body: string }[];
  gains: string[];
  inPlatform: string[];
  scene: SceneKey;
};

export type SceneKey = "factory" | "conveyor" | "warehouse" | "truck" | "retail" | "phone" | "farm" | "pharmacy" | "cosmetics" | "industrial" | "pallet";

export const SOLUTIONS: Solution[] = [
  {
    slug: "product-authentication",
    name: "Product authentication",
    short: "Let consumers and businesses confirm a product was genuinely issued and released.",
    headline: "Know whether a product is genuine, at the moment it matters.",
    intro:
      "A buyer standing in a shop has no reliable way to tell a genuine pack from a convincing copy. Truora gives each unit an identity that anyone can check, by scanning its QR code, typing its 16-digit code, or dialling a short code on a basic phone.",
    problem: {
      title: "Packaging alone cannot prove authenticity",
      body: "Labels, holograms and print quality can all be imitated. When a counterfeit reaches a customer, the brand usually learns about it late, if at all, and the customer is left to judge by eye.",
    },
    approach: [
      { title: "A verifiable identity on every unit", body: "Each unit carries a secure QR credential and a numeric fallback code, both registered to that single unit, its batch and its manufacturer." },
      { title: "One answer on every channel", body: "QR scans, web code entry and USSD all use the same verification checks, so a consumer gets a consistent result however they check." },
      { title: "Results that reflect reality", body: "A check reports whether the identity was issued and released, and also warns about recalls, expiry, units that never left the factory and codes that look copied." },
      { title: "Honest by design", body: "A verified identity confirms the code was issued and released. Truora says so plainly and never presents it as a statement about quality or regulatory approval." },
    ],
    gains: ["A simple check customers can trust", "Earlier warning when copied or unreleased codes appear in the market", "Fewer support enquiries about whether a product is real"],
    inPlatform: ["Public verification page and QR landing", "USSD checks for phones without data", "Private reporting of suspected fakes"],
    scene: "phone",
  },
  {
    slug: "serialization",
    name: "Serialization",
    short: "Assign a unique, permanent digital identity to every unit and carton.",
    headline: "One unit, one identity. Issued under control.",
    intro:
      "Serialization gives every physical unit its own identity, connected to the carton it travels in, the batch it was produced in and the manufacturer that issued it. In Truora, identities are generated only after an independent approval.",
    problem: {
      title: "Batch-level labels hide what happens to individual units",
      body: "When thousands of units share one code, a single copied label can stand in for any of them. Without unit-level identities there is no way to tell one genuine pack from another, or to know which ones were ever released.",
    },
    approach: [
      { title: "Planned against approved packaging", body: "Production plans a batch against a fixed packaging version, so the number of cartons and units is known before anything is printed." },
      { title: "Requested by one person, approved by another", body: "Identity generation requires a request and a separate approval. The person who asks can never approve the same request." },
      { title: "Carton and unit hierarchy", body: "Carton identities are distinct from consumer-facing unit identities, and every unit records the carton it belongs to." },
      { title: "Never reused", body: "Identities are permanent. Damaged or unused labels are retired, not reissued." },
    ],
    gains: ["A complete, reconcilable record of every identity issued", "Clear accountability for who requested and approved each allocation", "Labels that can be printed and exported directly from persisted records"],
    inPlatform: ["Production planning and identity requests", "Maker-checker approvals", "Label PDFs and CSV exports"],
    scene: "conveyor",
  },
  {
    slug: "traceability",
    name: "Supply chain traceability",
    short: "Follow each identity through its lifecycle and see where products are checked.",
    headline: "Every journey leaves a trace. Make it visible.",
    intro:
      "From the production line to the moment a buyer checks a pack, Truora records the events that matter: issuance, printing, quality release, recall and every consumer verification, with coarse location at state level.",
    problem: {
      title: "Most brands lose sight of products at the factory gate",
      body: "Once goods leave the warehouse, manufacturers rarely know where they end up. Diversion into unapproved markets and the resale of expired or recalled stock go unnoticed.",
    },
    approach: [
      { title: "A lifecycle for every unit", body: "Units move through reserved, printed, quality pending, active, retired and recalled states, and every transition is recorded." },
      { title: "Verification activity as a signal", body: "Each consumer check records its outcome, channel and approximate region, building a picture of where products are actually being bought." },
      { title: "Patterns, not guesses", body: "When one code is checked in two states minutes apart, Truora opens a case for the manufacturer to investigate." },
    ],
    gains: ["Visibility of where products are verified", "Evidence for investigating diversion", "A unit-level history to support recalls"],
    inPlatform: ["Unit verification history", "Verification activity dashboards", "Suspicious activity cases"],
    scene: "truck",
  },
  {
    slug: "brand-protection",
    name: "Brand protection",
    short: "Surface forged, copied and unreleased identities as cases for your team.",
    headline: "Find out about counterfeits before your customers do.",
    intro:
      "Truora treats unusual verification activity as evidence. Forged codes, copied identities and labels that never left the factory become cases your compliance team can review, investigate and close.",
    problem: {
      title: "Counterfeit activity is usually invisible to brands",
      body: "Fakes are discovered through complaints, if they are discovered at all. By then the damage to customers and reputation has already been done.",
    },
    approach: [
      { title: "Copied-code detection", body: "Impossible travel between checks, many devices checking one code and repeated checks on flagged identities raise a case automatically." },
      { title: "Unreleased labels in the market", body: "If a label that was voided or rejected on the line is ever checked by a consumer, Truora raises a high-severity alert." },
      { title: "Private consumer reports", body: "Anyone can report a product that looks wrong without sharing their name or phone number. Reports are routed to the manufacturer." },
      { title: "Evidence, not verdicts", body: "A signal opens a case for people to investigate. Operational failures never label a product as fake." },
    ],
    gains: ["Earlier visibility of counterfeit activity", "A structured way to investigate and close cases", "A direct line from concerned buyers to your compliance team"],
    inPlatform: ["Suspicious activity cases", "Consumer reports", "Recalls with two-person approval"],
    scene: "retail",
  },
  {
    slug: "batch-management",
    name: "Batch management",
    short: "Plan, print, reconcile and release production batches with full accountability.",
    headline: "From planned batch to released stock, with every step accounted for.",
    intro:
      "A batch in Truora is more than a lot number. It is a controlled workflow: planned against approved packaging, issued identities after approval, printed on an assigned line, reconciled against a physical count and released by quality assurance.",
    problem: {
      title: "Release decisions are often made without a reconciled count",
      body: "When printed, rejected and unused labels are not reconciled, nobody can say with certainty which identities reached the market, and which should never be seen.",
    },
    approach: [
      { title: "A clear batch lifecycle", body: "Draft, identities issued, printed, reconciled and released, each with its owner and timestamp." },
      { title: "Line-level print jobs", body: "Print jobs belong to a production line, and only operators assigned to that line can run them." },
      { title: "Balanced reconciliation", body: "Issued identities must equal printed, rejected and voided labels before a batch can move to quality review." },
      { title: "Independent release", body: "The person who created the batch, requested its identities or reported its production cannot be the one to release it." },
    ],
    gains: ["Confidence that only released units can verify as genuine", "A complete batch record for audits and recalls", "Clear handovers between production, quality and compliance"],
    inPlatform: ["Batch workspace with lifecycle timeline", "Printing and reconciliation", "Quality release and recalls"],
    scene: "warehouse",
  },
  {
    slug: "digital-product-records",
    name: "Digital product records",
    short: "Keep structured product, packaging and batch information connected to every identity.",
    headline: "Product information that travels with the product.",
    intro:
      "Every identity in Truora points back to a structured record: the product family and variant, packaging configuration, regulatory reference, batch, manufacturing and expiry dates. That record is what a consumer sees when they verify.",
    problem: {
      title: "Product information is scattered across systems",
      body: "Batch, expiry, recall and registration details often live in different places, and rarely reach the point of sale in a form buyers can use.",
    },
    approach: [
      { title: "Products, families and variants", body: "Register product families and sellable variants with permanent product codes that are never reused." },
      { title: "Versioned packaging", body: "Packaging changes create a new version, while existing batches keep the configuration they were produced with." },
      { title: "Batch snapshots", body: "Each batch records its product, packaging, dates, site and line, so its identities always describe what was actually made." },
    ],
    gains: ["One source of truth for product and batch details", "Consistent information shown to consumers on every channel", "A permanent record that supports audits"],
    inPlatform: ["Product catalog with versioned packaging", "Batch records", "Consumer verification results"],
    scene: "pallet",
  },
];

export type Industry = {
  slug: string;
  name: string;
  short: string;
  headline: string;
  intro: string;
  challenges: { title: string; body: string }[];
  howTruoraHelps: string[];
  products: string;
  scene: SceneKey;
};

export const INDUSTRIES: Industry[] = [
  {
    slug: "pharmaceuticals",
    name: "Pharmaceuticals and healthcare",
    short: "Help patients and pharmacists confirm a pack was issued, released and is not recalled.",
    headline: "Confidence for the people who dispense and take medicines.",
    intro: "Falsified and substandard medicines move through informal channels where packaging is easy to imitate. Unit-level identities let a pharmacist or patient check a pack in seconds, and let the manufacturer see where its codes are being checked.",
    challenges: [
      { title: "Imitation packaging", body: "Counterfeit packs can look identical to genuine ones, especially in informal retail." },
      { title: "Recalls that never reach the shelf", body: "When a batch is recalled, pharmacies and patients need to know immediately, wherever the pack is." },
      { title: "Expired stock in circulation", body: "Expired medicines are resold when buyers cannot easily check dates against a trusted record." },
    ],
    howTruoraHelps: ["Unit identities bound to batch, expiry and registration reference", "Recall warnings on every channel as soon as a recall is approved", "Alerts when a code is checked in two places it cannot physically be"],
    products: "Tablets, capsules, syrups and medical consumables",
    scene: "pharmacy",
  },
  {
    slug: "food-and-beverage",
    name: "Food and beverages",
    short: "Give every bottle and pack a verifiable origin, from the line to the shelf.",
    headline: "From production line to shelf, a record you can stand behind.",
    intro: "High-volume food and drink products are refilled, relabelled and diverted. Carton and unit identities, printed on the line and counted before release, make it clear which products genuinely left the factory.",
    challenges: [
      { title: "Refilled and relabelled containers", body: "Genuine bottles and packaging are reused for counterfeit contents." },
      { title: "Diversion", body: "Stock intended for one market appears in another, outside approved distribution." },
      { title: "Expiry and recall visibility", body: "Consumers rarely have a reliable way to check whether a product is past its date or recalled." },
    ],
    howTruoraHelps: ["Carton and unit identities from the same approved production plan", "Label counts checked before anything is released", "Clear expiry and recall messages for consumers"],
    products: "Bottled drinks, packaged foods, dairy and spirits",
    scene: "conveyor",
  },
  {
    slug: "cosmetics",
    name: "Cosmetics and personal care",
    short: "Protect premium brands from look-alike products and give buyers a simple check.",
    headline: "Protect what you make, and the people who use it.",
    intro: "Counterfeit cosmetics can cause real harm and erode brand equity. A consumer-friendly check with no app and no account turns every customer into an early-warning signal.",
    challenges: [
      { title: "Look-alike products", body: "Premium brands are copied closely enough to deceive experienced buyers." },
      { title: "Grey-market resale", body: "Genuine products move through unauthorized sellers, where storage and authenticity are uncertain." },
    ],
    howTruoraHelps: ["Private reporting for products that look wrong", "Copied-code signals routed to the brand protection team", "A consistent verification experience in every market"],
    products: "Skincare, fragrance, haircare and personal care",
    scene: "cosmetics",
  },
  {
    slug: "consumer-goods",
    name: "Consumer packaged goods",
    short: "Know when products show up where they should not, without tracking consumers.",
    headline: "Visibility beyond the warehouse door.",
    intro: "Diversion and grey-market resale are hard to see. Coarse, privacy-preserving verification locations reveal where codes are being checked, without tracking individual consumers.",
    challenges: [
      { title: "Unauthorized distribution", body: "Products leak into channels and regions the manufacturer never approved." },
      { title: "Limited consumer connection", body: "Brands rarely hear directly from the people who buy their products." },
    ],
    howTruoraHelps: ["Verification activity by state and channel", "A clear separation between evidence and verdicts", "Exports and labels generated from persisted identity records"],
    products: "Household goods, personal care and packaged essentials",
    scene: "pallet",
  },
  {
    slug: "manufacturing",
    name: "Manufacturing",
    short: "Make serialization part of production, with the right people on the right line.",
    headline: "Serialization that fits the way your factory already works.",
    intro: "Truora models factories, production lines and operator assignments, so codes are requested, approved, printed and counted by the right people on the right line.",
    challenges: [
      { title: "Uncontrolled label printing", body: "When anyone can print labels, nobody can say which identities are legitimate." },
      { title: "Unclear accountability", body: "Production, quality and compliance decisions are hard to trace back to a person." },
    ],
    howTruoraHelps: ["Print jobs tied to each line, so labels are never printed twice", "Independent approval before codes are issued or released", "A complete history of every production step"],
    products: "Multi-site production of packaged goods",
    scene: "factory",
  },
  {
    slug: "agriculture",
    name: "Agricultural products",
    short: "Bring verification to the inputs farmers depend on, even without mobile data.",
    headline: "Genuine inputs, checked where they are bought.",
    intro: "Fake seed, fertilizer and crop protection products cost harvests. USSD verification works on any phone without mobile data, so checks are possible far from urban retail.",
    challenges: [
      { title: "Counterfeit inputs", body: "Fake or diluted products are sold through rural dealers where checking is difficult." },
      { title: "Limited connectivity", body: "Many buyers have basic phones and unreliable mobile data." },
    ],
    howTruoraHelps: ["USSD checks for basic phones", "The same verification outcome on every channel", "Batch-level expiry and recall messages"],
    products: "Seed, fertilizer and crop protection",
    scene: "farm",
  },
  {
    slug: "industrial",
    name: "Industrial goods",
    short: "Authenticate parts and consumables where failure is costly.",
    headline: "Authentic parts, verified at installation and service.",
    intro: "Counterfeit components and lubricants create safety and warranty exposure. Unit and carton identities support verification at installation, service or point of sale.",
    challenges: [
      { title: "Safety-critical counterfeits", body: "Fake parts and fluids can fail in service with serious consequences." },
      { title: "Warranty abuse", body: "Without unit identities, it is hard to confirm which items were genuinely supplied." },
    ],
    howTruoraHelps: ["Carton-to-unit relationships for packed goods", "Verification history on every unit record", "Role-based access for distribution and service teams"],
    products: "Parts, lubricants, filters and consumables",
    scene: "industrial",
  },
];

export type Article = {
  slug: string;
  title: string;
  category: string;
  summary: string;
  minutes: number;
  sections: { heading: string; paragraphs: string[] }[];
};

export const ARTICLE_CATEGORIES = ["Product authentication", "Supply chain traceability", "Counterfeit prevention", "Serialization", "Product identity", "Manufacturing operations"];

export const ARTICLES: Article[] = [
  {
    slug: "what-is-product-serialization",
    title: "What product serialization is, and why batch codes are not enough",
    category: "Serialization",
    summary: "Serialization gives every unit its own identity. Here is how it differs from batch coding and what it makes possible.",
    minutes: 6,
    sections: [
      { heading: "Batch codes describe a group", paragraphs: ["Most products carry a batch or lot number. It tells you which production run a unit came from, which is useful for recalls and quality investigations.", "But a batch code is shared by every unit in the batch. If one label is copied, the copy is indistinguishable from thousands of genuine units."] },
      { heading: "Serialization describes a single unit", paragraphs: ["Serialization assigns each unit its own identity. That identity is linked to the batch, the carton the unit was packed in and the manufacturer that issued it.", "Because each identity exists once, a system can tell whether it was issued, whether it was released, and whether it has been checked in places that do not make sense."] },
      { heading: "Control matters as much as uniqueness", paragraphs: ["Unique codes are only valuable if their issuance is controlled. In Truora, identities are generated only after one person requests them and another approves the request.", "Printed, rejected and unused labels are then reconciled before a batch can be released, so the set of identities that can verify as genuine is exactly the set that left the factory."] },
    ],
  },
  {
    slug: "how-qr-product-verification-works",
    title: "How QR product verification works, from scan to result",
    category: "Product authentication",
    summary: "What happens between a consumer scanning a code and seeing a result, explained without the jargon.",
    minutes: 5,
    sections: [
      { heading: "The code is a credential, not just a link", paragraphs: ["A QR code on a pack can simply open a website. A verification credential does more: it carries information that the platform can check before showing any product details.", "If the credential has been altered or forged, the check fails and nothing about the product is revealed."] },
      { heading: "The registry decides, not the code", paragraphs: ["Once a credential is accepted, the platform looks up the identity it refers to and checks its lifecycle. Was it released? Has its batch been recalled? Has it expired?", "Only then does the consumer see a result, along with the product, batch and expiry details recorded by the manufacturer."] },
      { heading: "Results are honest about their limits", paragraphs: ["A genuine identity shows that a code was issued and released. It cannot prove that a physical pack has not received a copied label, which is why repeated checks in unlikely places are treated as a signal worth investigating.", "That honesty is deliberate. A verification result is a statement about the identity, not about quality, safety or regulatory approval."] },
    ],
  },
  {
    slug: "counterfeit-signals-not-verdicts",
    title: "Counterfeit signals are evidence, not verdicts",
    category: "Counterfeit prevention",
    summary: "Why a good anti-counterfeit system raises cases for people to investigate instead of labelling products as fake.",
    minutes: 4,
    sections: [
      { heading: "Patterns that deserve attention", paragraphs: ["Some verification patterns are hard to explain innocently: the same code checked in two distant places within minutes, many different devices checking one code, or a label that was voided on the production line appearing in a shop."] },
      { heading: "Why automation should stop short of a verdict", paragraphs: ["A genuine pack can be checked several times by different people. A shared household phone can look like many devices. Treating every signal as proof of counterfeiting would mislead customers and damage trust in genuine products.", "Truora raises these patterns as cases, with the evidence attached, for the manufacturer's compliance team to review and close."] },
      { heading: "Failures should never accuse", paragraphs: ["If verification is temporarily unavailable, the right answer is to say so. A system outage should never be presented to a consumer as a counterfeit result."] },
    ],
  },
  {
    slug: "verification-without-mobile-data",
    title: "Product verification without mobile data",
    category: "Product authentication",
    summary: "Many buyers use basic phones or have unreliable data. Here is how verification can still reach them.",
    minutes: 4,
    sections: [
      { heading: "Not everyone can scan a QR code", paragraphs: ["Smartphone verification assumes a camera, a data connection and a browser. In many markets, a large share of buyers have none of these at the point of purchase."] },
      { heading: "A numeric fallback on every pack", paragraphs: ["Every unit in Truora carries a 16-digit code alongside its QR credential. The code can be typed on the web or entered through a USSD session on any phone, and it is checked against the same registry and lifecycle rules as a QR scan."] },
      { heading: "The same answer everywhere", paragraphs: ["Whichever channel a buyer uses, they should get the same outcome. Consistency is what makes a verification result trustworthy."] },
    ],
  },
  {
    slug: "product-family-batch-unit",
    title: "Product family, batch and unit: how product identity is structured",
    category: "Product identity",
    summary: "A practical guide to the hierarchy behind every verifiable product identity.",
    minutes: 5,
    sections: [
      { heading: "Family and variant", paragraphs: ["A product family groups related products under one brand. A variant is the sellable item, with its own permanent product code, packaging and regulatory reference."] },
      { heading: "Batch", paragraphs: ["A batch is a single production run of one variant, on one line, with its own manufacturing and expiry dates. It records the packaging version it was produced with, so later packaging changes never rewrite history."] },
      { heading: "Carton and unit", paragraphs: ["Each batch is packed into cartons, and each carton holds individual units. Carton identities support logistics; unit identities are what consumers verify. Every unit knows its carton, its batch and its manufacturer."] },
    ],
  },
  {
    slug: "accountable-production-workflows",
    title: "Building accountability into production workflows",
    category: "Manufacturing operations",
    summary: "How separation of duties and reconciliation make a production record trustworthy.",
    minutes: 5,
    sections: [
      { heading: "Separation of duties", paragraphs: ["Sensitive steps should never depend on a single person. Requesting identities and approving them, or creating a batch and releasing it, are deliberately split between different people."] },
      { heading: "Reconciliation before release", paragraphs: ["Before quality assurance can release a batch, the number of identities issued must match the labels printed, rejected and voided. If the numbers do not balance, nothing is activated."] },
      { heading: "An append-only history", paragraphs: ["Every decision, including refusals, is recorded with who made it and when. That history is what allows an organization to answer difficult questions months later."] },
    ],
  },
];

export const NAV = {
  solutions: SOLUTIONS.map((s) => ({ href: `/solutions/${s.slug}`, label: s.name, description: s.short })),
  industries: INDUSTRIES.map((i) => ({ href: `/industries/${i.slug}`, label: i.name })),
};
