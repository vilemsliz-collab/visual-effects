# Band to picture

**Behaviour.** A closed layer is a wide band: a slice of a real picture, and its last column of pixels stretched out to the side. When the layer opens, the band first grows into a field of colour. Then the column walks to the end of the picture and the stretched pixels run back into it, until the whole picture stands there.

**How it is made.** Two `drawImage` calls per layer: the picture up to a column, and that one column over the rest. The picture itself is never distorted, only its neighbour is. Two overlapping phases do the work: *grow* (height and cut-out) and *return* (column and right end).

**Values.** Closed 17% of the stage, 7% under an open layer. 1.5 stage heights per layer, 70% of it moves. The layer is up at 78% of the movement; the pixels return between 46% and 100%. Spring rate 9. Finishes by itself after 0.18 s without scrolling.

**Watch out.** Choose slice and column by eye: the slice must say what the picture is, and the column must have colour in it. The height follows the room the layer has, so a band never disappears under the next one.
