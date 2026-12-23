# Menu pill

**How it is made.** Width and height are never animated. The ground is laid out at full size and scaled down to the pill, with the corner recalculated so it stays round. Two springs: up first, then out; closing in, then down. The content is a separate layer and appears once 72% of the room is there.

**Values.** Springs 15 and 11 per second, corner 28 → 36 px, items 14 px, 3% apart.

**Watch out.** The ground is laid out at full size, so hide it until the script has folded it (`data-ready`), or it covers the page while loading and without scripts. The label and button of the pill are not part of the scaled ground, otherwise they would be squashed.
