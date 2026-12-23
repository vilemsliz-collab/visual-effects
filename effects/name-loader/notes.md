# Name loader

**Behaviour.** One word stands alone while the pictures load. Then it travels into its place as the first word of the sentence, and the rest appears around it.

**How it is made.** The page is complete underneath; the loader is only an overlay. The real word is measured, hidden, and the big one is moved and scaled exactly onto it. The ground fades during the journey and the sentence waits for the last third.

**Values.** At least 0.9 s so it can be read, at most 2.5 s even if pictures are missing. Journey 0.9 s with `cubic-bezier(.77, 0, .175, 1)`, ground 0.7 s.

**Watch out.** Both words need the same font, loaded before measuring. On a real page add a CSS-only exit, in case scripts never run (for example after 5 s).
