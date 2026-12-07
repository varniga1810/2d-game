# Dead Signal: Salvage Run

A small, zero-dependency survival game built with HTML5 Canvas, CSS, and vanilla JavaScript. Scavenge abandoned caches in a dark outpost while keeping your oxygen up and avoiding security drones.

## Play

Open `index.html` in a modern browser. No build step or package installation is required.

## Controls

| Input | Action |
| --- | --- |
| `W A S D` or arrow keys | Move |
| Hold `E` or `Space` near a cache | Search |
| `Enter` or `Space` | Start or restart a run |
| `H` or `?` | Toggle the field guide |
| `M` | Mute or unmute synthesized audio |

Let go of the search key or leave the cache's interaction radius to cancel the search. Movement uses acceleration and friction, and the player slides along rubble instead of sticking on corners.

## Objective

Collect at least **200 scrap** from caches to unlock extraction, then stand on the extraction pad for 1.5 seconds to win. The arena contains 15 caches. Oxygen drains over time; radiation, steam vents, and drone tags also damage health. The run ends when either health or oxygen reaches zero.

Caches have three risk tiers, indicated by their outline color:

- **Low (green):** quick searches and modest rewards.
- **Medium (amber):** better salvage with more risk.
- **High (coral):** the largest rewards and the most dangerous outcomes. Some hazards put a cache on a short volatile cooldown before it can be searched again.

Search results are weighted and can grant scrap, oxygen, or a temporary speed boost—or trigger a stun, a noise ping that attracts a drone, or radiation damage. Releasing a search early creates a noise ping. Patrol drones investigate pings and chase when they spot you; their vision cones are blocked by rubble. Radiation fields and steam vents warn before erupting. Move to recover stamina; searching drains stamina and extra oxygen.

The map randomizes cache tiers, cache positions, rubble layout, and extraction corner on each run. A procedural Web Audio synthesizer generates all game cues locally; no audio assets or packages are required.

## Project files

- `index.html` — Page structure and the 960 × 640 game canvas.
- `style.css` — Responsive dark outpost interface.
- `script.js` — Game loop, state machine, player physics, collisions, caches, loot, and drone AI.

## Development phases

The implementation was developed in 26 phase commits:

1. Canvas and page setup
2. Delta-time animation loop
3. Game states and keyboard transitions
4. Accelerated player movement and damping
5. Rubble and sliding AABB collision
6. Tiered search node entities
7. Proximity prompts
8. Hold-to-search channel
9. Radial search progress ring
10. Weighted rewards and hazards
11. Cache depletion and volatile cooldowns
12. Waypoint-patrolling drones
13. Vision cones and detection pressure
14. Vision cone distance, angle, and wall blocking
15. Patrol, investigate, and chase drone AI
16. Warning-cycle radiation and steam hazards
17. Oxygen and stamina pressure
18. Scrap quota and locked extraction pad
19. Health, extraction win/loss, and final score
20. Health, oxygen, quota, and status HUD
21. Floating loot and damage text
22. Footstep, thruster, and salvage particles
23. Camera shake and hit flashes
24. Procedural Web Audio cues
25. Randomized cache, rubble, and extraction layouts
26. Animated start screen, field guide, and run summary
