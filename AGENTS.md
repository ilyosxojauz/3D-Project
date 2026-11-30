# Unnamed Virtual Shopping Mall — Project Specification

## 1. Mission and scope

Build a new, unnamed, premium interactive 3D shopping mall from scratch in this workspace. This is an advertising and virtual showroom platform for real businesses, not a game or an online checkout marketplace.

The current release is the building and visitor experience only. Do not add FORMO, fictional brands, a project logo, customer accounts, payments, a database or an admin panel yet. Prepare clean interfaces for future store management without implementing speculative systems.

Non-negotiable requirements:
- Build and serve the actual full-scale circular mall. The initial target is 150 m in overall diameter, with five spacious floors, a massive open central atrium, wide circular walking corridors, high ceilings and approximately 80 accessible store spaces.
- Prioritize browser-accessible first-person walking now. Spawn indoors at approximately 1.7 m eye height. Implement WASD, mouse look, natural frame-rate-independent walking, gravity, floor support, and collisions derived from the building layout. Keep the visitor inside, grounded, and outside solid walls and the upper atrium void. Store entrances must be physically traversable.
- Make all five floors accessible during this implementation. A floor selector may provide interim access. Four functional elevators and bidirectional escalators between adjacent floors remain physical circulation deliverables.
- Free first-person exploration inside the building only. No outdoor exploration, gameplay mechanics or jumping.
- Professional architectural realism: convincing scale, smooth curved geometry, realistic materials, indirect lighting and coherent construction details. Avoid cartoon, low-poly, office and parking-garage aesthetics.
- Use https://animejs.com/ as a benchmark for crisp rendering, responsive interaction and smooth transitions, not as a building design to copy. Anime.js is an optional UI animation tool, not the 3D renderer. A five-floor real-time scene is a different workload.
- If the supplied architectural reference video is available locally, use it as a visual-quality benchmark. Do not invent its technology stack or claim to have inspected a missing file.
- All visitor-facing UI is in Uzbek Latin. Keep the project unnamed and unbranded.
- Target stable 60 FPS on capable desktop hardware and a useful adaptive experience on weaker devices. No universal FPS or photorealism guarantees.

## 2. Execution rules and credit budget

Act as a pragmatic senior Three.js engineer, architectural visualization artist and technical artist. Implement real working features, not just plans or descriptions.

- Confirm the current workspace before starting. Never modify, delete or overwrite the previous VirMall project. If this workspace is not empty, preserve existing user changes and inspect the relevant files before proceeding.
- Maintain `PROGRESS.md` at the project root. For each phase record status (PENDING, IN_PROGRESS, COMPLETED, BLOCKED), deliverables, relevant files, actual test results, screenshots or render paths, unresolved limitations and the exact next task.
- Continue the full-scale implementation using the existing Phase 01 foundation. On a resumed session read this file and `PROGRESS.md`, verify the relevant implementation, and continue without repeating verified work. Do not treat a status entry alone as proof.
- Work in small coherent milestones. Make a recoverable Git checkpoint before major replacements; do not stage or overwrite unrelated user changes. Keep earlier working assets until replacements are verified.
- Conserve tokens: inspect only relevant files, avoid repeating full repository audits, avoid redundant tool calls and huge logs, and reuse verified assets and utilities. Keep updates concise. Run targeted tests during work and full checks at integration milestones.
- Use compatible stable packages, simple reusable modules and measured improvements. Do not introduce dependencies, engines or complicated abstractions without a concrete benefit.
- Use free or already available resources. Never make purchases, change system security settings, bypass network restrictions or publish/deploy externally without permission. Request required access through the normal approval mechanism. Record blocked downloads and exact asset links; continue independent tasks where possible.
- Respect asset licenses for commercial use and web redistribution, including attribution and any restrictions on exposing downloadable source models. Record creator, source URL, license, version and modifications in `ASSET_LICENSES.md`. Do not import proprietary models from other virtual tours without permission.
- Refine materials and geometry in place on the full-size interior. Retire the miniature fixture from the browser entry point. Keep previous work recoverable through the Phase 01 checkpoint.
- Inspect actual rendered previews and browser screenshots when tooling permits. If automated browser testing is unavailable, serve the actual building locally, provide the exact URL and manual checks, and continue implementation and independent tests. Record visual and performance verification as pending until measured.
- Complete the current work, verify its acceptance criteria and update PROGRESS.md. Keep visual and performance checks as release gates. Do not rewrite this specification without explicit user permission.
- Model/reasoning selection is controlled by the user in Codex, not by this file. Suggested economical settings: GPT-6.2 Sol Medium for phases 1 and 5; GPT-6.2 Sol High for phases 2, 3, 4 and 6. If one setting is used for the entire run, Sol High is a reasonable quality-first compromise; actual usage depends on the task. No Astra or Extra High required.

