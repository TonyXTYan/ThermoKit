// One offset circle gives the shaft axis depth without obscuring the face.
export function wheelRim(radius, depth) {
  if (!depth) return "";
  return `<circle class="rim-depth" cx="9" cy="-5" r="${radius}" fill="var(--trough)" stroke="var(--soft)" stroke-width="2"/>`;
}
