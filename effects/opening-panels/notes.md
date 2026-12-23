# Opening panels

**How it is made.** Panels lie on top of each other like sliding doors. Each has an opaque ground, so opening one is only moving its neighbour: one transform per panel, no clipping, no change of size, no fading. The spine is the same element open or closed, so its title never has to be swapped.

**Values.** Spine 72 px. A step is 1.1 stage heights, the middle 56% moves (smootherstep), the rest is a pause. A critically damped spring (rate 11) follows. After 0.22 s without scrolling the *picture* settles on a whole panel; the page itself is never scrolled for the visitor.

**Watch out.** The stage needs `overflow: clip`, not `hidden`: with `hidden`, focusing a link in a covered panel scrolls the stage sideways.
