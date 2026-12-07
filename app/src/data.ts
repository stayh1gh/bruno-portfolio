// Content for the 2026 motion redesign. Mirrors js/data.js (career, other work, links);
// the story copy and card one-liners come from the Figma file and are placeholders
// Bruno will rewrite.

/** Story text style: b = bold, h = highlighted (bold + marker), s = serif italic, a = accent colour, c = second accent colour. */
export type StoryStyle = 'b' | 'h' | 's' | 'a' | 'c'
/** `pause` holds the typing for that many milliseconds at that point. */
export type StorySeg = { t: string; s?: StoryStyle } | { br: true } | { pause: number }

/** The intro typed on the first screen: one paragraph that wraps naturally, typed at an even pace. */
export const STORY: StorySeg[] = [
  { t: 'Hi, I’m ' },
  { t: 'Bruno Paradas,', s: 'b' },
  { t: ' Design Engineer. I ' },
  { t: 'design, build, and ship', s: 'h' },
  { t: ' products and design\u00A0systems. Currently working at ' },
  { t: 'Buzzfeed', s: 'h' },
  { t: '.' },
]

/** Option F, first screen. The big line types each phrase, deletes it and types the next, in a loop. */
export const HERO = {
  name: 'Bruno Paradas',
  /** The one large line of the first screen cycles through these, starting with the name. */
  lines: ['bruno paradas', 'design engineer', 'product designer', 'design systems'],
  /** Bold parts (`b`) are the keywords, like the reference's Montserrat body. */
  blurb: [
    { t: '8+ years designing ' },
    { t: 'web and mobile products', b: true },
    { t: ' and the ' },
    { t: 'design systems', b: true },
    { t: ' behind them, and lately, ' },
    { t: 'AI-native workflows', b: true },
    { t: '.' },
  ] as { t: string; b?: boolean }[],
}

/**
 * Option F, "About": two short paragraphs in a narrow centred column (copy from Bruno's Figma,
 * node 153:1994). `quiet` phrases are shown in grey.
 */
export const ABOUT_F: { t: string; quiet?: boolean }[][] = [
  [
    { t: 'Tools change fast, but principles stay the same: I design things that feel clear, smooth and intuitive.\n' },
    { t: 'In the age of AI, code is cheap; deciding what to build isn’t. It’s not about speed, it’s about where your product should go.\n' },
    { t: 'I work across the whole process, from analyzing data and thinking about the user to sketching the idea, building the system and shipping the real thing.' },
  ],
]

/**
 * The statement between the intro and the projects. PLACEHOLDER copy: replace with Bruno's words.
 * `quiet` phrases are shown in grey.
 */
export const STATEMENT: { t: string; quiet?: boolean }[][] = [
  [
    { t: 'I work where design meets code: ' },
    { t: 'sketching the idea, building the system,', quiet: true },
    { t: ' and shipping the real thing, ' },
    { t: 'not just the mockup.', quiet: true },
  ],
  [
    { t: 'Tools change fast, so I care about what doesn’t: ' },
    { t: 'clear thinking, honest details,', quiet: true },
    { t: ' and interfaces that feel obvious the first time.' },
  ],
]

/** The About overlay's longer description, one paragraph per entry (Bruno's copy, 2026-12-02). */
export const ABOUT_LONG: string[] = [
  'I’m a Senior Product Designer and Design Engineer with 8+ years designing web and mobile products and the design systems behind them, across media, marketplaces, logistics, culture and gaming, taking them from research to production.',
  'I work as an AI-native designer-builder. I enjoy building agent workflows that take a feature from research to production. They speed up my process and cut out repetitive steps, giving me time to make better decisions, analyze data, work with stakeholders and decide what’s worth building next.',
  'I love working with design systems. I’ve built them before and after AI, and today I design them for two audiences: the people who use them and the agents that build with them.',
]

