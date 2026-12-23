# Edge smear

**How it is made.** The scene is drawn into a texture; the last pass looks up each point of the band further inside. Eleven looks between a weak and a strong bend, weighted from red to blue, give a continuous spectrum.

**Values.** Band 11% of the height, stretch 2.5 times, widening 24%, spread ±55% at the very edge. Scroll speed shears the band sideways.

**Watch out.** Clicks land where the picture looks: `unsmear` is the same formula in JavaScript. Words must not stand in the band without their own ground.
