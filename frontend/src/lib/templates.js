// Starter templates. They only pre-fill the form's wording; budget is deliberately left blank
// because the app never invents prices.
export const TEMPLATES = [
  {
    id: "website",
    icon: "globe",
    name: "Business website",
    category: "Web",
    blurb: "Marketing site with CMS, SEO basics and a contact flow.",
    description:
      "A fast, responsive marketing website for a small or mid-sized business. Good for agencies and freelancers who respond to \"we need a new site\" leads every week.",
    project_title: "Business Website Design & Development",
    requirements:
      "Responsive marketing website (home, about, services, contact)\nContent management system so the client can edit pages\nSEO basics: meta tags, sitemap, page speed\nContact form with email notifications\nAnalytics and cookie banner setup",
    timeline_weeks: 6,
    technology_preferences: "React, Next.js, Headless CMS",
    tone: "professional",
    length: "standard",
    tips: ["Ask for existing brand assets before starting.", "Confirm who writes the page copy.", "Agree on how many revision rounds are included."],
  },
  {
    id: "ecommerce",
    icon: "cart",
    name: "E-commerce store",
    category: "Web",
    blurb: "Catalog, checkout, payments and an admin panel.",
    description:
      "An online store with product catalog, cart, secure payments and an admin area for orders and inventory.",
    project_title: "E-commerce Website Build",
    requirements:
      "Product catalog with categories, search and filters\nUser accounts and order history\nCart and secure checkout with online payments\nAdmin panel to manage products, orders and inventory\nTransactional emails (order confirmation, shipping)",
    timeline_weeks: 10,
    technology_preferences: "React, FastAPI, PostgreSQL, Stripe",
    tone: "persuasive",
    length: "detailed",
    tips: ["Clarify payment providers and currencies up front.", "List the shipping regions you will support.", "Decide who migrates existing products."],
  },
  {
    id: "mobile",
    icon: "phone",
    name: "Mobile app",
    category: "App",
    blurb: "iOS and Android app with a backend API.",
    description:
      "A cross-platform mobile application with user accounts, core features and a supporting backend.",
    project_title: "Mobile App Development (iOS & Android)",
    requirements:
      "Cross-platform app for iOS and Android\nUser sign-up, login and profile\nCore feature set agreed in discovery workshop\nPush notifications\nBackend API and admin dashboard\nApp store submission support",
    timeline_weeks: 12,
    technology_preferences: "React Native, Node.js, PostgreSQL",
    tone: "professional",
    length: "detailed",
    tips: ["Mention app-store fees are paid by the client.", "Define what happens after launch (support period).", "Be explicit about supported OS versions."],
  },
  {
    id: "branding",
    icon: "brush",
    name: "Brand identity",
    category: "Design",
    blurb: "Logo, palette, type system and brand guidelines.",
    description:
      "A complete visual identity package: logo suite, colour palette, typography and a short brand guidelines document.",
    project_title: "Brand Identity Design",
    requirements:
      "Logo concepts and a final logo suite\nColour palette and typography system\nBusiness card and social media templates\nBrand guidelines document (PDF)",
    timeline_weeks: 4,
    technology_preferences: "Figma, Adobe Illustrator",
    tone: "friendly",
    length: "standard",
    tips: ["State how many concepts and revisions are included.", "Clarify who owns the final artwork.", "Ask for competitors the client likes and dislikes."],
  },
  {
    id: "seo",
    icon: "trend",
    name: "SEO & marketing",
    category: "Marketing",
    blurb: "Audit, on-page fixes and a monthly content plan.",
    description:
      "A three-month search-engine optimisation engagement: technical audit, on-page improvements and content planning.",
    project_title: "SEO & Content Marketing Retainer",
    requirements:
      "Technical SEO audit of the existing website\nKeyword research and competitor analysis\nOn-page optimisation of priority pages\nMonthly content calendar and article briefs\nMonthly performance report",
    timeline_weeks: 12,
    technology_preferences: "Google Search Console, GA4",
    tone: "persuasive",
    length: "standard",
    tips: ["Never promise rankings, promise activities.", "Agree on reporting cadence.", "Confirm access to analytics and CMS."],
  },
  {
    id: "software",
    icon: "code",
    name: "Custom software / API",
    category: "Engineering",
    blurb: "Internal tool, dashboard or integration project.",
    description:
      "Bespoke business software: an internal tool, dashboard or integration between existing systems.",
    project_title: "Custom Business Software Development",
    requirements:
      "Discovery and requirements workshop\nWeb application with role-based access\nIntegration with the client's existing systems via API\nReporting dashboard\nDeployment, documentation and handover training",
    timeline_weeks: 10,
    technology_preferences: "React, FastAPI, PostgreSQL, Docker",
    tone: "formal",
    length: "detailed",
    tips: ["Document assumptions about third-party APIs.", "Separate discovery from build if scope is fuzzy.", "Agree on hosting and who pays for it."],
  },
];

export const getTemplate = (id) => TEMPLATES.find((t) => t.id === id);
