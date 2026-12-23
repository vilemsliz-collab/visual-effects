# Infinite canvas

**Behaviour.** Pictures float on two layers of depth. Drag pans, the wheel flies through, and there is no edge in any direction. A flight always stops on a layer.

**How it is made.** 32 cards (4 × 4 on 2 layers) for an endless world. Space is a lattice of cells; `wrap()` gives each card the copy of its home cell nearest to the camera. Place, size and picture come from the cell itself, so a place looks the same when you return. A card changes cell only while nobody can see it, and then fades in.

**Values.** Lens 900, layers 440 apart, cell 48% × 62% of the stage, card 8.8% of its area. Glide dies at 3.4 per second. Fade 0.9 s.

**Watch out.** Every size follows the stage, so the camera has to be rescaled on resize or the view jumps. Every other layer sits half a cell off; without it the back layer is hidden.
