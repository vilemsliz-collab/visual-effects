# Row stack

**Behaviour.** A long list is not cut off at the bottom. Its last rows tuck under each other into a small stack and come out as you scroll.

**How it is made.** An ordinary scrolling list. For each row below the line we count how many rows too low it is, and from that one number come shift, scale, a slight turn and opacity. No animation of its own: it follows the scroll exactly.

**Values.** Row 98 px, gap 8, each stacked row shows 22 px. Scale −14% per step, turn 1.2°, three rows deep.

**Watch out.** The text fades faster than the row, so only clean edges peek out. The list needs room at its end (44 px) for the last row to leave the stack. Tabbing scrolls a row out of the stack.
