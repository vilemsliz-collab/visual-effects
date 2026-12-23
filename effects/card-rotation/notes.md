# Card rotation

**Behaviour.** Three cards change places every four seconds. The one in front is larger, its lines light up, and warm light gathers behind it. Point at a card and it comes forward while the others step aside.

**How it is made.** Each card flies along a curve whose middle is pushed away from the centre of the board, so cards go round each other instead of through. A new move starts from wherever the card is. The light is nine soft discs at quarter size, on springs, led by slow sine waves.

**Values.** 4 s rest, 0.8 s move with a strong ease-out, curve 0.65, sizes 1.1, 0.93 and 0.8, push 14 px.

**Watch out.** The path sets off at full speed, which would jerk a card that is already moving. A spring per axis takes up the difference between the old and the new speed.
