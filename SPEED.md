# What was done to make these games load faster

Produced by Jack Orville Rose Jr

Every page in this repo was loaded and timed. The slow ones were profiled, and the slowest start-up steps were rewritten. The numbered lists below say what was changed in each one. Levels, rules, sounds and pictures are meant to be the same as before.

**How it was timed.** The original page and the patched page were opened one after the other in Chrome with an empty profile, over a stand-in for GitHub Pages held to 100 Mbit a second and 30 ms, on a slow two-core computer with no graphics card. "Ready" is when the first screen is up and answers. Each figure is one visit, and two visits to the same page can differ by a tenth, so a small change either way means nothing. That computer cannot show what is gained from more processor cores or from a graphics driver that builds shaders side by side.

**Later visits.** What a game has downloaded is kept on the computer, so it starts without asking the site for each file again, and it also starts without a connection. A new publish clears it.

**If you build a game again** from its source folder, run `node speed/repatch.mjs ../JORJ1989F09/games/the-game` from the JORJ1989F10 repo afterwards. It puts the three.js patches back.

| Game | Ready before | Ready now | Changes |
|---|---:|---:|---:|
| Apex Rally X | 4.7 s | 4.4 s | 10 |
| Cat Quest | 0.5 s | 0.4 s | 12 |
| Chord Progression Practice | 0.3 s | 0.3 s | 3 |
| Desert Drift | 5.4 s | 5.4 s | 3 |
| Elk River Harvest | 7.6 s | 6.5 s | 7 |
| Fernlight | 0.4 s | 0.3 s | 10 |
| Hawaiʻi Trails | 4.9 s | 0.8 s | 8 |
| Lantern Lode | 2.9 s | 2.8 s | 14 |
| Living Rough | 3.5 s | 3.0 s | 14 |
| locatube | 0.2 s | 0.2 s | 2 |
| Mothglass | 3.9 s | 3.2 s | 10 |
| Multicart | 0.4 s | 0.3 s | 1 |
| Omni Race | 3.9 s | 4.4 s | 9 |
| One Headlight Pass | 9.2 s | 7.3 s | 11 |
| Rally!! | 2.8 s | 2.6 s | 13 |
| Seedship Meridian | 4.5 s | 3.9 s | 11 |
| Seven Lanterns | 4.8 s | 4.3 s | 15 |
| Shardfolk | 0.5 s | 0.5 s | 11 |
| Sunday Driver | 3.2 s | 3.2 s | 8 |
| Tumblefell | 5.5 s | 5.0 s | 15 |
| Tumblewick, Rainhare and Hourmouse | 1.1 s | 0.9 s | 9 |
| Verdigris | 0.2 s | 0.2 s | 3 |
| Volcano Resort | not measured | not measured | 10 |

## Apex Rally X
`games/apex-rally-x/`

1. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
2. Large pictures for the 3D surfaces are unpacked on other processor cores, so loading them no longer freezes the page.
3. 40 code files are asked for at the top of the page, all together. Before, each was found only after the one before it had arrived.
4. 55 files the game waits for before anything else are marked as urgent, so they go ahead of the rest of the downloads.
5. 57 pictures, models and data files start downloading at once, behind the code, instead of waiting for the game to ask.
6. 5 typeface files are fetched with the page, so words do not appear late.
7. The loading cover clears in 0.15 seconds once the game is ready, instead of a slow fade.
8. Its libraries were shipped with every comment and space. They are now squeezed, which saves 476 KB of download.
9. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
10. Pointing at Play in the library starts its downloads before you click.

## Cat Quest
`games/cat-quest/`

1. Every shader the first view needs is started at once, so the graphics driver builds them side by side instead of one after another.
2. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
3. Large pictures for the 3D surfaces are unpacked on other processor cores, so loading them no longer freezes the page.
4. Laptops with two graphics chips are asked for the faster one.
5. The lighting script starts building its five picture shaders as soon as the canvas exists, not on the first frame.
6. The lighting script’s safety check on the first six surfaces is remembered, so only the first visit waits for it.
7. The lighting script no longer reads the view size back from the graphics card. That made every single frame wait.
8. 1 file the game waits for before anything else is marked as urgent, so it goes ahead of the rest of the downloads.
9. 5 pictures, models and data files start downloading at once, behind the code, instead of waiting for the game to ask.
10. 1 typeface file is fetched with the page, so words do not appear late.
11. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
12. Pointing at Play in the library starts its downloads before you click.

