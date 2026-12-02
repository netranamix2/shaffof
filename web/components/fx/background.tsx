/** Fixed scene: navy gradient, three slow-drifting glows, film grain. Never a flat fill. */
export function Background() {
  return (
    <div className="bg-scene no-print" aria-hidden="true">
      <div className="bg-glow g1" />
      <div className="bg-glow g2" />
      <div className="bg-glow g3" />
      <div className="bg-grain" />
    </div>
  );
}
