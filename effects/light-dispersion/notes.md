# Light dispersion

**Behaviour.** White lines and a ring split into their colours, away from the pointer. Right under the pointer they stay white.

**How it is made.** White light is drawn into a texture. A second pass reads it 32 times along the line from the pointer, and gives each reading one colour of the spectrum. The sum is divided by the sum of the colours, so without a split the result is exactly the original.

**Values.** 16% of the shorter side at most, reached 35% of the way from the pointer.

**Watch out.** Few readings show as separate copies on sharp edges. The texture needs half-float precision, light goes above 1.
