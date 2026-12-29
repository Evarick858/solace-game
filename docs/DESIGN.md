# Solace Remake: design and team rules

## The game
Top-down 3D block world rendered as pixel art. The world has been swallowed by **the Dark**. The hero wakes beside Lumi, a small light spirit.
Loop: explore dark land -> find a dead **beacon** -> gather/fight/craft -> light it -> a wave of light heals the region in front of your eyes (colour returns, villagers come home, new recipes and hearts) -> go further. Three bosses: the Hollow Warden (keep), the Salt Widow (galleon), the Ash Dragon (nest). End: the last beacon.
It must feel *delightful*: juicy, readable, cozy by day, tense by night. In-game text is short, warm English with dry humour; Lumi is affectionate. Never write filler.

## Look
Everything is made of coloured boxes via `Builder` in `src/mesh.ts` (vertex colours, no textures, no asset files). Scene is rendered at about 270 rows then upscaled with outlines, so shapes need chunky silhouettes and 2-4 shades per material. 1 block = 1 unit; hero is about 1.6 tall and faces +z at yaw 0. Camera orbits the hero freely (perspective), down to first person. Outlines appear by themselves. Actor material: `actorMat`. UI: chunky pixel borders, navy/indigo panels (#2c2b42, #1b1a2b, #4b4a6b), gold accent #ffce5c, cream text #fff6e0; fonts Pirata (titles) and Barlow (body), both already in public/fonts.

## Team rules
- Contract: `src/api.ts`. Implement it exactly; do not edit it. If something is truly missing, work around it and say so in your report.
- Only create or edit files you own. Others are writing at the same time in this same folder. Other people's files may be missing or broken for a while: ignore type errors outside your files.
- TypeScript strict. Check with `npx tsc --noEmit 2>&1 | grep <your files>`. Compact readable code, short useful comments, no new npm packages, no network requests, no git commands.
- Performance target is a mid-range phone: no per-frame allocation in hot loops where easy to avoid, share geometry and materials, cap counts, few PointLights (max 2 extra in total; use emissive-looking MeshBasicMaterial instead).
- Dispose or pool what you spawn. All motion uses dt. Nothing may throw if a neighbour module returns null or an empty list.
- To see your work, make your own page `dev/<yourname>.html` + `dev/<yourname>.ts` with a small mock `Game`; the dev server already runs at http://localhost:3118 (so http://localhost:3118/dev/<yourname>.html). Never start or stop a server. Use your OWN browser tab: `mcp__Claude_Browser__tabs_create`, then pass that tabId on every call; close it when done. Look at screenshots critically and iterate until it is genuinely pretty and works.
- Finish with a short report: what is exported, how main should call it, known limits, what you verified and how.