/** The long version of the story, saved for the About overlay. */
export const STORY_LONG: StorySeg[] = [
  { t: 'Hi, I’m ' },
  { t: 'Bruno Paradas,', s: 'b' },
  { t: ' a Design Engineer from ' },
  { t: 'Brazil.', s: 's' },
  { br: true },
  { t: 'For eight years, I’ve built ' },
  { t: 'mobile', s: 'a' },
  { t: ' and ' },
  { t: 'web', s: 'a' },
  { t: ' apps for ' },
  { t: 'B2C', s: 'c' },
  { br: true },
  { t: 'and ' },
  { t: 'B2B', s: 'c' },
  { t: ', built ' },
  { t: 'design systems and led multidisciplinary teams.', s: 's' },
  { br: true },
  { t: 'These days, I ' },
  { t: 'design, build and ship', s: 'a' },
  { t: ' web products.' },
  { br: true },
  { t: 'Currently working at ' },
  { t: 'Buzzfeed', s: 'a' },
  { t: ', but previously' },
  { br: true },
  { t: 'Walmart', s: 'c' },
  { t: ', ' },
  { t: 'frete.com', s: 'c' },
  { t: ', ' },
  { t: 'Loadsmart', s: 'c' },
  { t: ' and ' },
  { t: 'Jusbrasil', s: 'c' },
  { t: '.' },
]

export type Media =
  | { kind: 'video'; mp4: string; webm: string; poster: string }
  | { kind: 'image'; src: string; position?: string; bg?: string; fit?: 'contain' }
  | { kind: 'chomp' }
  /** No cover yet: a plain panel that says "Coming soon". */
  | { kind: 'soon' }

export type Project = {
  slug: string
  line: string
  client: string
  /** Two-letter company mark shown in the card footer. */
  mark: string
  tags: string[]
  media: Media
  href?: string
  /** Shown on the project card in Option F. */
  year?: string
}

