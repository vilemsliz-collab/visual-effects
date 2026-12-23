# Ink text

**Behaviour.** Words made of ink. The pointer pushes and smears them, and they slowly flow back into letters.

**How it is made.** The words are written once off screen and every filled point of a fine grid becomes a drop with a home. Each frame a drop is pushed by the pointer, dragged along by its movement and pulled home. Blur melts the drops together and strong contrast cuts them sharp again. A last layer turns black into the ink colour.

**Values.** 32 drops per letter height, blur 0.75 of the drop distance, contrast 30, return 0.014, damping 0.8, reach 1.4 letter heights.

**Watch out.** Cost grows with the square of the drops per letter; that is the number to lower. The filter needs a white ground of its own. The rules are per frame at 60 fps, so step at that rate on faster screens.
