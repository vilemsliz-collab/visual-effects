# Zero gravity

**How it is made.** `Body` is either tied or free. Tied: shown = place + offset, and the offset runs out on a critically damped spring. Any change of place only recomputes the offset from what is on screen, with its speed, so it can be interrupted at any frame. Free: position and speed are integrated with soft walls, room round the middle, a gentle pull to face the visitor, and mutual distance (`spreadOut`).

**Values.** Return rate 3 to 4.6/s, a throw loses 55% of its speed per second down to a drift of 0.35 units/s that never ends, size 0.74.

**Watch out.** Cards keep to the front or the back half of the room. Crossing over inside the glass would show.