export const PROJECTS: Project[] = [
  {
    slug: 'reflections',
    year: '2026',
    line: 'Building a design system AI agents can read',
    client: 'Reflections',
    mark: 'RF',
    tags: ['Design systems', 'AI', 'Front-end'],
    media: {
      kind: 'video',
      // A slow scroll down the real homepage, pausing at each section; plays on hover. Made in
      // portfolio-videos (Remotion), composition "ReflectionsHome". The Studio video is in the case study.
      mp4: '/images/cards/reflections-home.mp4',
      webm: '/images/cards/reflections-home.webm',
      poster: '/images/cards/reflections-home-poster.jpg',
    },
    href: '?project=reflections',
  },
  {
    slug: 'chomp',
    year: '2026',
    line: 'Designing an agent workflow from Figma to PR',
    client: 'Chomp',
    mark: 'CH',
    tags: ['AI', 'Tools', 'Design'],
    media: {
      kind: 'video',
      // The logo, then the real board: a task is created, the agent asks two questions, and its
      // designs land in Figma. Plays on hover. Made in portfolio-videos (Remotion), composition "Chomp".
      mp4: '/images/cards/chomp.mp4',
      webm: '/images/cards/chomp.webm',
      poster: '/images/cards/chomp-poster.jpg',
    },
  },
  {
    slug: 'gameplaywiz',
    year: '2026',
    line: 'Matching new players with pro reviewers',
    client: 'GameplayWiz',
    mark: 'GW',
    tags: ['UX/UI', 'Product'],
    media: {
      kind: 'video',
      // The real app on Bruno's player account in a plain window, zooming in on each moment inside it:
      // watch a Wizzy's review of his game, the AI Analysis, the leaderboard; then the logo. Plays on hover.
      // Made in portfolio-videos (Remotion), composition "GameplayWiz".
      mp4: '/images/cards/gameplaywiz.mp4',
      webm: '/images/cards/gameplaywiz.webm',
      poster: '/images/cards/gameplaywiz-poster.jpg',
    },
  },
  // The next three have written case studies on the live site (js/data.js at the repo root).
  // Headlines here are Claude's wording from that copy: Bruno to review.
  {
    slug: 'smartify',
    year: '2022',
    line: 'Redesigning a museum app from scratch',
    client: 'Smartify',
    mark: 'SM',
    tags: ['UX/UI', 'Mobile'],
    media: {
      kind: 'video',
      // The app's screens from Bruno's Figma files on a phone: scroll Home, tap Explore, scroll to Trending
      // Artists, open an artist; a camera zooms in on each moment; then the logo. Plays on hover.
      // Made in portfolio-videos (Remotion), composition "Smartify".
      mp4: '/images/cards/smartify.mp4',
      webm: '/images/cards/smartify.webm',
      poster: '/images/cards/smartify-poster.jpg',
    },
  },
  {
    slug: 'frete-com',
    year: '2021',
    line: 'Leading a new visual identity and design system',
    client: 'Frete.com',
    mark: 'FR',
    tags: ['Design systems', 'Web'],
    media: { kind: 'image', src: '/images/cards/frete.webp' },
    href: '?project=frete-com',
  },
  {
    slug: 'jusbrasil',
    year: '2020',
    line: 'Making legal information accessible on mobile',
    client: 'Jusbrasil',
    mark: 'JB',
    tags: ['UX research', 'Mobile'],
    media: { kind: 'image', src: '/images/cards/jusbrasil.webp', position: 'center bottom', bg: '#2680d9', fit: 'contain' },
    href: '?project=jusbrasil',
  },
  {
    slug: 'buzzfeed-campaign',
    line: 'Turning campaign setup into one guided flow',
    client: 'BuzzFeed',
    mark: 'BF',
    tags: ['UX/UI', 'Design'],
    media: { kind: 'image', src: '/images/other/buzzfeed-campaign.webp', position: 'center top', bg: '#f2f5f9' },
  },
  {
    slug: 'buzzfeed-quiz',
    line: 'Rethinking how quizzes get played',
    client: 'BuzzFeed',
    mark: 'BF',
    tags: ['Interaction', 'UX/UI'],
    media: { kind: 'image', src: '/images/other/buzzfeed-quiz.webp' },
  },
  {
    slug: 'walmart-proseller',
    line: 'Giving pro sellers a clearer dashboard',
    client: 'Walmart Marketplace',
    mark: 'WM',
    tags: ['UX/UI', 'Data'],
    media: { kind: 'image', src: '/images/other/walmart-proseller.webp', position: 'center top' },
  },
]

/**
 * What the Featured Work section lists: the projects that have a written case study, plus the ones
 * marked "Coming soon" (no case study yet).
 * The rest stay in `PROJECTS` and can come back here once their case studies are written.
 */
const SOON = ['chomp', 'gameplaywiz', 'smartify']
export const FEATURED = PROJECTS.filter((p) => p.href || SOON.includes(p.slug))

/** Work that doesn't get a card: shown in the "Other work" overlay. */
export const OTHER_WORK = [
  { title: 'Pugs rewards dashboard', src: '/images/other/pugs-rewards.webp' },
  { title: 'Nike Air Force app', src: '/images/other/nike-airforce.webp' },
  { title: 'Tribe onboarding', src: '/images/other/tribe-onboarding.webp' },
  { title: 'Music app', src: '/images/other/music-app.webp' },
  { title: 'Mentorsclub app', src: '/images/other/mentorsclub.webp' },
  { title: 'ChildFund donations', src: '/images/other/childfund.webp' },
]

/** The Designs overlay's grid (after shaahid.in/designs): screens and explorations, in this order. */
export const DESIGNS = [
  { title: 'BuzzFeed · Campaign builder', src: '/images/other/buzzfeed-campaign.webp' },
  { title: 'Walmart Marketplace · Pro Seller', src: '/images/other/walmart-proseller.webp' },
  { title: 'BuzzFeed · Quiz player', src: '/images/other/buzzfeed-quiz.webp' },
  ...OTHER_WORK,
]

