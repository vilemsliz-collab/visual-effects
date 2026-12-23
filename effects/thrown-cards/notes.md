# Thrown cards

**How it is made.** No strip and no timeline. Every card has its own throw: a moment, a way in, a way out, a hanging place, a spin and a weight. The two ways are rounded into each other, so it can come from the right and leave through the floor without a corner. The path brakes on the way in, almost hangs, then speeds up on the way out, so cards overtake each other. Each card follows the scroll through its own spring; heavy ones answer later. A hand adds an offset on top: the grip stays under the pointer, pulling off-centre turns the card, a flick slides on with friction, the edge is a soft cushion, and scrolling gently takes the card back into its flight.

**Values.** 30% of the even speed in the middle, power 2.8. Springs 7 (heavy) to 15 (light) per second. Spin 22–24° for boards, 60–100° for snapshots. Slide friction 2.4/s. A press becomes a drag after 6 px.

**Watch out.** Swallow the click that ends a drag. Follow the drag on the window, not on the card, and end it when a move arrives with no button down: a quick hand leaves the card before the first move. `dragstart` must be cancelled on links. Cards outside are parked and not redrawn, but stay focusable: bring the scroll to them on keyboard focus.
