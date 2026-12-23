# Letter roll

**Behaviour.** A line of text is split into letters inside a slit. On a change the letters leave through the top one after another and stretch as they go, while the new line follows from below, swings slightly past its place and settles.

**How it is made.** Letters are inline blocks moved with the Web Animations API, transforms only. The stretch grows from the edge the letter leaves towards.