## Chord Progression Practice
`games/chord-practice/`

1. 2 typeface files are fetched with the page, so words do not appear late.
2. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
3. Pointing at Play in the library starts its downloads before you click.

## Desert Drift
`games/desert-drift/`

1. The connection to the store of big files (game-data) is opened early.
2. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
3. Pointing at Play in the library starts its downloads before you click.

## Elk River Harvest
`games/elk-river-harvest/`

1. Road name signs are checked only against other signs with the same name, not every sign in the state (same signs).
2. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
3. 4 typeface files are fetched with the page, so words do not appear late.
4. The connection to the store of big files (game-data) is opened early.
5. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
6. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
7. Pointing at Play in the library starts its downloads before you click.

## Fernlight
`games/fernlight/`

1. Every shader the first view needs is started at once, so the graphics driver builds them side by side instead of one after another.
2. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
3. Large pictures for the 3D surfaces are unpacked on other processor cores, so loading them no longer freezes the page.
4. Laptops with two graphics chips are asked for the faster one.
5. 20 code files are asked for at the top of the page, all together. Before, each was found only after the one before it had arrived.
6. 1 picture, model and data file start downloading at once, behind the code, instead of waiting for the game to ask.
7. 2 typeface files are fetched with the page, so words do not appear late.
8. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
9. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
10. Pointing at Play in the library starts its downloads before you click.

## Hawaiʻi Trails
`games/hawaii-trails/`

1. The sky’s light table made three new memory blocks for every one of its numbers; it now reuses one (same table, about thirty times faster).
2. 9 code files are asked for at the top of the page, all together. Before, each was found only after the one before it had arrived.
3. 2 files the game waits for before anything else are marked as urgent, so they go ahead of the rest of the downloads.
4. 3 pictures, models and data files start downloading at once, behind the code, instead of waiting for the game to ask.
5. 3 typeface files are fetched with the page, so words do not appear late.
6. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
7. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
8. Pointing at Play in the library starts its downloads before you click.

## Lantern Lode
`games/lantern-lode/`

1. Every shader the first view needs is started at once, so the graphics driver builds them side by side instead of one after another.
2. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
3. Large pictures for the 3D surfaces are unpacked on other processor cores, so loading them no longer freezes the page.
4. Laptops with two graphics chips are asked for the faster one.
5. The lighting script starts building its five picture shaders as soon as the canvas exists, not on the first frame.
6. The lighting script’s safety check on the first six surfaces is remembered, so only the first visit waits for it.
7. The lighting script no longer reads the view size back from the graphics card. That made every single frame wait.
8. 19 code files are asked for at the top of the page, all together. Before, each was found only after the one before it had arrived.
9. 1 picture, model and data file start downloading at once, behind the code, instead of waiting for the game to ask.
10. 4 typeface files are fetched with the page, so words do not appear late.
11. Its libraries were shipped with every comment and space. They are now squeezed, which saves 7 KB of download.
12. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
13. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
14. Pointing at Play in the library starts its downloads before you click.

## Living Rough
`games/living-rough/`

1. Every shader the first view needs is started at once, so the graphics driver builds them side by side instead of one after another.
2. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
3. Large pictures for the 3D surfaces are unpacked on other processor cores, so loading them no longer freezes the page.
4. Laptops with two graphics chips are asked for the faster one.
5. The lighting script starts building its five picture shaders as soon as the canvas exists, not on the first frame.
6. The lighting script’s safety check on the first six surfaces is remembered, so only the first visit waits for it.
7. The lighting script no longer reads the view size back from the graphics card. That made every single frame wait.
8. 44 code files are asked for at the top of the page, all together. Before, each was found only after the one before it had arrived.
9. 1 picture, model and data file start downloading at once, behind the code, instead of waiting for the game to ask.
10. 4 typeface files are fetched with the page, so words do not appear late.
11. The loading cover clears in 0.15 seconds once the game is ready, instead of a slow fade.
12. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
13. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
14. Pointing at Play in the library starts its downloads before you click.

## locatube
`games/localtube/`

1. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
2. Pointing at Play in the library starts its downloads before you click.

## Mothglass
`games/mothglass/`

