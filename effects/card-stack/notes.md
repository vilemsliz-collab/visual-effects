# Card stack

**How it is made.** The pile is plain `position: sticky`, each card sticking 64 px lower than the one before. Script only adds the feel: a card leans while it travels and straightens as it lands, and shrinks a little for every card on top of it.

**Values.** 64 px of title stay visible, lean 5° (left and right in turn), 1.8% smaller per card above, follow rate 12.

**Watch out.** The list needs an empty item at the end: sticky cards rest only inside their list, and padding does not count. The landing point of each card is worked out from the layout, not measured per frame.
