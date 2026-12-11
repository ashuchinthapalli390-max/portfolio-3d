# Ashu — Across the Web (v7)

3D scroll portfolio and a playable city for **CH Arshad (Ashu) · South Developer**. Static site, no build step.

## Run

```sh
npm start            # serves dist/ at http://localhost:8000 (node scripts/serve.mjs)
```

Use HTTP, not `file://`: the site uses ES modules and loads GLB models.

## Deploy (Vercel)

`vercel.json` tells Vercel to serve the `dist/` folder (the site lives there, not in the repo root). The build step only runs `npm run check`. Every push to `main` redeploys.

## Pages

| Page | What it is |
|---|---|
| `dist/index.html` | 3D scroll "web-verse" (no city here). A web weaves itself and a spider drops in, the camera dives through, and the hero hangs upside down, perches on threads, climbs a web, shoots webs and swings between sections as you scroll, past crawling spiders and halftone comic shards. Spider-Verse comic UI (red/blue/ink/yellow) with custom dropdowns, cursor and scrollbar. **Enter City** buttons play a web warp and open the city. Sections: About, Skills, Journey, Work (18 projects caught on a 3D web, highlight filters, case-study modal, `#project/<id>` links), Screens (pinned 3D carousel with live previews where embedding is allowed), Resume, Play, FAQ, Contact (form → email/WhatsApp, quick-contact buttons). |
| `dist/city.html` | Playable city: hold Space in the air for chained web-swings (rope physics, body hangs along the web, swing assist keeps arcs over the street), sprint into a wall to wall-run up and vault the roof, walk into a wall to crawl/climb, web-zip (Q), web-pull any car or bike you aim at (T or left-click: it hops toward you and the driver bails out), ride bikes with the hero visible on them, enter/drive/exit cars and bikes (F), left-hand AI traffic that yields to people, citizens who walk the sidewalks, cross the street, talk (E), wave, cheer, flee and fall over if hit, 8 district plazas with a terminal for every project, 40 web tokens, a web race, missions saved in localStorage, minimap and full map, pause/quality/sound settings, and touch controls. |
| `dist/resume.html` | Printable 2-page résumé. `dist/assets/Ashu-Resume.pdf` is printed from it. |

## Code map

- `dist/data.js`: all content (profile, projects, skills, journey, FAQ, districts). Edit this to update the site and the city together.
- `dist/js/citygen.js`: procedural city layout, collision/raycast helpers, instanced building shader with lit windows, sky.
- `dist/js/hero.js`: hero GLB loader + animation controller, web line.
- `dist/js/scene3d.js`: scroll-driven camera/hero choreography and intro.
- `dist/js/site.js`: homepage UI, scroll-triggered reveals, tilt cards, modal, screens carousel, contact form.
- `dist/game/*`: city game (`player`, `vehicles`, `npc`, `world`, `input`, `main`).

## Updating the résumé PDF

Edit `dist/resume.html`, start the server, then print with Edge/Chrome:

```sh
msedge --headless=new --no-pdf-header-footer --print-to-pdf=dist/assets/Ashu-Resume.pdf "http://localhost:8000/resume.html?pdf=1"
```

The previous résumé is kept at `archive/resume/Ashu-Resume-2025-original.pdf`.

## Checks

```sh
npm run check   # syntax-checks every module
npm test        # content, assets, city layout, collision, raycast, traffic lanes, pedestrian paths
```

## Notes

- Version 6 (Marvel-villain campaign, old world code and tests) is archived in `archive/v6/` and no longer deployed.
- Unofficial fan-inspired theme. Hero model “The Amazing Spider Man 2 Rigged Model” by Shitlock_Homeless, CC BY 4.0 (see `dist/assets/models/ATTRIBUTION.txt`). City, vehicles, citizens, UI and intro are original.
- Live previews only embed sites that allow framing; others open in a new tab.
