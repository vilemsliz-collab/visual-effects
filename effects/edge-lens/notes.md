# Edge lens

**Behaviour.** The middle of the stage is untouched. In a band along the border the picture is pulled outwards and its colours separate, strongest at the very edge.

**How it is made.** The scene is drawn into a texture. A second pass looks up each border point a little further inside, with a squared smoothstep so the start of the bend is invisible. Fifteen samples spread from red to blue make the colour split smooth instead of three ghost copies.

**Values.** Band 18% of the stage height, pull 36% of the band, split 12% of the band.

**Watch out.** Clicks land where the picture *looks*, so picking needs the same formula in JavaScript. Pull must stay under about 40% of the band or the picture folds over itself.
