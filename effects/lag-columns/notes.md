# Lag columns

**How it is made.** One scroll goal. Each column chases it at its own speed, so the gap between columns grows with scroll speed and closes by itself. Nothing is triggered, so nothing can restart, and a tile never appears late.

**Values.** The leading column follows at 16 per second, each further column at 66% of its neighbour's speed (16, 10.6, 7, 4.6). The lead moves to the column under the pointer at 5 per second.

**Watch out.** All columns must share one goal and one limit, otherwise they stop at different heights. Works only with the page's own scroll replaced.
