import * as THREE from 'three';

export const previewDuration = 61.7;
export const manualFov = aspect => THREE.MathUtils.lerp(64, 57, THREE.MathUtils.smoothstep(aspect, .4, .8));
const resetDuration = .72;
const overview = { widenFrom: 14.18, arrive: 16.2, lift: 16.55, holdUntil: 18.8, closeBy: 20.3 };
const windowPass = { approach: 36.0, outside: 37.5, returning: 57.55, inside: 58.8 };
const cues = [
  [3.1, 'gift', 'gift-3'],
  [6.25, 'gift', 'gift-2'],
  [9.4, 'gift', 'gift-4'],
  [12.6, 'gift', 'gift-5'],
  [overview.lift, 'gravity', true],
  [29.82, 'stocking'],
  [30.88, 'blanket'],
];

// Seconds, camera position, wide target, optional portrait target.
const shots = [
  [0, [-.68, 1.58, 2.72], [.40, 1.32, -2.48], [.81, 1.46, -2.46]],
  [1.45, [-.45, 1.44, 1.83], [.40, 1.01, -1.83]],
  [3.0, [-.15, 1.12, .76], [.32, .48, -.98]],
  [4.68, [-.14, 1.10, .69], [.32, .56, -.98]],
  [6.15, [-.22, 1.06, -.42], [-.88, .44, -2.35]],
  [7.83, [-.26, 1.03, -.53], [-.88, .47, -2.35]],
  [9.30, [.24, 1.11, -.27], [1.48, .44, -1.61]],
  [10.98, [.28, 1.08, -.32], [1.48, .52, -1.61]],
  [12.50, [.24, 1.13, .75], [1.17, .47, -.53]],
  [14.18, [.18, 1.11, .71], [1.17, .55, -.53]],
  [15.15, [-.26, 1.43, 1.63], [.68, 1.12, -1.55]],
  [overview.arrive, [-.82, 1.71, 2.87], [.44, 1.28, -2.40]],
  [overview.lift, [-.82, 1.72, 2.90], [.44, 1.32, -2.40]],
  [overview.holdUntil, [-.82, 1.735, 2.94], [.44, 1.35, -2.40]],
  [overview.closeBy, [-.10, 1.66, 1.97], [3.14, 1.44, -.40]],
  [21.35, [-.15, 1.59, 1.36], [3.24, 1.43, -.35]],
  [22.55, [-.23, 1.67, 1.27], [2.96, 2.21, -.75]],
  [23.25, [-.23, 1.68, 1.22], [2.96, 2.20, -.75]],
  [24.25, [-.17, 1.61, 1.15], [1.70, 1.24, 3.32]],
  [25.05, [-.13, 1.59, 1.05], [-.32, .93, 3.38]],
  [25.95, [-.19, 1.54, 1.05], [-1.79, .82, 2.56]],
  [26.70, [-.26, 1.56, 1.15], [-1.79, .86, 2.56]],
  [27.62, [-.37, 1.57, 1.08], [-2.60, 1.00, .97]],
  [28.65, [-.49, 1.55, .80], [-2.73, .85, -.63]],
  [29.75, [-.60, 1.54, .48], [-3.65, 1.54, -1.91]],
  [30.66, [-.59, 1.51, .15], [-3.48, 1.48, -1.85]],
  [31.75, [-.53, 1.57, -.37], [-2.12, .65, -.69]],
  [33.05, [-.46, 1.66, -.69], [-1.42, 1.0, -1.31]],
  [34.00, [-.46, 1.65, -1.06], [-.88, .73, -3.205]],
  [34.90, [-.38, 1.63, -1.82], [-.28, 1.40, -4.94]],
  [windowPass.approach, [-.22, 1.63, -2.65], [-.54, 1.32, -5.14]],
  [windowPass.outside, [.04, 1.79, -5.65], [.73, 2.37, -12.1]],
  // Stay on the opening's axis until clear of the hull, then circle bow (-X) and stern (+X).
  [39.30, [-.64, 3.90, -13.20], [-11.4, 4.1, -4.5]],
  [41.60, [4.50, 10.20, -30.30], [.40, 7.70, 3.60]],
  [43.90, [-22.0, 12.0, -26.0], [-1.40, 8.10, 3.90]],
  [46.70, [-36.0, 10.5, 3.10], [-1.00, 7.40, 3.90]],
  [49.30, [-22.0, 11.0, 31.5], [-.75, 8.05, 3.90]],
  [51.30, [10.0, 11.4, 36.0], [.35, 8.00, 3.90]],
  [53.40, [39.0, 8.7, 14.4], [.80, 7.15, 3.60]],
  [54.30, [37.5, 8.0, .4], [4.1, 5.2, -14.0], [4.8, 4.9, -21.0]],
  [55.30, [28.5, 7.25, -19.0], [1.08, 6.65, 1.90]],
  [56.70, [8.10, 4.20, -13.2], [.20, 1.87, -2.25]],
  [windowPass.returning, [.10, 1.76, -5.48], [.32, 1.65, .50]],
  [58.20, [.24, 1.61, -3.50], [.27, 1.64, 1.22]],
  [windowPass.inside, [.07, 1.55, -1.73], [-1.55, 1.25, .87]],
  [59.60, [-.43, 1.56, .08], [-2.25, 1.18, -1.90]],
  [60.75, [-.63, 1.57, 2.37], [.31, 1.32, -2.45], [.77, 1.45, -2.42]],
];

