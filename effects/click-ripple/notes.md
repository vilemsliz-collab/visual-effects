# Click ripple

**How it is made.** Three numbers in the picture's own shader: place, age, strength. A short wave packet (a cosine inside a Gaussian) moves the lookup point along the line from the click. The slope of the wave catches a light from the upper left, so one side of the ring is brighter and the other darker.

**Values.** All lengths are shares of the picture's diagonal: speed 0.85 per second, width 0.07, push 0.028. Strength falls as `exp(-2.6 t)`.

**Watch out.** Set the age to 0 on a new click; one ring at a time is the point.
