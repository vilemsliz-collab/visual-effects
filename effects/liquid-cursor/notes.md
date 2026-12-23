# Liquid cursor

**Behaviour.** A soft ring follows the pointer. It stretches with speed and its outline breathes. Over a picture it grows into a drop that bends what lies under it.

**How it is made.** The position is locked to the pointer, only the shape is soft: a stretch along the direction of travel, and four corner radii on slow sine waves. The bending is an SVG displacement filter used as `backdrop-filter`, fed by slowly moving noise.

**Values.** 48 px free, 150 px over a picture, stretch up to 32% at 18 px per frame, displacement 82 px.

**Watch out.** Only Chrome and Edge run SVG filters in `backdrop-filter`; elsewhere the plain ring remains. Leave the filter alone when it is not visible, changing it is costly.