## 3. Technical foundation

### Permanent geometry quality requirements

- Inspect the full-scale building at a visitor eye height of approximately 1.7 m. Review balcony edges, ceiling coves, floor and wall joins, glazing, columns, storefront frames and both ends of every transport connection in the browser and in offline renders when available.
- Build continuous radial surfaces from shared radii and profile endpoints. Use section curves or sweeps for fillets and intentional tangential transitions. Set tessellation by silhouette error at walking distance. Use millimeter-scale chamfers on exposed rectangular frames where construction calls for them. Surface normals may refine the highlights after the geometry fits.
- Close visible terminations at guards and transport interfaces. Build consistent reveals, panel seams and material joints. Avoid overlapping coplanar faces, pointed transitions, gaps and misaligned profiles. Preserve the purposeful shape of doors and cabins.
- Keep geometry and collision datums aligned. Changes to transport profiles must drive both motion and rendering. Keep floor elevations, store clearances and accessible routes intact. Retain frustum culling, instancing and distance-based detail, and check the geometry cost after architectural changes.

Prefer Next.js, TypeScript, Three.js, React Three Fiber, Drei, Rapier, Zustand and Tailwind CSS, using mutually compatible versions. Use Anime.js only when it improves interface transitions over native CSS/browser animation. Keep rendering logic outside unnecessary React state updates.

Separate architecture, materials, asset loading, renderer, navigation, physics, interactive mechanisms, store definitions and UI. Use a single typed building layout as the source of truth for floor heights, radii, store IDs, entrance transforms, navigation targets and collision boundaries.

Use the already available Blender 4.5.17 LTS through background Python automation where useful. Its previous verified executable may be located at:

`D:/iVMS-4200alarmPicture/desktop/VirMall/.npm-cache/blender-toolchain/blender-4.5.17-windows-x64/blender.exe`

Check that the path exists and run a lightweight version check. Use it read-only as an external tool; save all new project scripts, models, renders and temporary data in the new workspace. If it is absent, locate an existing installation before requesting installation. Do not reinstall Blender unnecessarily. Blender is an asset authoring tool, not a guarantee of realism.

## Phase 01 — Project foundation

Recommended operator setting: GPT-6.2 Sol / Medium.

- Scaffold the new project, install compatible dependencies and establish a clean build configuration.
- Create the modular project structure, typed layout schema, reusable rendering entry point, asset conventions and a minimal unbranded development page.
- Initialize PROGRESS.md with all six phases and maintain Git recovery checkpoints.
- Define the desktop-first experience with a responsive interface and a graceful unsupported-WebGL message. Do not promise touch navigation unless implemented and tested.
- Locate Blender and existing legally reusable assets. Do not copy old application code. Reuse suitable local texture assets only if licensed and accessible.

Acceptance: development server starts, minimal scene opens if browser testing is available, TypeScript/lint/production build pass, project remains unnamed, and the old project is untouched.

## Phase 02 — Full-scale building and immediate first-person access

Recommended operator setting: GPT-6.2 Sol / High.

Build and serve the actual mall from the existing Three.js foundation. Use the shared layout to define five 6.4 m floor intervals, a 54 m atrium, a 16 m circulation band, and 80 storefronts with walkable door openings. Use a grounded first-person camera and verify movement through entrances, against walls and at the atrium edge. Refine curved balconies, marble, warm wood, champagne metal, glass and daylight on this same browser route.

- Select and measure a reliable rendering pipeline. Prefer the existing Three.js WebGL path unless a tested alternative offers meaningful benefits; do not migrate to WebGPU or another engine just for its name.
- Configure appropriate anti-aliasing, adaptive render pixel ratio, anisotropic texture filtering, mipmaps, correct sRGB/linear color spaces, physically based materials and balanced tone mapping. Avoid unnecessary post-processing and excessive resolution.
- Establish credible environment illumination and reflections, soft contact shadows, physically scaled textures and a working baked-lighting proof of concept where practical.
- Create reusable GLB/glTF loading, shared materials/geometries/textures, bounded asset caching and safe disposal, including reference handling for shared resources.
- Add optional development diagnostics for FPS, frame times, draw calls, triangles, active assets and available renderer memory statistics. Avoid expensive per-frame logging or state updates.
- Capture actual browser screenshots at normal eye height and close range. Compare a fixed camera path and representative viewport across quality levels; record hardware, browser, resolution and measured results.
- Implement Auto quality with conservative hysteresis so render scale and expensive effects do not oscillate. Preserve readability and texture detail.

