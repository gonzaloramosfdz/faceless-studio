# Data sources for space, elements, money-math (accessed 2026-12-13)

## NASA Planetary Fact Sheet (space)
- Page: https://nssdc.gsfc.nasa.gov/planetary/factsheet/ (metric table, "Last Updated: 13 November 2026"). Curator: NSSDCA, NASA GSFC.
- Vendored: `src/puzzles/space/data.json` (Mercury to Neptune plus Moon: diameter, mass, gravity, length of day, mean distance from Sun, orbital period, moons). Pluto left out.
- License: NASA Media Usage Guidelines (https://www.nasa.gov/nasa-brand-center/images-and-media/): "NASA content ... generally are not subject to copyright in the United States." and "NASA content used in a factual manner that does not imply endorsement may be used without needing explicit permission. NASA should be acknowledged as the source of the material." NASA insignia/logo are not public domain: we do not use them. Numbers are factual data from a US government site. We credit "Source: NASA Planetary Fact Sheet" on screen.

## PubChem Periodic Table (elements)
- Endpoint: https://pubchem.ncbi.nlm.nih.gov/rest/pug/periodictable/JSON (118 rows; fetched 2026-12-13, raw file not committed).
- Vendored: `src/puzzles/elements/data.json` (atomic number, symbol, name, atomic weight, melting and boiling point in K).
- License (NCBI policies page, https://www.ncbi.nlm.nih.gov/home/about/policies/): "Information that is created by or for the US government on this site is within the public domain." and for data "NCBI itself places no restrictions on the use or distribution of the data contained therein." Caveat on the same page: some submitters may claim rights; NCBI cannot grant those. PubChem says the periodic table is managed with IUPAC and the data are freely downloadable. The values are physical constants (facts). Status: no restriction stated, credit "PubChem / NCBI". Not a formal CC0 label: confirm if reuse grows.
- Quirk: helium melting point 0.95 K is under pressure; the puzzle excludes helium from melting questions.

## Money math
No dataset. Exact compound-interest and percentage math computed in code.