function curve(index) {
  const points = shots.map(shot => new THREE.Vector3(...(shot[index] ?? shot[2])));
  return new THREE.CatmullRomCurve3(points, true, 'centripetal');
}

const positions = curve(1);
const targets = curve(2);
const portraitTargets = curve(3);

function parameter(time) {
  const count = shots.length;
  let i = count - 1;
  while (shots[i][0] > time) i--;
  const start = shots[i][0];
  const end = shots[i + 1]?.[0] ?? previewDuration;
  const prior = shots[i - 1]?.[0] ?? shots[count - 1][0] - previewDuration;
  const after = shots[i + 2]?.[0] ?? previewDuration + shots[(i + 2) % count][0];
  const span = end - start;
  const t = (time - start) / span;
  const leading = 2 * span / (end - prior);
  const trailing = 2 * span / (after - start);
  const progress = t * t * (3 - 2 * t) + t * (1 - t) * (leading * (1 - t) - trailing * t);
  return (i + progress) / count;
}

export function createAutoPreview(camera, windowZ, actions) {
  const portrait = new THREE.Vector3();
  const target = new THREE.Vector3();
  const { smoothstep } = THREE.MathUtils;
  let time = 0;
  let nextCue = 0;
  let transition = 0;

  function sample(seconds, position, lookAt) {
    const t = parameter(seconds);
    const vertical = 1 - smoothstep(camera.aspect, .56, 1.30);
    positions.getPoint(t, position);
    targets.getPoint(t, lookAt);
    if (vertical > 0) lookAt.lerp(portraitTargets.getPoint(t, portrait), vertical);
    const normalFov = THREE.MathUtils.lerp(57, 82, vertical);
    const wide = smoothstep(seconds, overview.widenFrom, overview.arrive) *
      (1 - smoothstep(seconds, overview.holdUntil, overview.closeBy));
    // Use the horizontal field during the hold so the bed and desk stay in frame together.
    const wideFov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(54 * Math.PI / 180) / camera.aspect));
    return THREE.MathUtils.lerp(normalFov, Math.max(normalFov, wideFov), wide);
  }

  function frame(fade = 0) {
    const fov = sample(time, camera.position, target);
    camera.lookAt(target);
    const exterior = time >= windowPass.outside && time <= windowPass.returning ||
      time >= windowPass.approach && time <= windowPass.inside && camera.position.z < windowZ;
    return { fov, exterior, fade };
  }

  function restart() {
    time = nextCue = transition = 0;
  }

  function resetFrame(delta) {
    const previous = transition;
    transition = Math.min(resetDuration, transition + delta);
    const progress = transition / resetDuration;
    const fade = smoothstep(progress, 0, .44) * (1 - smoothstep(progress, .56, 1));
    if (progress < .5) return { fov: camera.fov, fade };
    if (previous < resetDuration / 2) actions.reset();
    return frame(fade);
  }

  return {
    sample,
    start: restart,
    update(delta) {
      if (transition < resetDuration) return resetFrame(delta);
      const next = time + delta;
      if (next >= previewDuration) {
        restart();
        return resetFrame(delta);
      }
      const cue = cues[nextCue];
      if (cue && next >= cue[0]) {
        const [at, kind, value] = cue;
        time = at;
        // Hold at the mark if the real gift assets and particles are still warming.
        const shot = frame();
        if (actions[kind](value) !== false) nextCue++;
        return shot;
      }
      time = next;
      return frame();
    },
  };
}

