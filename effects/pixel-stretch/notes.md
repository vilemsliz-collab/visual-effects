# Pixel stretch

**How it is made.** One column of pixels of a real picture is drawn over the whole band with one `drawImage` call. The source box is a single pixel wide, so the browser does the stretching. No shader and no pixel reading, so it also works with pictures from another host.

**Values.** The column walks over 86% of the picture and back in 44 s. The pointer takes over through a spring (rate 7). While the column moves, the source box grows to 5% of the picture per width/second, at most 12%: a quick move shows a smear of the picture, and it settles into clean stripes. Pictures melt at rate 5.

**Watch out.** Use a source at least 900 px high, or the stripes turn into soft gradients. Pick pictures whose columns have colour: white screens give white bands.
