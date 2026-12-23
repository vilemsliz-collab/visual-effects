# Thrown windows

**How it is made.** Every window has two springs for place and one for "how open". A throw sets a goal 0.16 s further on at the speed of the hand (measured over the last 90 ms, at most 3200 px/s) and the spring carries the speed over, so there is no seam between hand and glide. Goals are kept 24 px inside the stage, so nothing can be lost. The transform at p = 0 lays the picture in the window exactly on the picture on the desk.

**Watch out.** Read the speed from a short trail, not from the last event: the last event before letting go is often a still one.
