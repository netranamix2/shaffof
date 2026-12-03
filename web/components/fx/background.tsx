/** Fixed scene: page colour with two very soft drifting blobs (indigo, sky) and a faint violet one. */
export function Background() {
  return (
    <div className="bg-scene no-print" aria-hidden="true">
      <div className="bg-glow g1" />
      <div className="bg-glow g2" />
      <div className="bg-glow g3" />
    </div>
  );
}
