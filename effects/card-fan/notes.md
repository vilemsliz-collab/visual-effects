# Card fan

**How it is made.** A real hand: all cards turn round one far point below, so the open position is an arc, not a row. The pile waits below and each card starts a little after the one before. A pointer lifts and straightens one card and its neighbours make room. Which card is chosen comes from the pointer's place in the hand, not from the moving card, so nothing can flicker.

**Values.** 4.6° between neighbours, distance 1.05 card widths when there is room, each card 16% later, lift 34 px, neighbours 12 px aside. Springs 9 (open), 14 (lift), 12 (aside).

**Watch out.** Ignore `pointermove` without movement: browsers send it while content scrolls under a still pointer.
