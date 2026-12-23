# Card helix

**How it is made.** `helix.ts` turns one number, the distance from the framed card, into place, turn, size and bend. `Flow` is one spring: wheel and drag move its goal, and 0.16 s after the hand leaves the goal slides to the nearest whole card. `card.ts` rolls a flat plane round an upright cylinder in the vertex shader, so widths along the surface stay true and every picture keeps its ratio.

**Values.** Radius 3.5, 110° and 0.7 units per card, 260 px of wheel or 330 px of drag per card, spring rate 6.5 (22 in the hand), framed card at −50°, 16% larger, turned to the visitor.

**Watch out.** The plane is bent on the graphics card, so `Card.hit` tests it flat. Good enough up to a bend of about 0.3.