Implementation acceptance: the normal browser route serves the full-size interior, all five floors can be visited, and independent collision checks cover walkable openings and barriers. Visual acceptance requires smooth silhouettes, sharp surfaces, believable materials and stable interaction on a tested device. Record unresolved browser evidence separately and continue implementation.

## Phase 03 — Blender architecture and materials

Recommended operator setting: GPT-6.2 Sol / High.

Refine the existing full-scale shell with modular authored assets. Validate representative corridor and atrium views within the main experience. Preserve consistent layout coordinates between Blender and runtime.

Architectural direction:
- Elegant contemporary commercial architecture, generous circulation, large central atrium, coherent floor heights, smooth circular balconies, realistic structural columns, a large glazed skylight and refined ceiling details.
- Four elevator shafts and adequate space for escalators on every required floor connection. Provide approximately 80 configurable store spaces and accessible entrances. Ensure the atrium and circulation layout are actually navigable.
- Premium marble, limestone or travertine, walnut accents, brushed champagne metal, realistic architectural glass and neutral warm finishes. Avoid excessive gold, white, neon, dark areas and office-like interiors.
- Smooth visible curves, continuous floor boundaries, correct glass railings, realistic thickness, small physical bevels, clean mesh topology, correct normals and construction joints. Fix actual faceted silhouettes rather than hiding them with smooth shading. Keep intentional rectangular doors and structural elements; do not round everything indiscriminately.
- No accidental sharp points, polygonal circular edges, gaps, overlaps or z-fighting. Use controlled curve tessellation, instancing and suitable geometric detail instead of blanket subdivision.
- Use suitable licensed professional models and PBR textures rather than crude shapes for complex details. Correct UV scale, roughness, normals, metalness and texture repetition. Avoid plastic-looking material surfaces and fake mirror floors.

Blender workflow:
- Use reproducible Python scripts and editable `.blend` source files. Organize collections by floor and subsystem. Separate static architecture, storefronts, dynamic mechanisms and collision meshes.
- Create previews from the entrance, central atrium and upper corridors at human eye height. Inspect close-up curves, railing joints, textures and proportions.
- Export modular GLB assets with consistent units, coordinates and named nodes. Do not export one giant model. Keep source and runtime-optimized assets separate. Do not delete original assets.
- Integrate authored modules into the main full-scale browser route using the Phase 02 pipeline. Replace corresponding runtime parts and maintain a reversible integration path.

Acceptance: five floors and intended store capacity exist in the layout; all floor modules align; architectural silhouettes are smooth and believable in Blender and browser previews; no critical geometry defects; assets remain modular and the build passes.

## Phase 04 — Architectural lighting and functional circulation

Recommended operator setting: GPT-6.2 Sol / High.

Lighting:
- Use Cycles for preview renders and practical baking of static indirect illumination and ambient occlusion where appropriate. Use compatible UV channels and explicitly wire baked lightmaps into the Three.js renderer. GLB alone does not automatically transfer Cycles lighting.
- Use daylight from the skylight, realistic indirect illumination, restrained architectural fixtures, balanced exposure, credible reflections and soft shadows. Avoid flat light, exaggerated bloom, harsh game-like shadows and double-counting baked and dynamic illumination.
- Keep bake resolution and render samples practical for the available hardware. Test a small bake before costly full-building operations.
- Verify browser appearance against the Blender previews and refine actual material and lighting differences.

Circulation:
- Implement four working elevators with detailed glass/metal cabins, doors, floor indicators and cabin control panels. Use E to call, enter and select a floor through a clear Uzbek interface. Support obstruction detection and safe door reopening. Synchronize cabin, platform and player motion.
- Implement realistic escalator models with repeated metal steps, glass sides and moving handrails. Connect all adjacent floors in both directions. Use efficient animation/instancing and safe transport behavior.
- Keep moving visual components separate from static architecture. Create simplified collision surfaces derived from the shared layout. Implement enough player/physics integration to test boarding, exit and transport before Phase 05.

Acceptance: all four elevators and every planned escalator connection are functional, not decorative; no falling, clipping, blocked entrances or unsafe floor transitions in tested routes. Visual lighting is verified in browser or explicitly blocked. Update PROGRESS.md.

## Phase 05 — Visitor navigation, stores and interface

Recommended operator setting: GPT-6.2 Sol / Medium; switch to High only if difficult physics bugs require it.

