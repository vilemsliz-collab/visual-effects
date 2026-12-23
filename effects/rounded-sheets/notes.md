# Rounded sheets

**How it is made.** The sliding is plain `position: sticky` plus a negative margin, so it is as smooth as scrolling itself. A few lines push the covered sheet back. One spring value from 0 to 1 lifts a sheet from below, and anything else that belongs to that moment (shade, a flying picture) is drawn from the same value, so nothing can get out of step.

**Values.** Covered sheet: 6% smaller, 4% up. Sheet spring 8.5–9 per second, corner 36–48 px.
