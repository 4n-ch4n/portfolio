/**
 * Where the mesh's nodes are right now, as x and y fractions of its box, in the
 * order of NODES in HeroMesh.astro. The mesh writes this on every frame and the
 * crest behind it reads it, so that each node can light the metal it floats over.
 */
export const points = new Float32Array(11 * 2);
