// Orthographic orbit about the Stirling bench. Measure yaw from the
// positive shaft axis towards the cylinders' x axis. Keep the camera
// above the bench, facing the exposed cams, clear of edge-on views.
export function orbit(yaw, pitch) {
  const angle = (a, fallback, min, max) => a != null && a !== "" && Number.isFinite(+a)
    ? Math.max(min, Math.min(max, Math.round(+a))) : fallback;
  return { yaw: angle(yaw, 24, -42, 42), pitch: angle(pitch, 37, 27, 50) };
}

// Divide all three projected axes by cos(pitch) so z projects to
// (0,−1). This keeps every crank and cam in the same local coordinates.
export function axes({ yaw, pitch }) {
  const a = yaw*Math.PI/180, b = pitch*Math.PI/180;
  const c = Math.cos(a), s = Math.sin(a), z = Math.cos(b), t = Math.tan(b);
  return [[c/z,s*t],[-s/z,c*t]];
}

// Fit the swept envelope once per camera position, independent of the
// current stroke. The two projected radii are the row norms of the map
// of the disc. Labels stay outside the moving parts, in screen space.
export function benchFrame(cam, model, discs, labels) {
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const [x,y,z,r=0,axis="x"] of discs) {
    const [u,v] = cam.point(x,y,z);
    const [a,b] = axis === "x" ? cam.shaft : cam.along;
    const w = Math.abs(a)*r, h = Math.hypot(b,1)*r;
    x0 = Math.min(x0,u-w);
    x1 = Math.max(x1,u+w);
    y0 = Math.min(y0,v-h);
    y1 = Math.max(y1,v+h);
  }
  const scale = Math.min(474/(x1-x0),224/(y1-y0),1.65);
  const label = ([text, colour], i) => {
    const right = i%2;
    return `<text x="${right ? 498 : 12}" y="${i<2 ? 22 : 304}" text-anchor="${right ? "end" : "start"}" font-size="19" fill="${colour}">${text}</text>`;
  };
  return `<g class="orbit-model" transform="translate(255 156) scale(${scale}) translate(${-(x0+x1)/2} ${-(y0+y1)/2})">${model}</g>
    <g class="machine-labels">${labels.map(label).join("")}</g>`;
}
