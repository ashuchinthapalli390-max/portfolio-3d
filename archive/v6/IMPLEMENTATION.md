# Version 6: city movement and visual update

Current release replaces the earlier access gate/demo flow. The historical notes below describe previous versions.

- Deterministic street blocks separate buildings from road lanes. Static building and clinic wall collision bounds are tested against the road plan. Extraneous bridge rods/rails have been removed.
- Continuous feet-origin capsule movement uses small swept substeps and head-height facade checks. Falling, jumping, car vaults, wall attachment and timed roof mantles have separate paths. Roof mantles move the actor inward before returning to grounded movement.
- Mouse look drives a central aiming dot; facade intersection or a tightly aligned visible anchor attaches a web. Web attacks require an aimed, unoccluded boss. Repeated strikes replay their animation. The camera settles behind movement and shortens against building walls.
- Shift+Tab toggles the control layer. Side panels, minimap and lengthy hints are hidden during normal exploration. Settings map fifteen movement/combat actions to unique keys and persist locally. V sits/perches. Fullscreen/pointer capture still uses ~ and browser permission.
- Fifteen repaired Blender-baked hero clips preserve local bone offsets. Five revised articulated Blender cast models, three full-scale unbranded sport vehicles and an upgraded recessed-window landmark are included with editable sources and receipts. These are stylized authored assets, not photorealistic film or branded vehicle replicas.
- All eight supplied promotional images and six muted videos are prepared locally; CodeXa branding is used on eleven of fourteen entries. Boards use image aspect ratios and actual building facade positions. Only the closest two video screens decode, reduced to one in Lite mode.
- The red intro is a 116 KB, two-second Blender render sequence. The retained frames reproduce the encoded video exactly; the editable intro scene was reconstructed after workspace loss and is not claimed to re-render pixel identically.
- Campaign story starts directly without test/demo mode. Dormant Lizard, Electro and Venom are visible at their city locations. The hospital antidote, river lure, sonic emitters, boss checkpoints and Doom rescue ending remain required gameplay objectives.

## Verification

`npm run check` and eleven regression suites pass: portfolio content/routes and fallback, scene construction with real Three geometry, proximity live-browser behavior, original rig and baked GLB parsing, fullscreen/map lifecycle mocks, complete campaign wins/losses/retries, cast articulation and exact bounds, no joint drift, collision/rope/mantle/car support, campaign UI, persisted mappings, road-clearance and media presence. Static city batching reduces 2,469 source meshes to 72 batches before dynamic campaign/cast/media additions. This is a draw-call structure check, not a measured FPS result.

Cycles CPU asset renders were reviewed. The managed browser preview successfully serves the HTML portfolio and supports UI checks; its WebGL implementation is disabled (`GL_RENDERER = Disabled`), so interactive 3D GPU appearance, real pointer-lock permission, device performance and frame rate remain unverified. No zero-lag claim is made. Offices and the hospital are bounded furnished room sets; the city does not provide complete interiors for every tower or general building destruction.

---

# Version 5: playable story chapter

The portfolio and its original 15 projects remain intact. This update adds a bounded browser-game chapter and improved traversal. It does not recreate a commercial game's open world, photorealistic characters, whole-building destruction, full interiors, vehicle AI or cinematic motion capture.

## Implemented

