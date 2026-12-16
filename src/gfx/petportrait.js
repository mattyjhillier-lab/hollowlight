// Companions v2 C10: Almanac portraits of the three companions, drawn by the SAME code painters the game bakes (howieart / flambeart /
// ophimberart; no new art, no files). One sitting / idle pose each with its glow, onto a small canvas -> a data URL, cached per id.
// Browser only (null in Node, or if the canvas is unavailable). Our own drawing code only; nothing here reads save data.
import { drawHowie } from './howieart.js';
import { drawFlambe } from './flambeart.js';
import { drawOphimber, O_BB } from './ophimberart.js';

const PX = 200; // portrait raster (2x the largest Almanac picture at true size)
// [x0, y0, x1, y1] in each painter's design units (from their atlas boxes, padded), and the draw call
const ART = {
  howie: { bb: [-56, -76, 46, 12], draw: (c) => drawHowie(c, 'idle', 1.5, { glow: 1 }) },
  flambe: { bb: [-52, -70, 40, 20], draw: (c) => drawFlambe(c, 'idle', 0.4, { glow: 1 }) },
  ophimber: { bb: [O_BB[0] - 4, O_BB[1] - 4, O_BB[2] + 4, O_BB[3] + 4], draw: (c) => drawOphimber(c, { mode: 'sit', fl: 0.4, tw: 0.3 }) },
};
const CACHE = new Map();

export function petPortraitUrl(id) {
  if (!Object.hasOwn(ART, id)) return null;
  if (CACHE.has(id)) return CACHE.get(id);
  let url = null;
  try {
    const d = globalThis.document;
    if (!d || typeof d.createElement !== 'function') return null;
    const A = ART[id];
    const [x0, y0, x1, y1] = A.bb;
    const k = PX / Math.max(x1 - x0, y1 - y0);
    const cv = d.createElement('canvas');
    cv.width = Math.round((x1 - x0) * k); cv.height = Math.round((y1 - y0) * k);
    const c = cv.getContext('2d');
    if (!c) return null;
    c.scale(k, k); c.translate(-x0, -y0);
    A.draw(c);
    url = cv.toDataURL('image/png');
  } catch { url = null; }
  CACHE.set(id, url);
  return url;
}
