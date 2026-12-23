# iayush-2005.github.io

My portfolio: **https://iayush-2005.github.io/**

Static pages built with [Astro](https://astro.build). No tracking, no cookies, about 42 KB on a first
visit before images. The planets on the home page are worked out by the orbit engine from
[AstroNotes](https://github.com/iayush-2005/astronotes).

## Change something

| To change | Edit |
| --- | --- |
| Projects | `src/data/projects.yaml` |
| Name, intro, links, CV, photo | `src/data/profile.ts` |
| Posts | Copy `src/content/notes/example-post.md` |
| Colours and layout | `src/styles/site.css` |

**Add a project:** copy a block in `projects.yaml` and change it. It gets its own page and a place on
the home page. A missing or misspelled field stops the build and is named in the error.

**Add a post:** copy `example-post.md`, rename the copy, write, and remove `draft: true`. The Notes
link appears in the menu with the first published post.

Small edits can be made on github.com with the pencil button. Every push to `main` is built, checked
and published in a few minutes. If a check fails, the live site stays as it was.

## Work on it locally

Needs Node 22.23.4 or newer (`node --version`).

```bash
npm install
npx playwright install chromium   # once, for the checks
npm run dev                       # http://localhost:4321, updates as you type
npm run build && npm run qa       # the same checks GitHub runs
npm run links                     # links to other websites
npm run og                        # optional, after a build: link-preview pictures for new projects
```

## What is checked

Every page, in light and dark, on desktop and phone: accessibility (axe, WCAG 2.2 AA), broken links,
no sideways scrolling at 320 px, under 100 KB without images, nothing loaded from other websites, and a
title, description and link preview. The planets are compared with AstroNotes' Rust engine.

## Living next to AstroNotes

AstroNotes is a separate site at `/astronotes/` on the same address. Two rules keep it safe, and both
are tested: never add a page or folder called `astronotes` here, and never call `localStorage.clear()`,
because both sites share the browser's storage and that is where its notes are kept.

## Licence

Code: [MIT](LICENSE). Other people's work: [CREDITS.md](CREDITS.md).
