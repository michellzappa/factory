# Stack: the house defaults

Status: default, 2026-12-07. Source: the stacks of Starlings, Septena, Bipe,
Headroom and Envisioning, and the Envisioning decision of 2026-12-05 to move
to Cloudflare ([targets/envisioning.md](../targets/envisioning.md), Hosting).

A new app starts with these choices. An existing app keeps its stack until a
move is planned. A target file lists each difference. Write rules for agents
in ASD-STE100 technical English.

## 1. Web

- Next.js App Router, React 19, TypeScript.
- Tailwind for styles. shadcn/ui on Radix for components.
- Zod validates all external input at the boundary.
- pnpm is the package manager. Never npm or yarn.
- Vite sites (Bipe, Starlings) keep Vite ([site.md](site.md)).

## 2. Backends

- A new backend uses Convex, or Cloudflare Workers with D1, KV and Hono.
- An older project may use Supabase. It keeps it until a move is planned.
  Envisioning plans to leave Supabase for D1.
- Match what the repo already uses. Do not mix two backends in one repo.

## 3. Apple platforms

- SwiftUI and Swift Package Manager.
- Where `project.yml` exists, XcodeGen is the source of truth. Run
  `xcodegen generate`. Never edit the `.xcodeproj` by hand.
- SwiftData: never name a model property `updated`, `deleted` or `inserted`.
  Core Data has flags with those names. A date named `updated` read back as
  2001-01-01, with no error. [WERK]

## 4. Hosting

- Cloudflare Workers. Sites and APIs deploy from `main`
  ([operations.md](operations.md) §5).
- Envisioning still runs on Vercel and Supabase. It moves to Cloudflare, with
  hosting first.

## 5. Site analytics

- Plausible, cookieless, sent through the site's own Worker
  ([telemetry.md](telemetry.md) §4).
- Agents may read the site's analytics back with least privilege
  ([telemetry.md](telemetry.md) §9).

## 6. Media

- Images, video and PDFs live on Cloudflare: R2 for storage, Cloudflare
  Images for sized variants.
- Envisioning serves them at `media.envisioning.com`. Store the plain asset
  URL in data and build sized URLs from it.

## 7. Dependencies

- Prefer platform primitives over a new dependency. Several projects have
  zero runtime dependencies on purpose.
- A new dependency needs a written reason in the PR.
- Tools in this repo use Node built-ins only ([AGENTS.md](../AGENTS.md)).
