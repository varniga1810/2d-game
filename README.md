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

Let go of the search key or leave the cache's interaction radius to cancel the search. Movement uses acceleration and friction, and the player slides along rubble instead of sticking on corners.

## Objective

Search all seven caches to complete the run. Oxygen drains slowly over time; radiation and drone tags can drain it faster. If oxygen reaches zero, the run ends.

Caches have three risk tiers, indicated by their outline color:

- **Low (green):** quick searches and modest rewards.
- **Medium (amber):** better salvage with more risk.
- **High (coral):** the largest rewards and the most dangerous outcomes. Some hazards put a cache on a short volatile cooldown before it can be searched again.

Search results are weighted and can grant scrap, oxygen, or a temporary speed boost—or trigger a stun, a noise ping that extends drone vision, or radiation damage. The alert meter rises while a drone sees you and falls when you break line of sight. Rubble blocks drone vision as well as the player's movement.

## Project files

- `index.html` — Page structure and the 960 × 640 game canvas.
- `style.css` — Responsive dark outpost interface.
- `script.js` — Game loop, state machine, player physics, collisions, caches, loot, and drone AI.

## Development phases

The implementation was developed in 13 phase commits:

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
