# Tile grid

**Behaviour.** Nine tiles, pictures and coloured signs in turn. The tile you point at grows a little, the others step aside, and the light behind the grid comes to it. Several fingers work at once.

**How it is made.** Every tile has three springs: size and two directions. The push points away from the nearest active tile and starts a little later with every step of distance. The light is nine blurred dots on springs around one middle, which wanders alone when nobody points.

**Values.** Growth 2.5%, push 16 px, 30 ms per step. Tile springs 50/40 and 80/40 (no swing), light 22/9 and 7/4.5 (soft swing). Blur 34 px at quarter size.

**Watch out.** Find the tile from the grid, not from the tiles: they move away under the pointer and would flicker.
