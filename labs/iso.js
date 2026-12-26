// Orthographic projection towards (1,1,1). The projected unit vectors
// have length one and are 120° apart. World +z points up on the page.
const c = Math.sqrt(3) / 2;
const fmt = x => Number(x.toFixed(2));
export const iso = (x, y, z) => [c * (x - y), (x + y) / 2 - z];
export const isoPoint = (x, y, z) => iso(x, y, z).map(fmt).join(" ");
export function isoPath(points, closed = false) {
  return "M" + points.map(p => isoPoint(...p)).join("L") + (closed ? "Z" : "");
}

const vectors = { x: [c, .5], y: [-c, .5], z: [0, -1] };
export function isoPlane(axis, x = 0, y = 0, z = 0) {
  const [a,b] = axis;
  return `matrix(${vectors[a].join(" ")} ${vectors[b].join(" ")} ${isoPoint(x, y, z)})`;
}

// Each projected circle has semi-axes √(3/2) r and r/√2. Use two
// elliptical arcs so the repeated rims remain compact in SVG exports.
export function isoRing(axis, x, y, z, r) {
  const [u,v] = iso(x,y,z);
  const degrees = { xy: 0, xz: 60, yz: -60 }[axis];
  const major = Math.sqrt(1.5)*r, minor = r/Math.SQRT2;
  const a = degrees*Math.PI/180, dx = major*Math.cos(a), dy = major*Math.sin(a);
  const arc = `A${fmt(major)} ${fmt(minor)} ${degrees} 0 1 `;
  const start = fmt(u-dx)+" "+fmt(v-dy);
  return `M${start}${arc}${fmt(u+dx)} ${fmt(v+dy)}${arc}${start}Z`;
}
