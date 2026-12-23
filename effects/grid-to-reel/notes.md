# Grid to reel

**How it is made.** Every picture is drawn by the same shader in both views, because a grid is only a wall with no bend. A place in the grid and a place in the reel are both a plain box in pixels plus a curve. One spring runs from 0 (grid) to 1 (reel) and each picture is mixed from its two places. Since nothing but that one number is stored, turning round at any moment needs no special case.

**Values.** Spring 5.5 per second, about 0.9 s until it looks still. The tuned picture leaves first and the furthest one 45% of the way later, each on a smoothstep.

**Watch out.** Read the delay from the shared number, not from a clock. With timers a reversal half-way would play in the wrong order.