- Refine the first-person controller already shipped in Phase 02. Keep natural eye height, frame-rate-independent walking and safe collision boundaries. Extend the current colliders for furniture and moving circulation features. Consider Rapier if a demonstrated requirement warrants it. Pause input when UI is open or pointer lock is lost.
- Create professional empty store interiors and storefronts with realistic glass, frames and entrances. Assign permanent unique IDs and typed floor association. Keep stores unbranded and unfurnished for now; clean commercial spaces are intentional, not fake products.
- Define serializable store configuration for later custom GLBs, material overrides, branding, object transforms, lighting, product metadata and contact links. Do not create a fake admin panel or database.
- Implement nearby store preloading, bounded resource caching and distance-based interior detail while retaining the visible atrium and storefronts.
- Create a premium fixed-camera entrance page without game controls. Place compact overlay buttons above the visual room, not below it: `Savdo markaziga kirish` and `Do‘kon buyurtma qilish`. The latter must not claim to submit an application without a real configured destination; use a truthful unavailable/contact state until one is provided. No invented contact details.
- Inside the mall add a functional minimap, floor indicator, directory, store search, movement instructions, fullscreen and graphics settings. All labels in Uzbek Latin. Keep overlays unobtrusive; use smooth, restrained transitions and accessible controls. Use Anime.js only where useful.

Acceptance: visitor can navigate all floors, enter and exit empty stores, use elevators/escalators and search valid store IDs; UI and controls actually work, architecture stays visible, no unapproved business features or fake functionality.

## Phase 06 — Final performance, visual refinement and release checks

Recommended operator setting: GPT-6.2 Sol / High.

Test the integrated experience in production mode, not only the development server. Compare against a reproducible baseline and optimize measured bottlenecks.

- Build with `npm run build` and serve the production artifact with `npm run preview`. Use `node scripts/profile-scene.mjs` for the reproducible 480-view CPU-side geometry sweep and `node scripts/verify-extended.mjs` for the mixed-step navigation and LOD regression. The current baseline and results are recorded in PROGRESS.md.
- Keep native WebGL MSAA, anisotropic filtering, linear data maps and ACES tone mapping. Start in `Avtomatik` and prefer resolution adaptation and distance-based detail before cutting the base architecture. Keep baked floor illumination and shared HDR reflections unless browser measurements identify a concrete bottleneck.
- Browser timing is still unverified on this Windows host. Use the production diagnostics route and the manual protocol in PROGRESS.md before making FPS, frame-quality or release claims. Scene counts and scripted walking are independent evidence.

- Use GPU instancing and shared resources for repeated elements, spatial culling, sensible LOD, modular floor/store loading, nearby prefetching and shader warm-up where beneficial. Avoid visible popping, blank rooms and unnecessary shadow updates. Keep collision availability independent of visual LOD and unloading.
- Use Meshopt/Draco and KTX2/Basis selectively if measured gains justify decoding cost and dependencies. Preserve source assets, sharp logos and near textures. Do not apply redundant compression or blindly reduce all textures.
- Avoid excessive transparent layers, expensive reflections, unnecessary dynamic lights and per-frame React re-renders. Dispose of unreferenced GPU resources safely, keep shared assets alive and limit cache growth.
- Provide `Avtomatik` (default), `Past`, `O‘rtacha`, `Yuqori` and `Ultra` presets with persistence. Adjust resolution, shadows, reflections, LOD and optional effects gradually; maintain usability in every mode. Do not promise identical image quality or FPS on all hardware.
- Improve loading feedback, handle missing assets and WebGL context loss gracefully. Avoid misleading progress indicators or fake benchmark numbers.
- Measure median FPS and frame-time percentiles, draw calls, triangle counts, asset transfer/load times and available memory statistics on representative routes. Record hardware, browser, resolution, preset and limitations. Aim for ~16.7 ms frames at 60 FPS on suitable devices, with adaptive fallback on weaker ones.
- Test entrance, all five floors, all four elevators, every escalator link, collisions, store entrances, minimap/search, settings, repeated visits and extended navigation. Compare browser screenshots with reference renders; fix verified visual regressions and functional bugs.
- Run TypeScript, ESLint, production build and relevant automated tests. Save actual results in PROGRESS.md. Document how to run the project, reproduce Blender assets, add a future showroom and recover checkpoints.

Acceptance: stable production build, verified navigation and interactions, visibly refined architecture, crisp browser rendering on tested hardware and a reproducible performance report. Mark any unavailable tests or unresolved limitations accurately. Do not call the release complete if a critical gate is blocked.

## 4. Session handoff

At the end of each phase or before a session ends, save the current state in PROGRESS.md:

- Current phase and status.
- Completed and verified items.
- Files and assets created or changed.
- Actual test/benchmark results and preview paths.
- Blockers, limitations and required user actions.
- Exact next unfinished task and recovery checkpoint.

Keep reports concise. Continue the full-scale mall from this record in the next session. Never claim background work will continue after the session has ended.
