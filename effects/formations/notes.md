# Shuffle formations

**Behaviour.** 32 cards gather into a ring, helix, fan, wall, burst or tunnel, and keep moving inside it. A click sends them to the next one from wherever they are.

**How it is made.** A formation is a pure function: card number and time in, place, turn, size and opacity out. A card is its seat plus a gap, and a critically damped spring pulls the gap to zero. On a change the difference in place and in speed goes into the gap. That is why nothing jumps, even in the middle of a move.

**Values.** Spring 5.2 to 8.4 per second, random per card, so the group does not move as one block. Cards 0.44 to 0.92 of their size.

**Watch out.** Turns must take the short way round (`atan2`). Wall and tunnel wrap their cards; the leap must not count as speed.
