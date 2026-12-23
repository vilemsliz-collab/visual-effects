# Slow dissolve

**Behaviour.** Pictures fly past in depth. However fast you scroll, each one takes the same time to come out of the dark and to go back.

**How it is made.** Depth only decides *whether* a card should be seen. A clock decides how it gets there: `seen` moves between 0 and 1 at a fixed pace. A card gets a new place and a new picture only when `seen` is 0. A card that has passed the viewer slows down, so it has time to leave.

**Values.** 0.9 s for a full fade, smoothstep on top. Cards 190 px apart in depth.

**Watch out.** Tying opacity straight to depth looks fine when slow and flickers when fast. The pictures must be decoded before a card may appear.
