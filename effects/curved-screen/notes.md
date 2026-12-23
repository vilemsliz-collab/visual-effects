# Curved screen

**How it is made.** One wall of pictures laid out flat in pixels. The vertex shader wraps the wall around the viewer: a distance along the wall becomes an angle (`angle = x / radius`), sine and cosine give the place, and a true perspective divide does the rest. Forty strips per picture are enough for a clean edge. With `1 / radius` = 0 the wall is flat and pixel-exact, so the same shader also draws an ordinary grid (see effect 22).

**Values.** Radius 0.92 of the stage width, viewer 1.15 widths away. Middle picture 62% of the stage height, others 60% of it. Position spring 9 per second. Speed takes up to 30% off the radius, following at 6 per second. Sides darken with the angle, by half at 90 degrees.

**Watch out.** Clicks need the inverse of the bend (`unbend`). Pictures more than about 80 degrees to the side must be hidden or they fold back into view.
