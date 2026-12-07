import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { motion } from 'motion/react'
import { CONTACT_EMAIL, LINKS } from '@/data'

/**
 * Resume (`#resume`): Bruno's CV as sheets of A4 paper on a light grey desk, like a notebook page
 * lying on a table (Dec 7; Bruno's reference was a lined notebook sheet, "forget the lines"). The CV
 * is rebuilt in HTML from his PDF (a Chrome print of an HTML page: Helvetica, 643px text column on
 * a 794px page, 60px top margin), with the PDF's own page breaks, so it reads crisp and selectable;
 * on narrow screens the sheets scale down whole. The PDF itself is `/resume/Bruno-Paradas-CV.pdf`:
 * every link to `#resume` on the site downloads it.
 */

export const RESUME_PDF = '/resume/Bruno-Paradas-CV.pdf'

/** Saves the CV's PDF, as a download (not opened in a tab). */
export function downloadResume() {
  const a = document.createElement('a')
  a.href = RESUME_PDF
  a.download = 'Bruno Paradas CV.pdf'
  document.body.append(a)
  a.click()
  a.remove()
}

const PAGE_W = 794 // A4 at 96 dpi
const PAGE_H = 1123
const PAPER_FONT = "Helvetica, 'Helvetica Neue', Arial, sans-serif"
const EASE = [0.2, 0.7, 0.2, 1] as const