| Feature | Behavior |
|---|---|
| Spider-logo intro | Original SVG metallic spider with web reveal, depth rotation, title reveal, Skip and Replay. Reduced motion is supported. |
| Hero repair | Blender rotation-only local bone poses avoid non-root translation/scale decomposition. All nine clips are rebaked. Pearl-white mask lenses improve face readability. Original model/license attribution remains. |
| Streets and climbing | C enters free street traversal and attaches within 2m of a facade. WASD climbs; J wall-jumps. Falling is caught by roof/street collision tests. |
| Targeted swinging | G / Space or right-click casts at a visible camera-facing anchor up to 100m. A rope-length constraint, gravity, air steering, W reeling and J release momentum drive travel. Recast G for continuous anchor changes. |
| Web visuals | Hand-attached core line, two animated woven filaments and an anchor glow. Combat web shots and rescue tethers have separate targets. |
| Car pulls | T attaches a web to a traffic/suspended vehicle within 25m and pulls it to a nearby safe point. |
| Campaign access | All 15 case studies/project visits unlock Story. The separate Demo action preserves actual visit history. |
| Combat | F strike, K kick, R web, Q dodge, E objective interaction. Health, stamina, cooldowns, hit combos, enemy pursuit, attack tells, lightning/slam/throw hazards, knockback and defeat/retry. |
| Lizard | Pursues/jumps. Collect the visible hospital vial with E, weaken to ≤35 HP, then R within 13m to web-inject. |
| Electro | Blackout and text entrance quote, blue lightning tells. Weaken to ≤55 HP and lure him across the waterfront line. Sinks on defeat. |
| Venom | Original black articulated figure, white chest emblem, teeth/tongue, tendrils and animated dark droplets. Activate all three sonic speakers, weaken to ≤65 HP and lure inside the ring. Dissolution shrinks the model and sends droplets towards the river. Sonic game logic works with sound disabled. |
| Doom | Tower perch, green rotating rune portal, Doom entrance, segmented tower collapse/debris, falling MJ/civilian and timed G/W/J/E rescue. The scripted swap and car-door crash are non-graphic. DEAD ending and comeback → Under development. |
| City additions | Clear street boulevard, open hospital lobby, bounded furnished office/home room sets, river plane/waves, sonic plaza, original Blender midrise instances and limited breakable street dressing. |
| Media | Three user-supplied poster-derived billboards and a muted, locally hosted copy of the supplied rescue reference clip. No scraped external video playlist. |
| Interface | Health/stamina, boss HP, objective distance, story radar, hazard warning, combo feedback, mobile actions, QTE prompts and retry screens. |

## Verification and limits

`npm run check` checks all authored JavaScript. `npm test` covers portfolio regression, gameplay rules, full boss progression, checkpoint loss/retry, timed rescue success/failure, unlock/demo UI, ending UI, rope/wall/fall physics, coordinate-correct batching, GLB parsing, upright dimensions, moving limb pivots, build hashes and joint stability.

The Blender sources produce real GLBs and have Cycles CPU render checks. The models are original stylized procedural interpretations, not photoreal film/game replicas. Hero and cast QA images/receipts are supplied under `scripts/blender/checks/`.

The managed browser preview fails before server startup with `bwrap: Can't mount proc on /newroot/proc: Operation not permitted`. The supervisor status is stopped. No substitute server/browser was used. Actual desktop/mobile GPU rendering, frame rate, native fullscreen permission and feel of combat remain unverified on devices. Static geometry and articulated cast parts are batched while preserving their local transforms.

Whole-building destruction and the requested full city-wide interiors are not implemented. Damage affects street props and a bounded tower-collapse sequence. NPC actors use deterministic procedural pursuit and articulated poses. Story progress checkpoints are per-run; only portfolio visit history/settings persist across reloads. Sounds use optional locally generated tones; the Electro line is captioned, not voice acted.

## Source map

- `dist/campaign-state.js`: deterministic objectives, health/stamina, boss AI/hazards, retries, QTE and ending.
- `dist/campaign-world.js`: Blender cast, locations, effects, media, debris and cinematic actor placement.
- `dist/campaign-ui.js`: intro, access gate/demo, HUD, radar, prompts and ending.
- `dist/traversal.js`: aimed rope traversal, line of sight, release, fall/collision, wall climb and dodge.
- `scripts/blender/`: editable sources, authoring scripts, receipts and CPU checks.

---

# Version 4: implementation and verification

## Completed

