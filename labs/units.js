// Both conjugate pairs give joules when multiplied.
const plane = { name: "Area", symbol: "A", unit: "m²", pressure: "Line pressure", pUnit: "N/m" };
const space = { name: "Volume", symbol: "V", unit: "L", pressure: "Pressure", pUnit: "kPa" };
export const units = dim => dim === 2 ? plane : space;
