# Picture flight

**Behaviour.** A clicked picture flies from the wall into its place in the page. Closing sends it back. Close it half-way and it simply turns round.

**How it is made.** One copy of the picture and one spring value: 0 on the wall, 1 in the page. Turning round only changes the goal. Both ends are measured on every frame. The copy has the size of the target and is only moved and scaled, so the browser does not lay out the page again. Corners are counter-scaled to stay round.

**Values.** Spring 10.5 per second, page fade 240 ms, final melt 320 ms, corner 10 px.

**Watch out.** Hide both ends while the copy travels. Fly home only if the picture is still in view, otherwise just close.