1. Every shader the first view needs is started at once, so the graphics driver builds them side by side instead of one after another.
2. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
3. Large pictures for the 3D surfaces are unpacked on other processor cores, so loading them no longer freezes the page.
4. Laptops with two graphics chips are asked for the faster one.
5. 25 files the game waits for before anything else are marked as urgent, so they go ahead of the rest of the downloads.
6. 75 pictures, models and data files start downloading at once, behind the code, instead of waiting for the game to ask.
7. 3 typeface files are fetched with the page, so words do not appear late.
8. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
9. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
10. Pointing at Play in the library starts its downloads before you click.

## Multicart
`games/multicart/`

1. Pointing at Play in the library starts its downloads before you click.

## Omni Race
`games/omni-race/`

1. Car, bike and scenery parts are joined into models through ready-sized number lists instead of growing ones number by number. This was the slowest step at the start.
2. Every shader the first view needs is started at once, so the graphics driver builds them side by side instead of one after another.
3. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
4. Large pictures for the 3D surfaces are unpacked on other processor cores, so loading them no longer freezes the page.
5. Laptops with two graphics chips are asked for the faster one.
6. 5 typeface files are fetched with the page, so words do not appear late.
7. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
8. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
9. Pointing at Play in the library starts its downloads before you click.

## One Headlight Pass
`games/one-headlight-pass/`

1. Every shader the first view needs is started at once, so the graphics driver builds them side by side instead of one after another.
2. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
3. Large pictures for the 3D surfaces are unpacked on other processor cores, so loading them no longer freezes the page.
4. Laptops with two graphics chips are asked for the faster one.
5. 2 files the game waits for before anything else are marked as urgent, so they go ahead of the rest of the downloads.
6. 45 pictures, models and data files start downloading at once, behind the code, instead of waiting for the game to ask.
7. 4 typeface files are fetched with the page, so words do not appear late.
8. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
9. 3 PNG pictures are packed tighter with not one pixel changed, which saves 239 KB.
10. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
11. Pointing at Play in the library starts its downloads before you click.

## Rally!!
`games/rally/`

1. Every shader the first view needs is started at once, so the graphics driver builds them side by side instead of one after another.
2. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
3. Large pictures for the 3D surfaces are unpacked on other processor cores, so loading them no longer freezes the page.
4. Laptops with two graphics chips are asked for the faster one.
5. The lighting script starts building its five picture shaders as soon as the canvas exists, not on the first frame.
6. The lighting script’s safety check on the first six surfaces is remembered, so only the first visit waits for it.
7. The lighting script no longer reads the view size back from the graphics card. That made every single frame wait.
8. 1 file the game waits for before anything else is marked as urgent, so it goes ahead of the rest of the downloads.
9. 2 pictures, models and data files start downloading at once, behind the code, instead of waiting for the game to ask.
10. 5 typeface files are fetched with the page, so words do not appear late.
11. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
12. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
13. Pointing at Play in the library starts its downloads before you click.

## Seedship Meridian
`games/seedship-meridian/`

1. The sky and the forty surface pictures are unpacked on another processor core. They used to be unpacked one by one while the page stood still.
2. Every shader the first view needs is started at once, so the graphics driver builds them side by side instead of one after another.
3. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
4. Large pictures for the 3D surfaces are unpacked on other processor cores, so loading them no longer freezes the page.
5. Laptops with two graphics chips are asked for the faster one.
6. 1 file the game waits for before anything else is marked as urgent, so it goes ahead of the rest of the downloads.
7. 14 pictures, models and data files start downloading at once, behind the code, instead of waiting for the game to ask.
8. 2 typeface files are fetched with the page, so words do not appear late.
9. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
10. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
11. Pointing at Play in the library starts its downloads before you click.

## Seven Lanterns
`games/seven-lanterns/`

1. Every shader the first view needs is started at once, so the graphics driver builds them side by side instead of one after another.
2. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
3. Large pictures for the 3D surfaces are unpacked on other processor cores, so loading them no longer freezes the page.
4. Laptops with two graphics chips are asked for the faster one.
5. The lighting script starts building its five picture shaders as soon as the canvas exists, not on the first frame.
6. The lighting script’s safety check on the first six surfaces is remembered, so only the first visit waits for it.
7. The lighting script no longer reads the view size back from the graphics card. That made every single frame wait.
8. 12 code files are asked for at the top of the page, all together. Before, each was found only after the one before it had arrived.
9. 42 files the game waits for before anything else are marked as urgent, so they go ahead of the rest of the downloads.
10. 42 pictures, models and data files start downloading at once, behind the code, instead of waiting for the game to ask.
11. 4 typeface files are fetched with the page, so words do not appear late.
12. Its libraries were shipped with every comment and space. They are now squeezed, which saves 13 KB of download.
13. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
14. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
15. Pointing at Play in the library starts its downloads before you click.

