# ATMOS 2D visual rendering references

This rendering pass studies the public implementation and visual model of
[2D Weather Sandbox EXTRA](https://github.com/Weatherin2D/2D-Weather-Sandbox-Extra)
and its documented custom JavaScript/GLSL pipeline.

Reference concepts used in ATMOS 2D:
- terrain height fields built from seeded multi-octave noise;
- surface material variation, slope-aware highlights and erosion-like contours;
- cloud shading with bright upper lobes and cool, denser undersides;
- atmospheric depth, horizon haze, cloud shadows and precipitation curtains;
- quality-aware rendering so the mobile fallback remains usable.

The reference project is distributed under GPL-3.0. This implementation is a
separate procedural renderer written for ATMOS 2D; it uses the above documented
visual/architectural ideas and does not copy the reference shader source files.
If code from that repository is incorporated in a future change, its GPL-3.0
terms and attribution must be handled explicitly before merging.
