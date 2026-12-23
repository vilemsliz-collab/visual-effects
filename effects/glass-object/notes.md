# Glass object

**How it is made.** The object is generated: a three-sided prism, cut flat at both ends and twisted by a sixth of a turn, with slightly rounded edges. Light is bent twice. A first pass stores where the far side is and which way it looks; the glass shader bends the ray in, finds the far side, bends it out and follows it to what stands behind. Sixteen looks from red to blue, each with its own index, give the spectrum. Rays that turn too far see a studio of dark flags, which draws the outline on white; at night the flags are lights.

**Values.** Height 6, radius 1.75, index 1.13 (red) to 1.235 (blue): low, so that pictures stay recognisable and grow instead of breaking up.

**Watch out.** Index and spread are chosen for the look, not for a real glass. What stands in front must be left out of the picture behind.
