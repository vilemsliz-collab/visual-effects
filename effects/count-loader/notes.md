# Count into a dot

**How it is made.** Three columns of digits roll with a transform; a column turns only while its neighbour goes from 9 to 0. The count follows the real progress, at least 0.6 s so it can be read, at most 0.7 s, and falls for another half a second. At 100 the number falls into the middle and what is left of it is the dot of the menu.

**Watch out.** The last column needs a second 0 after the 9, or it runs backwards through all digits.
