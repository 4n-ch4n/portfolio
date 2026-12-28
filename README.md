# Anthony Londoño Calle's portfolio

Live at [4n-ch4n.github.io/portfolio](https://4n-ch4n.github.io/portfolio). It is a static site built with [Astro](https://astro.build), [Tailwind CSS](https://tailwindcss.com) and [three.js](https://threejs.org), without a UI framework.

## The top of the page

The moving network is one of my projects, a store backend. Each dot is a request that goes through the gateway and NATS to a service and its database, and the amber ones are slow requests. It turns with the mouse.

Behind it is a crest drawn for this page, with a cattleya, the mountains and river of Medellín, and my two surnames.

Both have to stay cheap on a computer that draws everything with the processor, so:

- The crest is a picture. With a mouse and a graphics card, a WebGL shader takes over and lights the same drawing live. It goes back to the picture if frames start to take too long.
- The network appears first as an SVG diagram, and three.js loads when the browser is idle. Without a graphics card it draws about 60 times a second at most, whatever the screen can show.
- Both stop when they are off screen.

## Project structure

```text
src/
├── components/         # one Astro component per section, plus the hero's parts
│   ├── HeroMesh.astro      # the network, in three.js
│   ├── HeroTopology.astro  # the same network as a plain SVG
│   ├── HeroCrest.astro     # the crest's picture, and when to light it
│   └── ProjectDiagram.astro
├── lib/
│   ├── crest.ts        # the crest's light, in WebGL 2
│   ├── hero-points.ts  # where the network's nodes are, shared by the two
│   └── three-min.ts    # only the parts of three.js that the page uses
├── data/               # all the content (see below)
├── assets/
│   ├── crest/          # crest.svg is the drawing, the .webp files come from it
│   └── fonts/
├── content.config.ts   # Zod schemas for projects.json and experience.json
├── layouts/Layout.astro    # HTML shell and metadata
├── pages/index.astro       # the only page
└── styles/global.css       # design tokens (@theme) and global styles
```

## Editing content

| To change                | Edit                                               |
| :----------------------- | :------------------------------------------------- |
| Jobs                     | [`experience.json`](src/data/experience.json)      |
| Projects                 | [`projects.json`](src/data/projects.json)          |
| A project's diagram      | [`diagrams.ts`](src/data/diagrams.ts), by its `id` |
| How I work with AI       | [`ai.astro`](src/components/ai.astro)              |
| Skills and languages     | [`skills.ts`](src/data/skills.ts)                  |
| Education, certificates  | [`education.ts`](src/data/education.ts)            |
| Intro at the top         | [`home.astro`](src/components/home.astro)          |
| Title and search preview | [`index.astro`](src/pages/index.astro)             |

A mistake in the JSON files, such as a bad URL or a missing field, fails `pnpm build` instead of reaching the site.

`pnpm dev` shows edits to the JSON files only after a restart (Astro 7.2.4). Edits to the components show right away.

## Commands

| Command             | Action                                      |
| :------------------ | :------------------------------------------ |
| `pnpm install`      | Install dependencies                        |
| `pnpm dev`          | Start the dev server at `localhost:4321`    |
| `pnpm build`        | Build the site into `./dist/`               |
| `pnpm preview`      | Serve the built site locally                |
| `pnpm check`        | Check types and templates with Astro        |
| `pnpm format`       | Format the code with Prettier               |
| `pnpm format:check` | Check the formatting without changing files |

Pushing to `main` builds the site and deploys it to GitHub Pages through [`astro.yml`](.github/workflows/astro.yml).