| Requested behaviour | Implementation |
|---|---|
| Clear floor instead of rods crossing rooftops | Bridge geometry is trimmed from the home roof boundary to the destination roof boundary. Railings stay on those exterior spans. Mast supports and centre-spanning wires were removed. |
| Developer decorations | Small desks, code displays and laptop-like keyboards sit near rear corners. The central walking surface is textured roof material. |
| Improved tank and hero pose | Original Blender tower: 64 timber staves, metal bands, ladder, supports and cap. The character perches on its rim in an asymmetric crouch. |
| Blender animation | Blender 4.5.3 authored nine skeletal clips. The export and editable scene are included with a build receipt and reproduction script. |
| Jump entrance | Enter City plays a 4.58-second leap from the rim with rotation, a web line and landing. Replay is available. Reduced motion skips the entrance. |
| More movement | Baked idle, run, jump, swing, landing and strike clips. WASD/arrows, Shift, J, Space and F control movement. |
| Fullscreen mouse look | ~ / backtick requests fullscreen and pointer lock. Pointer movement turns the camera. Escape releases the cursor. Button fallback and permission-error feedback are included. |
| Character visible beside previews | A fixed side projection area reserves the centre-left for the character. Mobile uses a compact right-side panel and shifted camera framing. Expanded viewing is explicitly requested. |
| Live websites | Allowed destinations use actual iframes. Known frame-blocked sites use direct live-site links instead of grey error frames. Unpublished projects retain case studies. |
| Map redesign | Geographic mini/full maps show labelled rooftops, routes, north, current destination and a player marker tied to world position/heading. |
| Vehicle scenery | Road traffic uses detailed vehicle meshes. Two vehicles are suspended on animated web tethers. |
| Street fights | Two independently cloned skeletal characters play punch/kick sparring clips below the rooftops. This is an ambient vignette, not a combat game. |

## Observed destination behaviour

The checked public HTTP responses are recorded in `dist/assets/embed-policy.json`. HTTP availability does not prove that every login, API or app feature works.

| Destination | Public response | Portfolio treatment |
|---|---|---|
| CodeXa Agency, CloudeWave, ID Photo Portal, Apply, Connect | HTTP 200; no frame restriction observed | Actual embedded live page with an external-open option |
| NEC Portal | HTTP 200; X-Frame-Options DENY | Direct live-site launcher |
| CreaXa | HTTP 200; SAMEORIGIN and CSP frame-ancestors self | Direct live-site launcher |
| NodeWave | HTTP 200; DENY and CSP frame-ancestors none | Direct live-site launcher |
| Nexa AI / IDE | HTTP 503 during the latest check | Retry the destination directly; no false claim of an active embedded app |

The portfolio cannot override another site's framing policy or repair a destination server outage. For a future embed-policy change, the destination owner must allow this portfolio origin in CSP frame-ancestors and resolve conflicting X-Frame-Options on the intended public pages. No external project configuration was changed in this update.

## Verification

`npm run check` validates all authored JS modules. `npm test` exercises project filtering/routes, overlays, embed policy, all 15 terminal previews, stable iframe identity, iframe cleanup, map destinations and marker position, fullscreen/pointer-lock lifecycle with mocked browser APIs, movement bounds, jump/pause, full entrance trajectory, bridge boundaries, rescue objects, geometry batching, original and Blender-exported GLBs, nine animation names, crouch height and changing entry pose.

Blender exported the actual assets, saved the editable `.blend`, and rendered a Cycles CPU pose check. The scene tests use real Three.js geometry and a mocked renderer. Browser image decoding, actual fullscreen permission, desktop/mobile GPU appearance and frame rate remain unverified because the managed browser preview fails with a container mount error. No claim of complete GPU/browser QA is made.

## Source locations

- `dist/world.js`: scene, terrain, tank placement, traversal, entrance, camera and input.
- `dist/city-events.js`: traffic, rescue tethers and independent sparring actors.
- `dist/city-map.js`: geographic maps and player marker.
- `dist/nearby-preview.js`, `dist/embed-policy.js`: automatic previews and destination framing treatment.
- `dist/immersive-controls.js`: fullscreen and cursor capture.
- `scripts/blender/Ashu_Cinematic_Source.blend`: editable rig/action and tower source.
- `scripts/blender/build_cinematic.py`, `build-receipt.json`: reproducible asset authoring and export record.