export type Job = {
  company: string
  role: string
  location: string
  period: string
  /** Not shown in the Option F About overlay. */
  logo?: string
  /** SVG logos are single-colour marks: render them as a mask in the text colour. */
  mask?: boolean
  summary?: string
}

// Each job's summary opens in the About overlay as its row scrolls into view.
export const CAREER: Job[] = [
  {
    company: 'BuzzFeed',
    role: 'Senior Product Designer',
    location: 'Remote (US)',
    period: '2024 — now',
    logo: '/images/logos/buzzfeed.png',
    summary:
      'Remote for New York. I design across BuzzFeed’s brands, covering mobile apps, web experiences, games and internal tools, from research to production.',
  },
  {
    company: 'Katapult Labs',
    role: 'Design Engineer, freelance',
    location: 'Remote (US)',
    period: '2025 — now',
    summary:
      'Remote for US clients. As a designer-engineer, I designed and built an AI-native platform that lets talent decide what brands can generate with their likeness.',
  },
  {
    company: 'Walmart Marketplace',
    role: 'Senior Product Designer, contractor',
    location: 'Remote (Arkansas)',
    period: '2024 — 2025',
    logo: '/images/logos/walmart.svg',
    mask: true,
    summary: 'Remote for Arkansas. I designed B2B tools for Walmart Marketplace sellers, turning complex problems into simple experiences.',
  },
  {
    company: 'MillionPugs',
    role: 'Senior Product Designer',
    location: 'Remote (Warsaw, Poland)',
    period: '2023 — 2024',
    logo: '/images/logos/millionpugs.svg',
    mask: true,
    summary:
      'Remote for Warsaw, Poland. As the solo designer, I owned the whole design process from research to implementation, plus the design system, and designed and maintained the brand assets.',
  },
  {
    company: 'Tribe',
    role: 'Head of Design',
    location: 'Remote (US)',
    period: '2022 — 2023',
    logo: '/images/logos/tribe.png',
    summary:
      'Remote for the US. I led the design work and a team of three designers, from developing insights to defining and prioritizing opportunity areas and designing concepts.',
  },
  {
    company: 'Smartify',
    role: 'Product Designer, freelance',
    location: 'Remote (London, UK)',
    period: '2022',
    logo: '/images/logos/smartify.svg',
    mask: true,
    summary:
      'Remote for London, UK. As a freelancer at Smartify, I co-designed the new mobile app and led the design system for an app that makes museums accessible worldwide.',
  },
  {
    company: 'frete.com',
    role: 'Design System Manager',
    location: 'Remote (BR)',
    period: '2021 — 2022',
    logo: '/images/logos/frete.png',
    summary:
      'Remote for Brazil. I led the design system team at frete.com, a logistics platform that simplifies freight transportation in Latin America, connecting shippers and truckers more securely and at lower cost.',
  },
  {
    company: 'Loadsmart',
    role: 'Product Designer',
    location: 'Remote (Chicago)',
    period: '2021',
    logo: '/images/logos/loadsmart.png',
    summary: 'Remote for Chicago. At Loadsmart, I owned the design of the new carrier mobile app and helped evolve Miranda, the company’s design system.',
  },
  {
    company: 'Jusbrasil',
    role: 'Product Designer',
    location: 'Brazil',
    period: '2018 — 2021',
    summary:
      'At Jusbrasil, Brazil’s largest legal platform, I led the design system and designed a new mobile app from scratch, helping millions of people access public legal information.',
  },
]

export const CONTACT_EMAIL = 'bruno.paradas1@gmail.com'
export const LINKS = {
  linkedin: 'https://www.linkedin.com/in/bruno-paradas/',
  resume: 'https://drive.google.com/file/d/1_jvlr_YOTFDPQTf-2tNrS-aIUrNa7sUW/view?usp=sharing',
  dribbble: 'https://dribbble.com/bruno_paradas',
}
