# Tuner dial

**How it is made.** One number `x` on the scale drives everything. While you drag, the finger's position is free and the needle's position is `detent(finger)`: a sine is subtracted so the needle sticks near a tick and hurries between two. The curve never turns back, so there is no jump. On release the throw is projected 0.16 s ahead, rounded to a tick, and an under-damped spring carries the needle in from its present speed.

**Values.** Hold 0.70 on a tick and 0.95 on a station. Spring 260 / 23 (damping ratio 0.71, about 4% overshoot). Swell 70 px wide, +46 px on a 132 px scale. A station captures a throw that ends within 0.9 of a tick.

**Watch out.** End the drag in `pointermove` when `e.buttons` is 0: the release can happen where the page never hears it. A detent strength of 1 or more folds the curve and the needle would step back.
