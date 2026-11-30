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

/** Option F, first screen. */
export const HERO = {
  name: 'Bruno Paradas',
  role: 'Design Engineer',
  blurb: 'I design, build and ship products and design systems. Currently at BuzzFeed, remote from Brazil.',
}

/**
 * Option F, "About". DRAFT copy written by Claude from Bruno's own story text: Bruno to rewrite.
 * `lead` is the big statement, `body` the paragraph under it, `ways` the "How I work" rows.
 */
export const ABOUT_F = {
  lead: 'I work where design meets code. I sketch the idea, build the system and ship the real thing, not just the mockup.',
  body: 'Eight years designing mobile and web products, B2C and B2B, building design systems and leading teams at BuzzFeed, Walmart, frete.com, Loadsmart and Jusbrasil. These days I design, build and ship web products myself, with AI agents as part of the team.',
  ways: [
    { title: 'Start in the real material', text: 'I prototype in code early, so what gets reviewed is what ships.' },
    { title: 'Systems before screens', text: 'Tokens, components and rules first. Screens come out consistent, and fast.' },
    { title: 'AI as a teammate', text: 'I build with agents every day, and I design systems they can read.' },
    { title: 'Ship, then sharpen', text: 'Small releases, real feedback, steady polish.' },
  ],
}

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

export type Project = {
  slug: string
  line: string
  client: string
  /** Two-letter company mark shown in the card footer. */
  mark: string
  tags: string[]
  media: Media
  href?: string
}

export const PROJECTS: Project[] = [
  {
    slug: 'reflections',
    line: 'Building a design system AI agents can read',
    client: 'Reflections',
    mark: 'RF',
    tags: ['Design systems', 'AI', 'Front-end'],
    media: {
      kind: 'video',
      mp4: '/images/cards/walkthrough.mp4',
      webm: '/images/cards/walkthrough.webm',
      poster: '/images/cards/walkthrough-poster.jpg',
    },
    href: '/project.html?project=reflections',
  },
  {
    slug: 'chomp',
    line: 'Designing an agent workflow from Figma to PR',
    client: 'Chomp',
    mark: 'CH',
    tags: ['AI', 'Tools', 'Design'],
    media: { kind: 'chomp' },
  },
  {
    slug: 'gameplaywiz',
    line: 'Matching new players with pro reviewers',
    client: 'GameplayWiz',
    mark: 'GW',
    tags: ['UX/UI', 'Product'],
    media: { kind: 'image', src: '/images/cards/gameplaywiz.webp' },
    href: '/project.html?project=gameplaywiz',
  },
  // The next three have written case studies on the live site (js/data.js at the repo root).
  // Headlines here are Claude's wording from that copy: Bruno to review.
  {
    slug: 'smartify',
    line: 'Redesigning a museum app from scratch',
    client: 'Smartify',
    mark: 'SM',
    tags: ['UX/UI', 'Mobile'],
    media: { kind: 'image', src: '/images/cards/smartify.webp', position: 'center top', bg: '#f4d06b' },
    href: '/project.html?project=smartify',
  },
  {
    slug: 'frete-com',
    line: 'Leading a new visual identity and design system',
    client: 'Frete.com',
    mark: 'FR',
    tags: ['Design systems', 'Web'],
    media: { kind: 'image', src: '/images/cards/frete.webp' },
    href: '/project.html?project=frete-com',
  },
  {
    slug: 'jusbrasil',
    line: 'Making legal information accessible on mobile',
    client: 'Jusbrasil',
    mark: 'JB',
    tags: ['UX research', 'Mobile'],
    media: { kind: 'image', src: '/images/cards/jusbrasil.webp', position: 'center bottom', bg: '#2680d9', fit: 'contain' },
    href: '/project.html?project=jusbrasil',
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
 * What the Featured Work section lists: the projects that have a written case study, plus Chomp.
 * The rest stay in `PROJECTS` and can come back here once their case studies are written.
 */
export const FEATURED = PROJECTS.filter((p) => p.href || p.slug === 'chomp')

/** Work that doesn't get a card: shown in the "Other work" overlay. */
export const OTHER_WORK = [
  { title: 'Pugs rewards dashboard', src: '/images/other/pugs-rewards.webp' },
  { title: 'Nike Air Force app', src: '/images/other/nike-airforce.webp' },
  { title: 'Tribe onboarding', src: '/images/other/tribe-onboarding.webp' },
  { title: 'Music app', src: '/images/other/music-app.webp' },
  { title: 'Mentorsclub app', src: '/images/other/mentorsclub.webp' },
  { title: 'ChildFund donations', src: '/images/other/childfund.webp' },
]

export type Job = {
  company: string
  role: string
  location: string
  period: string
  logo: string
  /** SVG logos are single-colour marks: render them as a mask in the text colour. */
  mask?: boolean
  summary?: string
}

export const CAREER: Job[] = [
  {
    company: 'BuzzFeed',
    role: 'Product Designer',
    location: 'Remote (US)',
    period: '2024 — Present',
    logo: '/images/logos/buzzfeed.png',
    summary:
      'Designing the tools BuzzFeed’s teams use to build quizzes and campaigns. Shipped an AI-assisted campaign builder from Figma to production.',
  },
  { company: 'Walmart Marketplace', role: 'Product Designer', location: 'Remote (US)', period: '2024 — 2025', logo: '/images/logos/walmart.svg', mask: true },
  { company: 'MillionPugs', role: 'Product Designer', location: 'Remote (PL)', period: '2023 — 2024', logo: '/images/logos/millionpugs.svg', mask: true },
  { company: 'Tribe', role: 'Product Designer', location: 'Remote (US)', period: '2022 — 2023', logo: '/images/logos/tribe.png' },
  { company: 'Smartify', role: 'Product Designer (Contract)', location: 'Remote (UK)', period: '2022', logo: '/images/logos/smartify.svg', mask: true },
  { company: 'frete.com', role: 'Design System Manager', location: 'Remote (BR)', period: '2021 — 2022', logo: '/images/logos/frete.png' },
  { company: 'Loadsmart', role: 'Product Designer', location: 'Remote (US)', period: '2021', logo: '/images/logos/loadsmart.png' },
]

export const CONTACT_EMAIL = 'bruno.paradas1@gmail.com'
export const LINKS = {
  linkedin: 'https://www.linkedin.com/in/bruno-paradas/',
  resume: '/resume.pdf',
}
