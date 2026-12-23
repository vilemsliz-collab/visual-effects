# Carousel cylinder

**Behaviour.** Five tall cards sit on a very large cylinder. Scroll or drag spins it, it always lands on a card, and the front card tilts after the pointer. Clicking the front card leaves it alone: the neighbours blur and fade.

**How it is made.** Each card's distance from the front gives its angle, depth and scale. A wheel notch adds speed, friction takes it away. The pull to the nearest card grows smoothly as the glide dies, which removes the usual jerk before landing.

**Values.** Radius 1.5 stage widths, 20% of the circle used, scale 1.1 in front and 0.85 beside. Friction 0.90 and pull 0.02 per frame, tilt 5°, blur 25 px.

**Watch out.** The blur must sit on a wrapper that is not clipped, or the card keeps a razor-sharp edge. Neighbours must blur first and fade later, or the blur is never seen.