export function ResumePage({ nav, reduce }: { nav: ReactNode; reduce: boolean }) {
  const ref = useRef<HTMLDivElement>(null)
  const column = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    ref.current?.focus({ preventScroll: true })
    const el = column.current
    if (!el) return
    const ro = new ResizeObserver(() => setScale(Math.min(1, el.clientWidth / PAGE_W)))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const rise = (k: number) => ({
    initial: { opacity: 0, y: reduce ? 0 : 40 },
    animate: { opacity: 1, y: 0 },
    transition: { duration: reduce ? 0 : 1.1, delay: reduce ? 0 : 0.55 + k * 0.1, ease: EASE },
  })
  return (
    <motion.div
      ref={ref}
      tabIndex={-1}
      className="fixed inset-0 z-40 overflow-y-auto overscroll-contain bg-[#ececee] text-[#0c0f20] outline-none"
      exit={{ opacity: 1 }} // it goes behind the curtain, not before
      transition={{ duration: 0 }}
    >
      {nav}
      <div ref={column} className="mx-auto w-full max-w-[794px] px-0 max-[840px]:w-[calc(100%-32px)]">
        <h1 className="sr-only">Resume</h1>
        <div className="mt-[clamp(40px,8vh,88px)] flex flex-col gap-[clamp(16px,3vw,32px)] pb-[clamp(64px,12vh,128px)]">
          {PAGES.map((page, i) => (
            <motion.div key={i} {...rise(1 + i)} style={{ width: PAGE_W * scale, height: PAGE_H * scale }}>
              <Sheet scale={scale}>{page}</Sheet>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.div>
  )
}

/** One sheet of paper: white, a hair of an edge, lying on the desk with a soft shadow down to the left. */
function Sheet({ scale, children }: { scale: number; children: ReactNode }) {
  return (
    <div
      className="origin-top-left bg-white px-[75.5px] pt-[60px] shadow-[-10px_14px_32px_-14px_rgba(12,15,32,0.22),0_1px_2px_rgba(12,15,32,0.06),0_0_0_0.5px_rgba(12,15,32,0.06)]"
      style={{ width: PAGE_W, height: PAGE_H, transform: `scale(${scale})`, fontFamily: PAPER_FONT, color: '#444', fontSize: 14.66, lineHeight: 1.42 }}
    >
      {children}
    </div>
  )
}

/* The CV's parts, sized as in the PDF (CSS px). */

const Dot = () => <span className="font-normal text-[#bbb]"> · </span>

function Heading({ children, first }: { children: ReactNode; first?: boolean }) {
  return (
    <h2 className={`border-b border-[#111] pb-[6px] text-[14.66px] font-bold tracking-[0.04em] text-[#111] uppercase ${first ? 'mt-[26px]' : 'mt-[24px]'} mb-[13px]`}>
      {children}
    </h2>
  )
}

function Job({ title, company, dates, children }: { title: string; company: string; dates: string; children?: ReactNode }) {
  return (
    <div className="mt-[16px] first:mt-0">
      <h3 className="text-[16.66px] leading-[1.3] font-bold text-[#111]">
        {title}
        <Dot />
        {company}
      </h3>
      <div className="mt-[1px] text-[#888]">{dates}</div>
      {children && <Bullets>{children}</Bullets>}
    </div>
  )
}

function Bullets({ children, cont }: { children: ReactNode; cont?: boolean }) {
  return <ul className={`${cont ? '' : 'mt-[5px]'} flex list-disc flex-col gap-[2px] pl-[24px] marker:text-[10px] marker:text-[#444]`}>{children}</ul>
}

function B({ k, children }: { k: ReactNode; children: ReactNode }) {
  return (
    <li className="pl-[0px]">
      <b className="font-bold text-[#222]">{k}</b> {children}
    </li>
  )
}

const ulink = 'text-[#333] underline decoration-[1px] underline-offset-[2px]'

const PAGES: ReactNode[] = [
  // Page 1
  <>
    <h1 className="text-[36px] leading-[1.2] font-bold tracking-[-0.015em] text-[#111]">Bruno Paradas</h1>
    <p className="mt-[4px] text-[18px] leading-[1.3] font-bold text-[#444]">Senior Product Designer · Design Engineer</p>
    <p className="mt-[6px] text-[14px] text-[#888]">
      Salvador, Bahia, Brazil
      <Dot />
      <a className={ulink} href={`mailto:${CONTACT_EMAIL}`}>
        {CONTACT_EMAIL}
      </a>
      <Dot />
      <a className={ulink} href="https://brunoparadas.com" target="_blank" rel="noreferrer">
        brunoparadas.com
      </a>
      <Dot />
      <a className={ulink} href={LINKS.linkedin} target="_blank" rel="noreferrer">
        LinkedIn @bruno-paradas
      </a>
    </p>

    <Heading first>About</Heading>
    <div className="flex flex-col gap-[8px]">
      <p>
        Senior Product Designer and Design Engineer with 8+ years of experience creating user-centered digital products, AI-native workflows, design
        systems and web and mobile experiences across media, marketplaces, logistics, culture and gaming, from research to production.
      </p>
      <p>
        I work as an AI-native designer-builder. I build agent workflows that take a feature from research to production. They speed up my process and
        cut out repetitive steps, giving me time to make better decisions, analyze data, work with stakeholders and decide what's worth building next.
      </p>
      <p>
        I love working with design systems. I've built them before and after AI, and today I design them for two audiences: the people who use them and
        the agents that build with them.
      </p>
    </div>

    <Heading>Experience</Heading>
    <Job title="Senior Product Designer" company="BuzzFeed" dates="Dec 2024 — Present">
      <B k="HuffPost app (full redesign, in progress):">
        Leading the end-to-end redesign of the HuffPost mobile app, from key user flows to the design system behind it.
      </B>
      <B k="HuffPost web (articles, membership, checkout):">
        Redesigned article pages and designed the membership program and checkout flows, connecting the reading experience to membership sign-ups.
      </B>
      <B k="Design systems (across BuzzFeed and HuffPost):">
        Build and maintain design systems for HuffPost and for BuzzFeed's and HuffPost's internal tools, keeping components, patterns and guidelines
        consistent across products.
      </B>
      <B k="Internal tools (0→1):">
        Designed and built internal tools from scratch that help the editorial team improve their performance and sustain user retention.
      </B>
      <B k="BuzzFeed Games:">Redesigned Soup of the Day and worked on increasing user retention across the BuzzFeed Games Hub.</B>
      <B k="AI workflows:">
        Built a full AI operating system with Claude that takes my work from research to implementation, automating manual, repetitive tasks and
        freeing my time for product decisions and direction.
      </B>
    </Job>
    <Job title="Design Engineer (Freelance)" company="Katapult Labs" dates="Jul 2026 — Present">
      <B
        k={
          <>
            Reflections (live at{' '}
            <a className="underline decoration-[1px] underline-offset-[2px]" href="https://reflections.ai" target="_blank" rel="noreferrer">
              reflections.ai
            </a>
            ):
          </>
        }
      >
        Sole designer on an AI-native platform that lets talent decide what brands can generate with their likeness. Worked across the whole process:
        research, design, product decisions with stakeholders, building in code and post-launch support.
      </B>
      <B k="Design system for agents:">
        Wrote every design rule into a file AI agents could read, so the team could generate screens and flows with AI that stay true to the system.
      </B>
    </Job>
  </>,

  // Page 2
  <>
    <Bullets cont>
      <B k="Designing and shipping:">Designed core flows, screens and full user experiences, then built them in code and ran QA through to release.</B>
      <B k="AI workflows:">
        Ran the project through my own AI operating system, which handles the repetitive steps between research and implementation so I can focus on
        product decisions.
      </B>
    </Bullets>
    <div className="mt-[16px]">
      <Job title="Product Designer" company="Walmart Marketplace" dates="Mar 2024 — Apr 2025">
        <B k="Pro Seller program (3-tier structure, launched 2024):">
          Designed the new tiered structure, Rising Seller, Advanced Seller and Pro Seller, that motivates sellers to keep improving their stores and
          progress toward the top level, unlocking more benefits at each tier.
        </B>
        <B k="Assortment Growth (recommendations and dashboard):">
          Designed the recommendation list and dashboard that suggest new items for sellers to add based on their catalog and customer demand, making a
          complex, data-heavy feature simple for sellers to act on.
        </B>
        <B k="Seller research:">
          Took part in user interviews and research with sellers, identifying problems and opportunities and turning them into clear goals for the
          product team.
        </B>
      </Job>
    </div>
    <Job title="Product Designer" company="MillionPugs" dates="Feb 2023 — Mar 2024">
      <B k="Landing pages (user acquisition):">Designed new landing pages that showed the product's value more clearly and increased user acquisition.</B>
      <B k="Onboarding:">Redesigned the onboarding experience based on user behavior data, finding the gaps that kept new users from getting value.</B>
      <B k="Design system (0→1):">Created the product's design system, plus templates and frameworks that sped up the team's work.</B>
      <B k="Brand design:">Designed brand assets across marketing and product, keeping the brand consistent from campaigns to the app.</B>
    </Job>
    <Job title="Senior Product Designer" company="Tribe" dates="May 2022 — Apr 2023">
      <B k="Head of Design:">Led the design work, from developing insights to defining and prioritizing opportunity areas and designing concepts.</B>
      <B k="Research (with a UX researcher):">
        Identified business opportunities and gaps, and turned them into solutions that combined strong visuals with functionality.
      </B>
      <B k="Design process (0→1):">Set up the team's design processes, from problem analysis to handoff and Figma organization.</B>
      <B k="Design standards:">Helped define design standards for product and brand assets.</B>
    </Job>
    <Job title="Product Designer (Contract)" company="Smartify" dates="Feb 2022 — Nov 2022">
      <B k="New mobile app (end to end):">
        Co-designed the full experience of Smartify's new mobile app with another designer, from the first wireframes and sketches to interactive
        prototypes, working closely with the development team through delivery.
      </B>
      <B k="Design system (lead):">
        Built and maintained the Smartify Design System, creating components and setting standards that kept designers and developers consistent as the
        product scaled.
      </B>
    </Job>
  </>,

  // Page 3
  <>
    <Bullets cont>
      <B k="User research:">Took part in user research, defining methods, running user interviews and turning insights into designs, prototypes and features.</B>
    </Bullets>
    <div className="mt-[16px]">
      <Job title="Design System Manager" company="frete.com" dates="Oct 2021 — Feb 2022">
        <B k="Fuel design system (0→1, team of 3):">
          Led the creation of Fuel, FreteBras' first design system, defining the roadmap, deliverables, rules, guidelines, components, interactions and
          behaviors.
        </B>
        <B k="Visual identity:">Defined FreteBras' new visual identity, setting standards for its look and feel and the use of visual elements.</B>
        <B k="UI quality:">Guided the product design team on UI quality, helping designers create interfaces that were both beautiful and usable.</B>
        <B k="Leadership and hiring:">
          As part of the leadership team, helped shape product strategy and objectives, represented the design system team, and interviewed candidates for
          the Product Design and Design System teams.
        </B>
      </Job>
    </div>
    <Job title="Product Designer" company="Loadsmart" dates="May 2021 — Oct 2021">
      <B k="Carrier mobile app (new):">
        Designed the app for truck drivers and carriers, letting them easily track and monitor their loads with security and visibility throughout the
        journey.
      </B>
      <B k="Research and usability testing:">Planned and ran qualitative research and usability tests, uncovering gaps the product team could explore.</B>
      <B k="Miranda design system:">
        Gained stakeholder and team support to evolve Miranda, creating components, rules and guidelines that helped designers and developers ship faster
        and more consistently.
      </B>
    </Job>
    <Job title="Product Designer & Design System Ops" company="Jusbrasil" dates="Jul 2019 — Feb 2021">
      <B k="Mobile app (0→1):">
        Designed the app from scratch and helped the team refocus on this new opportunity to grow user acquisition and improve how citizens access legal
        information.
      </B>
      <B k="Design system (solo designer):">
        Led its visual and technical direction, creating the guidelines, maintaining the design tools and promoting quality and consistency across the
        whole platform.
      </B>
      <B k="Design guilds:">Led and organized design guilds, facilitating team activities, usability tests and user research.</B>
      <B k="End-to-end product work:">Helped shape and ship entire new products, working across every step of the design process.</B>
    </Job>
    <Job title="UX Designer Intern" company="Jusbrasil" dates="Nov 2018 — Jul 2019" />

    <Heading>Skills</Heading>
    <DotList
      items={[
        'Product, UX & UI Design',
        'AI-Native Design & Agent Workflows',
        'Design Engineering',
        'Design Systems for people and agents',
        'B2B, Marketplaces & Internal Tools',
        'User Research & Data-Driven Design',
        'Design Leadership & DesignOps',
        'Web & Mobile Apps',
        'Prototyping',
      ]}
    />
  </>,

  // Page 4
  <>
    <div className="-mt-[24px]">
      <Heading>Tools</Heading>
    </div>
    <DotList
      items={[
        'Figma (components, auto layout, design systems)',
        'FigJam',
        'Photoshop',
        'Illustrator',
        'AI prototyping: Figma Make, Cursor, Codex, Claude, ChatGPT',
        'Front-end: HTML, CSS, JavaScript, React, Git',
        'Agile: Scrum / Kanban',
      ]}
    />
    <Heading>Education</Heading>
    <p>
      Universidade Salvador <span className="text-[#888]">· 2014 — 2019</span>
    </p>
    <Heading>Languages</Heading>
    <DotList
      items={[
        'English (native / bilingual)',
        'Portuguese (native / bilingual)',
        'Spanish (intermediate, B1–B2)',
        'Japanese (intermediate)',
        'Italian (intermediate)',
      ]}
    />
  </>,
]

/** A run of items split by light dots, wrapping where it must. */
function DotList({ items }: { items: string[] }) {
  return (
    <p>
      {items.map((s, i) => (
        <span key={s}>
          {i > 0 && <Dot />}
          {s}
        </span>
      ))}
    </p>
  )
}
