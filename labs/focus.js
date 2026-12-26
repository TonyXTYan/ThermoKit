// Only shade a chart interval when its horizontal axis really is the
// cycle coordinate. Isochoric dwells can have zero angular width.
export function stageBand(x0,x1,y0,y1,colour="var(--accent)") {
  if (!(x1>x0)) return "";
  return `<rect class="stage-band" x="${x0}" y="${y0}" width="${x1-x0}" height="${y1-y0}" fill="${colour}" opacity=".105"/>`;
}
