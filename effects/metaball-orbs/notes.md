# Metaball orbs

**Behaviour.** Grey, inky orbs drift, merge and overlap. Drag one. Against the edge it does not stop but spreads, like a drop on glass.

**How it is made.** Each orb is 16 particles held together by weak springs and surface tension, moved in plain code. The shader adds up their fields per point: thin places are light, dense ones dark, and overlaps multiply like ink. Behind each wall stands a mirror image of every particle, so the shape meets the wall squarely and flattens.

**Values.** Four orbs, stage measured as 800 units on its shorter side, pace 0.7. Field 0.45 to 0.85 makes the edge, 0.85 to 3.5 the darkness. Mirror strength 2.

**Watch out.** WebGPU only; without it a message is shown. The cost is every particle for every pixel, so each orb is skipped outside its own box.