## Shardfolk
`games/shardfolk/`

1. Every shader the first view needs is started at once, so the graphics driver builds them side by side instead of one after another.
2. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
3. Large pictures for the 3D surfaces are unpacked on other processor cores, so loading them no longer freezes the page.
4. Laptops with two graphics chips are asked for the faster one.
5. 14 code files are asked for at the top of the page, all together. Before, each was found only after the one before it had arrived.
6. 1 file the game waits for before anything else is marked as urgent, so it goes ahead of the rest of the downloads.
7. 1 picture, model and data file start downloading at once, behind the code, instead of waiting for the game to ask.
8. 2 typeface files are fetched with the page, so words do not appear late.
9. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
10. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
11. Pointing at Play in the library starts its downloads before you click.

## Sunday Driver
`games/sunday-driver/`

1. When the roads of Clendenin are joined up, streets that are nowhere near each other are skipped at a glance instead of being measured.
2. Every shader the first view needs is started at once, so the graphics driver builds them side by side instead of one after another.
3. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
4. Large pictures for the 3D surfaces are unpacked on other processor cores, so loading them no longer freezes the page.
5. Laptops with two graphics chips are asked for the faster one.
6. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
7. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
8. Pointing at Play in the library starts its downloads before you click.

## Tumblefell
`games/tumblefell/`

1. Every shader the first view needs is started at once, so the graphics driver builds them side by side instead of one after another.
2. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
3. Large pictures for the 3D surfaces are unpacked on other processor cores, so loading them no longer freezes the page.
4. Laptops with two graphics chips are asked for the faster one.
5. The lighting script starts building its five picture shaders as soon as the canvas exists, not on the first frame.
6. The lighting script’s safety check on the first six surfaces is remembered, so only the first visit waits for it.
7. The lighting script no longer reads the view size back from the graphics card. That made every single frame wait.
8. 16 code files are asked for at the top of the page, all together. Before, each was found only after the one before it had arrived.
9. 1 picture, model and data file start downloading at once, behind the code, instead of waiting for the game to ask.
10. 2 typeface files are fetched with the page, so words do not appear late.
11. The loading cover clears in 0.15 seconds once the game is ready, instead of a slow fade.
12. Its libraries were shipped with every comment and space. They are now squeezed, which saves 7 KB of download.
13. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
14. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
15. Pointing at Play in the library starts its downloads before you click.

## Tumblewick, Rainhare and Hourmouse
`games/tumblewick/`

1. Every shader the first view needs is started at once, so the graphics driver builds them side by side instead of one after another.
2. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
3. The lighting script starts building its five picture shaders as soon as the canvas exists, not on the first frame.
4. The lighting script’s safety check on the first six surfaces is remembered, so only the first visit waits for it.
5. The lighting script no longer reads the view size back from the graphics card. That made every single frame wait.
6. 1 picture, model and data file start downloading at once, behind the code, instead of waiting for the game to ask.
7. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
8. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
9. Pointing at Play in the library starts its downloads before you click.

## Verdigris
`games/verdigris/`

1. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
2. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
3. Pointing at Play in the library starts its downloads before you click.

## Volcano Resort
`games/volcano-resort/`

1. Words show at once in a stand-in typeface and change over when the game’s own arrives, instead of staying invisible.
2. Every shader the first view needs is started at once, so the graphics driver builds them side by side instead of one after another.
3. Shader logs are no longer read back after every build. Each read made the page stop and wait for the graphics card.
4. Laptops with two graphics chips are asked for the faster one.
5. 3 files the game waits for before anything else are marked as urgent, so they go ahead of the rest of the downloads.
6. 77 pictures, models and data files start downloading at once, behind the code, instead of waiting for the game to ask.
7. 3 typeface files are fetched with the page, so words do not appear late.
8. What it downloads is kept on the computer, so later visits do not ask the site for each file again. A new publish clears it.
9. Distances are worked out with a routine about five times faster than the browser’s own Math.hypot, from the first line of the page.
10. Pointing at Play in the library starts its downloads before you click.
