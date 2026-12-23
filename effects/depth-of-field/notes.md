# Depth of field

**Behaviour.** One plane is sharp. Pictures soften towards the back, and a little when they come closer than the focus. The one under the pointer comes into focus.

**How it is made.** The cards draw two images at once: the colours, and for each point how soft and how near it is. The blur is then made once for the whole scene. Each point gathers 48 neighbours on a spiral; a neighbour counts only if its own blur reaches that far, and what lies behind never spills over what is in front. A second small round fills the gaps. Sharp points are taken from the full-size image.

**Values.** Widest blur 12 px here, the depth image holds up to 20. Second round 30% of the first.

**Watch out.** The empty ground must count as fully soft and furthest away, or soft cards get a hard outline. Blurring each card on its own is simpler, but edges and overlaps then look cut out.
