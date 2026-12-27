import { buffer, clamp, cos, ease, mix, runCycles, sin, strideLength, TAU, unitX, unitY } from "./drawing";

type Point = [number, number];
type Offset = { x: number; y: number };
type Paint = string | CanvasGradient;
type JourneyOptions = {
  air: CanvasRenderingContext2D;
  mask: CanvasRenderingContext2D;
  sprites: Record<string, HTMLImageElement>;
  noise: (x: number, y: number) => number;
  halo: (x: number, y: number, radius: number, opacity: number, color: string) => void;
  riderCenter: Offset;
  panFromTrail: (progress: number) => number;
  exitOffset: Offset;
  shotOffset: Offset;
};
type JourneyFrame = {
  chosen: number;
  forestEpoch: number;
  streetAge: number;
  transition: { sourceIndex: number; time: number; duration: number } | null;
  departure: number;
  ripples: { x: number; y: number; start: number }[];
};

// Timing informed by the 3.5 m/s trials in Fukuchi et al. (2017),
// https://doi.org/10.6084/m9.figshare.4543435. Distances and angles
// here are fitted to the traveller's proportions in painting units.
const footOffset = 3.6;
const toeOff = .31;
const landingDepth = 32;
const contactDepth = (p: number) => landingDepth - p * strideLength;
// One vertical cycle per step. The hips catch the weight before
// mid-stance and continue rising after the heel has lifted.
const stepHeights = [
  [0, 77.6], [.10, 75.1], [.265, 72.8], [.40, 74.1],
  [.60, 79.1], [.78, 81.8], [.90, 80.35], [1, 77.6],
];
// Stride fraction, toe depth, sole clearance and foot pitch. The heel
// trails the knee on recovery and the shoe sweeps back before contact.
const footPath = [
  [0, landingDepth, 0, -.145],
  [.06, contactDepth(.06), 0, 0],
  [.14, contactDepth(.14), 0, .02],
  [.20, contactDepth(.20), 0, .15],
  [.25, contactDepth(.25), 0, .36],
  [toeOff, contactDepth(toeOff), 0, .79],
  [.35, -35.8, 1.85, 1.035],
  [.40, -43.8, 7.2, 1.28],
  [.45, -48.5, 14, 1.48],
  [.50, -49, 21, 1.69],
  [.55, -45, 25, 1.8],
  [.60, -36, 24, 1.75],
  [.65, -25.6, 20.5, 1.56],
  [.70, -13.3, 15, 1.23],
  [.75, .6, 9, .86],
  [.80, 15, 5, .5],
  [.85, 28, 5, .15],
  [.90, 36.7, 5.3, -.105],
  [.95, 38.3, 3.45, -.19],
  [1, landingDepth, 0, -.145],
];

export const feedingStart = 2.36;
const swallowAt = 3.025;

// The paddle, hull, camera and wake all use time since entering the lake.
// Integrate a smooth velocity pulse analytically, so a dropped frame or
// a seek cannot change the distance travelled in a stroke.
const paddlePeriod = 2.7;
const samplesPerSecond = 60;
export function paddleMotion(seconds: number) {
  const cycles = seconds / paddlePeriod;
  const p = cycles - Math.floor(cycles);
  const stroke = p - .36 * sin(2 * TAU * p) / (2 * TAU);
  // Start loading as the blade bites. Hull speed peaks during the draw
  // and eases back to a glide after the blade has left the water.
  const catchAt = .12, peak = .302, release = .495;
  const integral = (a: number,b: number) => {
    const u = clamp((p-a)/(b-a));
    return (b-a)*u**3*(1-.5*u) + Math.max(0,p-b);
  };
  // Most thrust bleeds off at release. The remaining momentum decays
  // through recovery. Preserve the original travel per 2.7 s cycle.
  const tail = .22;
  const area = .5 * (release - catchAt + tail * (1 - release));
  const drive = integral(catchAt,peak) - (1-tail)*integral(peak,release)
    - tail*integral(peak,1);
  const distance = seconds + paddlePeriod * .46 * (drive / area - p);
  return { stroke, distance };
}

export function createJourney({ air, sprites, mask, noise, halo, riderCenter, panFromTrail, exitOffset, shotOffset }: JourneyOptions) {
  const jawWash = buffer(240,208), jawMask = buffer(240,208);
  jawMask.setTransform(4,0,0,4,120,80);
  // Fixed-time launch sites keep detached spray independent of frame rate
  // and allow the lake to be paused or sought without a particle history.
  const launches: { time: number; distance: number; x: number; depth: number; angle: number }[] = [];
  let releaseIndex = -1;
  // The first pair of drops leave together, the last two drain more slowly.
  const dripDelays = [3, 6, 14, 23];
  const reflectedRunner = buffer(96,174);
  const stagWash = buffer(air.canvas.width,air.canvas.height);
  // Feather the painted fabric once. Each section follows its own bone,
  // leaving the soft light across the arm independent of the wrist angle.
  let sleeveWeave: HTMLCanvasElement, shoulderWeave: HTMLCanvasElement;
  let farSleeve: HTMLCanvasElement, farShoulder: HTMLCanvasElement;
  const packEdge = new Path2D(
    "M0 514 H178 Q180 581 210 651 Q192 667 177 700 C136 740 134 743 128 855 " +
    "L119 1015 0 1045 V1536 H1024 V0 H0Z",
  );
  let stagCoat: HTMLCanvasElement, legFur: HTMLCanvasElement;

  // Keep the joint coordinates in the original artwork's units while
  // sampling smaller sprite sheets sized for their maximum painted scale.
  function sheet(image: HTMLImageElement, width: number, height: number) {
    return (ctx: CanvasRenderingContext2D,
      x: number, y: number, w: number, h: number,
      dx: number, dy: number, dw: number, dh: number) => {
      const sx = image.naturalWidth / width;
      const sy = image.naturalHeight / height;
      ctx.drawImage(image, x*sx, y*sy, w*sx, h*sy, dx, dy, dw, dh);
    };
  }
  const fabricTile = sheet(sprites.traveler, 1024, 1536);
  const stagTile = sheet(sprites.stag, 1254, 1254);
  const coatTile = sheet(sprites.broadside, 1774, 887);

  // Feather the two areas where the painted coat overlaps articulated legs.
  // The belly, saddle, tail and the silhouette of the back stay opaque.
  function prepareCoat() {
    const panel=buffer(900,370);
    coatTile(panel,540,340,900,370,0,0,900,370);
    panel.globalCompositeOperation="destination-out";
    for(const [x,y,w,h] of [[766,657,106,131],[1254,650,82,103]]){
      panel.save();
      panel.translate(x-540,y-340);
      panel.scale(w,h);
      const edge=panel.createRadialGradient(0,0,0,0,0,1);
      edge.addColorStop(0,"#000");
      edge.addColorStop(.44,"#000b");
      edge.addColorStop(1,"#0000");
      panel.fillStyle=edge;
      panel.fillRect(-1,-1,2,2);
      panel.restore();
    }
    const fur=buffer(156,108);
    coatTile(fur,742,492,156,108,0,0,156,108);
    fur.globalCompositeOperation="destination-in";
    const ends=fur.createLinearGradient(0,0,156,0);
    ends.addColorStop(0,"#0000");
    ends.addColorStop(.19,"#000");
    ends.addColorStop(.63,"#000");
    ends.addColorStop(1,"#0000");
    fur.fillStyle=ends;
    fur.fillRect(0,0,156,108);
    legFur=fur.canvas;
    return panel.canvas;
  }
  function prepareFabric(){
    function patch(x: number,y: number,w: number,h: number,top: number,bottom: number,scale=.25){
      const ctx=buffer(Math.ceil(w*scale),Math.ceil(h*scale), { willReadFrequently: true });
      ctx.scale(ctx.canvas.width/w,ctx.canvas.height/h);
      ctx.imageSmoothingQuality="high";
      fabricTile(ctx,x,y,w,h,0,0,w,h);
      ctx.globalCompositeOperation="destination-in";
      const feather=ctx.createLinearGradient(0,0,0,h);
      feather.addColorStop(0,top ? "transparent" : "black");
      feather.addColorStop(top,"black");
      feather.addColorStop(bottom,"black");
      feather.addColorStop(1,"transparent");
      ctx.fillStyle=feather;
      ctx.fillRect(0,0,w,h);
      return ctx.canvas;
    }
    sleeveWeave=patch(724,642,162,425,.15,.79);
    shoulderWeave=patch(530,412,395,400,0,.49);
    // Keep the cool light and folds from the shaded side of the jacket.
    // Stop inside the backpack edge so it cannot rotate with the elbow.
    farSleeve=patch(63,670,63,282,.14,.8,1);
    farShoulder=patch(40,514,190,216,0,.22,1);
  }

  // A single traveller shares the same hip, shoulder and contact anchors.
  return function drawJourney(t: number, tech: number, magic: number, lakeTime: number, progress: number, {
    chosen, forestEpoch, streetAge, transition, departure, ripples,
  }: JourneyFrame) {
    if (!sleeveWeave) prepareFabric();
    let c = air;
    function local(x: number, y: number, a: number, f: () => void) {
      c.save();
      c.translate(x, y);
      c.rotate(a);
      f();
      c.restore();
    }
    function fade(a: number, f: () => void) {
      if (a <= 0) return;
      c.save();
      c.globalAlpha *= clamp(a);
      f();
      c.restore();
    }
    function grad(x: number, y: number, u: number, v: number, ...colors: string[]) {
      const g = c.createLinearGradient(x, y, u, v);
      colors.forEach((s, i) => g.addColorStop(i / (colors.length - 1), s));
      return g;
    }
    function paint(p: string | Path2D, fill: Paint | null, edge?: Paint, w = 1) {
      if (typeof p === "string") p = new Path2D(p);
      if (fill) {
        c.fillStyle = fill;
        c.fill(p);
      }
      if (edge) {
        c.strokeStyle = edge;
        c.lineWidth = w;
        c.stroke(p);
      }
    }
    function oval(x: number, y: number, rx: number, ry: number, color: Paint | null, a = 0, edge?: Paint, w?: number) {
      const p = new Path2D();
      p.ellipse(x, y, rx, ry, a, 0, TAU);
      paint(p, color, edge, w);
    }
    function line(points: number[][], color: Paint, w = 1) {
      const p = new Path2D();
      for (const [x, y] of points) p.lineTo(x, y);
      paint(p, null, color, w);
    }
    function beam(a: Point, b: Point, draw: (length: number) => void) {
      local(...a, Math.atan2(b[1] - a[1], b[0] - a[0]), () =>
        draw(Math.hypot(b[0] - a[0], b[1] - a[1])),
      );
    }
    function along(a: Point, b: Point, u: number): Point {
      return [mix(a[0], b[0], u), mix(a[1], b[1], u)];
    }
    // Time is in seconds. Local axes are in the painting's 1040 × 585 space.
    const fract = (v: number) => v - Math.floor(v);
    const ramp = (a: number, b: number, p: number) => ease(clamp((p - a) / (b - a)));
    // Prop visibility follows the actual route. Inferring a lake visit
    // from 1 - tech - magic can flash a canoe on rounding error alone.
    const source = transition?.sourceIndex;
    const cut = transition ? clamp(transition.time / transition.duration) : 1;
    const lake = chosen === 0 ? cut : source === 0 ? 1 - cut : 0;
    const wood = chosen === 2 ? cut : source === 2 ? 1 - cut : 0;
    const ink = ease(lake);
    const boating = ramp(0.36, 0.62, lake),
      riding = ramp(0.35, 0.66, wood);
    const blend = (a: number, b: number, d: number) => mix(mix(b, d, riding), a, boating);
    const dismount = source === 2 && chosen === 0;
    const toStreet = source === 2 && chosen === 1;
    const leaving = toStreet || dismount;
    const boarding = chosen === 2 && transition !== null;
    const shortcut = boarding && source === 0;
    const away = 1 - wood;
    const boardingFromStag = dismount ? ramp(0, 0.11, wood) : 0;
    const seated = mix(
      ramp(0.62, 0.932, lake),
      ramp(0.552, 0.763, lake),
      boardingFromStag,
    );
    // The direct crossing needs a clean gap between the gunwale and hooves.
    const hull = shortcut ? ramp(.445,.335,wood) : ramp(.455,.61,lake);
    const oar = ramp(.815,.925,lake);
    const mount = leaving ? ramp(toStreet ? .60 : .535,.45,away)
      : ramp(shortcut ? .45 : .39,.56,wood);
    const flight = (p: number, a: number, b: number) => sin(Math.PI * clamp((p - a) / (b - a))) ** 2;
    const leap = flight(wood, boarding ? .265 : .338, .66),
      stepOut = flight(lake, 0.32, 0.62);
    const preparation = leaving ? flight(away,.185,.35) : 0;
    const launch = boarding ? flight(wood,.165,.30) : 0;
    const jump = mix(
      Math.max(leap, stepOut),
      ramp(0.337, 0.448, lake) * ramp(0.596, 0.474, lake),
      boardingFromStag,
    );
    const bronze = "#f5b469",
      black = "#100f1a";
    // C1 Hermite curve, including the wrap. Duplicated end pose closes each track.
    function trackPose(keys: number[][], time: number, tangentAt?: (time: number, axis: number) => number | undefined) {
      const p = fract(time),
        i = keys.findIndex((k) => k[0] > p) - 1;
      const a = keys[i],
        b = keys[i + 1],
        prev = keys[i - 1] || keys.at(-2)!,
        next = keys[i + 2] || keys[1];
      const span = b[0] - a[0],
        u = (p - a[0]) / span;
      return a.slice(1).map((_, k) => {
        const j = k + 1;
        const left = tangentAt?.(a[0], k) ?? (b[j] - prev[j]) / (b[0] - prev[0] + (i === 0 ? 1 : 0));
        const right = tangentAt?.(b[0], k) ??
          (next[j] - a[j]) / (next[0] - a[0] + (i === keys.length - 2 ? 1 : 0));
        return (
          mix(a[j], b[j], ease(u)) +
          span * u * (1 - u) * (left * (1 - u) - right * u)
        );
      });
    }
    const stride = fract(runCycles(streetAge));
    const stepPhase = 2 * TAU * stride;
    const runWeight = ramp(.35, .96, tech);
    // Narrow the jacket and trouser sections without moving planted feet.
    // Release the adjustment before the rider or boat shares the transform.
    const runnerWidth = 1 - .065 * runWeight * ramp(.35,0,Math.max(lake,wood));
    const bounce = 1 - ramp(.02, .55, jump);
    function compression(delay: number) {
      const [height] = trackPose(stepHeights, 2 * stride - delay);
      return bounce * (77 - height);
    }
    const load = compression(0);
    // Tuck back into the airborne pose when leaving the running cycle.
    const neutralHeight = mix(70.6, 77, bounce);
    const runH = neutralHeight - load;
    // The shoulders settle just after the hips, followed by the pack.
    const chestHeight = neutralHeight + .15 - .97 * compression(.038);
    const torsoY = (runH - chestHeight) * runWeight;
    // The pelvis settles over the loaded leg, with the shoulders following later.
    const roll = cos(TAU * (stride - .16));
    function rowingPose(seconds: number) {
      const { stroke, distance } = paddleMotion(seconds);
      const row = stroke * TAU;
      const resistance = ramp(.102,.19,stroke)*ramp(.49,.33,stroke);
      // The stroke controls shoulder rotation, torso lean and hull surge.
      // Arm lengths are independent of the stroke and the waterline.
      const [pull, torso, surge] = trackPose([
        [0, .32, .27, -2],
        [.08, .24, .246, -2.8],
        [.24, -.051, .103, .8],
        [.405, -.414, -.038, 3.8],
        [.495, -.48, -.063, 4.1],
        [.62, -.317, .034, 3],
        [.765, .035, .152, 1.15],
        [.92, .259, .253, -1],
        [1, .32, .27, -2],
      ], stroke);
      const tilt = torso - .032*resistance + .014*sin(row-.8);
      return { stroke, distance, row, resistance, pull, tilt, surge };
    }
    const pose = rowingPose(lakeTime);
    const { stroke, distance, row, resistance, pull, tilt, surge } = pose;
    const stow = ramp(.997,.875,lake);
    const liftOff = chosen !== 0 ? flight(lake,.61,.86) : 0;
    const splashDown = chosen === 0 ? flight(lake,.563,.735) : 0;
    // Only the difference from the tracking camera's mean pace rocks
    // the skiff forward in the frame, even when the shot is held.
    const bx = 678 + 4.2 * (distance - lakeTime),
      by =
        452 + 2.2*liftOff + 1.7*resistance -
        surge * 0.54 +
        1.4 * sin(row) +
        0.55 * sin(2 * row) +
        4 * flight(lake, 0.592, 0.812) +
        boardingFromStag *
          (3.7 * flight(lake, 0.594, 0.676) - 2.1 * flight(lake, 0.68, 0.792));
    const rocking =
      -.018*resistance + .016*liftOff - .009 * cos(row) -
      0.004 * sin(2 * row) +
      boardingFromStag *
        (0.021 * flight(lake, 0.57, 0.705) - 0.011 * flight(lake, 0.7, 0.846));
    // Swing lags the load. The lamp and its broken reflection use the
    // same angular displacement, including the settling overshoot.
    const swing = .052*sin(row-.64) - 1.9*rocking
      + (chosen === 0 ? .19*flight(lake,.63,.81)-.10*flight(lake,.785,.97)
        : -.155*flight(lake,.58,.79)+.08*flight(lake,.48,.61));
    const hipOffset = 8 - 32 * seated;
    // Clamp the handoff at the resting pose for the rest of this visit.
    // Breathing and blinking continue on the independent scene clock.
    const age = Math.max(0,t - forestEpoch);
    const brake = clamp((age - 1.42) / .93);
    const departing = toStreet ? ramp(.32,.56,away) : 0;
    const rest = ease(brake) * (1-departing);
    const hoofTime = Math.min(1.42, age) + .93 * (brake - brake**3 + .5 * brake**4);
    const gait = fract((hoofTime + departing*.35 - 1.35) / .675 + .504), phase = gait * TAU;
    const breath = sin(2.28 * age);
    const beat = Math.min(5.1, Math.max(0,age - feedingStart));
    const presence = chosen === 2 ? 1 : ramp(.60,1,wood);
    // Reach into the front of the hoodie, draw the fruit past the hem
    // and only then extend the forearm. Leave a beat for the deer to notice.
    // Release the fruit and turn the head with a soft start and finish.
    // The head follows the hand with its own timing.
    const gesture = (from: number,to: number) => {
      const u = clamp((beat-from)/(to-from));
      return u*u*u*(10+u*(6*u-15));
    };
    const reachOut = gesture(.81,1.84)*presence;
    const offer = reachOut * gesture(4.47,3.53);
    // Reach into the hoodie only to take the apple. Once the deer has
    // eaten, let the fingers unfurl and lower the right hand onto the thigh.
    const reachFruit = ramp(1.22,.26,beat)*presence;
    const closeGrip = gesture(.69,.38)*presence;
    // Ease out of the release into a single return stroke. The forearm
    // starts to roll once the fingers have cleared the muzzle.
    const lower = gesture(3.04,4.49);
    const pronate = ramp(3.16,4.34,beat);
    const turnHead = gesture(.63,1.98) * gesture(4.78,3.78) * presence;
    const nibble = gesture(1.82,2.39) * gesture(3.55,3.06) * presence;
    const eat = ramp(2.51,swallowAt,beat);
    const chew = sin(15*beat)*ramp(2.38,2.63,beat)*ramp(4.1,3.66,beat);

    // A launch, an extended suspension, foreleg compression and a gathered
    // suspension. The shoulder and pelvis flex in opposite directions.
    const [heave, runningPitch, neckBase] = trackPose(
      [
        [0, -1, -0.069, 0.042, 0.083],
        [0.123, 7, -0.141, 0.04, 0.055],
        [0.244, 0, -0.127, 0.129, -0.044],
        [0.406, -10, -0.045, 0.168, -0.09],
        [0.51, -6, 0.016, 0.146, -0.045],
        [0.644, 7, 0.066, 0.093, 0.056],
        [0.79, 1, -0.008, 0.03, 0.097],
        [0.92, -4, -0.066, 0.016, 0.105],
        [1, -1, -0.069, 0.042, 0.083],
      ],
      gait,
    );
    // Keep the spine low as the hind legs drive the body forward.
    const foreLoad = flight(age,1.51,1.99);
    const rearLoad = flight(age,1.82,2.32);
    const rise = mix(.76 * heave, .85 * breath, rest) + 3*foreLoad + 2*rearLoad + 2*preparation;
    const pitch = mix(runningPitch, -.014 + .007 * breath, rest) + .045*(foreLoad-rearLoad);
    const neck = neckBase + 0.027 + 0.215 * (0.5 - 0.5 * cos(phase + 0.22));

    // The rider folds at contact, then opens at extension. Head follows later.
    const rideAngle = (p: number) =>
      mix(0.232 + 0.046 * cos(p - 0.86) - 0.056 * cos(2 * p + 0.46), .092 + .175*offer + .05*reachFruit + .016*breath, rest);
    const trailX = 674,
      trailY = 455;
    const approach = 1 - ramp(.38,.61,wood);
    const exit = leaving ? ramp(.367,.633,away) : 0;
    const bound = leaving ? exit : approach;
    const stagX = trailX + rest * 1.34 * sin(1.86 * age);

    const settle =
      5 * flight(wood, 0.637, 0.704) - 2 * flight(wood, 0.703, 0.775);
    const vault = boarding ? 10 * flight(wood,.42,.62) : 0;
    const stagY = trailY - 110 + rise + settle - vault;
    // Stay centred over the saddle, not the hindquarters. Flexion at the
    // hips absorbs the second beat without separating the pelvis and saddle.
    const seatX = stagX + 0.8 + 1.2 * sin(phase - 0.65);
    const seatY = trailY - 118 + rise * 0.86 + 1.1 * sin(2 * phase - 1.62) + settle;
    // Let the hips slow slightly during loading and drive forward
    // again at toe-off, independently of the tracking camera.
    const hipRunX = 674 - 1.1 * roll + .85 * bounce * cos(stepPhase + .92);
    const x =
      mix(
        mix(hipRunX, mix(hipRunX, seatX, ramp(0.51, 0.66, wood)), riding),
        bx + hipOffset,
        boating,
      ) -
      13 * jump;
    const crouch = 7 * flight(lake, 0.54, 0.78);
    // Push up out of the saddle before the stag accelerates away.
    const release = boardingFromStag * flight(lake, 0.34, 0.568);
    // Ballistic transfer: take off at ~20.02s, uncoil the legs on the
    // downslope, and let the knees absorb the impact on the moving hull.
    const arc = clamp((lake - 0.35) / 0.244);
    const brace = boardingFromStag * flight(lake, 0.523, 0.631);
    const landingY = by - 76 + 74 * seated + crouch;
    const arcY =
      mix(
        mix(seatY, 340, ramp(0.33, 0.4, lake)),
        mix(389, landingY, ramp(0.562, 0.594, lake)),
        arc,
      ) -
      4 * 66 * arc * (1 - arc);
    const weight = boardingFromStag * ramp(0.322, 0.356, lake);
    // Land pelvis first over the saddle. Keep the legs tucked until the
    // stag has arrived below the rider, regardless of the last running foot.
    const arcHeight = boarding ? 64*leap : toStreet ? 61*leap : 19*jump;
    const pushOff = boarding && !shortcut ? 5*launch : 0;
    const y = mix(
      blend(landingY, 455 - runH, seatY) - arcHeight + pushOff + 4*preparation,
      arcY + 4.5 * brace,
      weight,
    );
    const lean =
      blend(
        0.095 +
          seated * (tilt - 0.095) +
          0.42 * sin(Math.PI * seated) +
          crouch * 0.018,
        0.145 + .012 * cos(stepPhase - 2.35) + .012 * cos(TAU*stride - .28),
        rideAngle(phase),
      ) +
      0.115 * jump + .18*preparation + .12*launch;
    const sx = 58 * sin(lean);
    // The upper arms and clavicles share a single pair of opposed swings.
    // Project the turn of the rib cage from behind the runner's right side.
    const strideAngle = TAU*stride;
    // Finish the last swing during takeoff, regardless of which foot
    // was down when the viewer chose the forest.
    const fromStreet = boarding && source === 1 && wood < .96;
    const gather = fromStreet ? ramp(.262,.49,wood) : 0;
    function sampleStep(p: number) {
      const [depth, clearance, a] = trackPose(
        footPath,
        p,
        // Match the pavement speed throughout stance while the foot rolls.
        (time, axis) => time <= toeOff || time === 1 ? [-strideLength, 0][axis] : undefined,
      );
      // The toe lifts around the heel at contact. Round the change of
      // pivot only in mid-air so the knee doesn't jerk as the shoe levels.
      const pitch = sin(a);
      const heelRoll = .5 * (Math.hypot(pitch, .12 * flight(p, .75, .97)) - pitch);
      return { p, depth, clearance, a, heelRoll };
    }
    const leftStep = sampleStep(stride);
    const rightStep = sampleStep(fract(stride + .5));
    // The right arm leads exactly while the left foot is farther up
    // the street. Both arms pass neutral as the feet pass one another.
    // The feet separate by just under 87 units. Clipping that peak would
    // hold the arm still for several frames as the shoulder changes course.
    const lead = (leftStep.depth - rightStep.depth) / 87;
    const armSwing = mix(lead, -.84, gather);
    const shoulderSwing = mix(.8 * lead + .2 * cos(strideAngle + .68), -.84, gather);
    const turn = runWeight * shoulderSwing * (1-gather);
    const yaw = .175 * turn;
    // Pivot the last part of the forward reach about the far clavicle.
    // The yoke and backpack follow the ribs, the sleeve rolls a bit farther.
    const nearReach = runWeight*(1-gather)*ramp(-.65,1,shoulderSwing);
    const extraTurn = .043*nearReach;
    const chestWidth = cos(yaw) + .345*sin(yaw) + extraTurn;
    const slope = -.32*sin(yaw);
    // Counter the hip's lateral travel at shoulder height so it doesn't
    // cancel the near shoulder's forward reach. Pivot at the spine.
    const chestDrift = runWeight*(.36*cos(strideAngle)+.78*sin(strideAngle))
      + 2.75*(1-chestWidth) + .48*turn + 16.15*extraTurn;
    function shoulderPose(side: number, drive: number, shrug: number): { rollX: number; rollY: number; shoulder: Point } {
      const rollX = (side>0 ? 2.08 : 1.25)*drive + (side>0 ? 3.75*nearReach : 0);
      const rollY = -(side>0 ? 1.24 : .74)*shrug - (side>0 ? 1.04*nearReach : 0);
      const across = side*16.15 + 2.75 + (side<0 ? 5.2*oar : 0);
      const lateral = across*chestWidth + chestDrift + rollX;
      const height = -50.5 + across*slope + .3*side + rollY;
      return {
        rollX, rollY,
        shoulder: [lateral*cos(lean)-height*sin(lean),lateral*sin(lean)+height*cos(lean)],
      };
    }
    const upperSpan = 26;
    function paddleArm({ stroke, pull, row }: ReturnType<typeof rowingPose>, pivot: Point, stow: number) {
      const reach = ramp(.16,.025,stroke) + ramp(.85,.985,stroke);
      const lift = ramp(.371,.537,stroke)*ramp(.99,.685,stroke);
      const gripAngle = pull + .637;
      const bladeAngle = mix(gripAngle + .38*lift - .098*reach, 1.41, stow);
      // Clear the water before the recovery moves the paddle forward.
      const extract = ramp(.335,.50,stroke)*ramp(.75,.55,stroke);
      const foreAngle = .414 - gripAngle - .13*reach - .48*extract;
      const drawElbow = [pivot[0]+upperSpan*sin(pull),pivot[1]+upperSpan*cos(pull)];
      const foreSpan = 20.5;
      const grip: Point = [
        mix(drawElbow[0]+foreSpan*cos(foreAngle),31,stow),
        mix(drawElbow[1]+foreSpan*sin(foreAngle),-2,stow),
      ];
      const onShaft = (offset: number): Point => [grip[0]+offset*sin(bladeAngle),grip[1]+offset*cos(bladeAngle)];
      // The far grip sits against the sternum. Both grips stay on the
      // same rigid shaft while the right hand sweeps past the knee.
      const upper = onShaft(-29), handle = onShaft(-32);
      // Only the blade changes its projected reach as it enters the lake.
      const bottom = onShaft(50.3 + 4.4*cos(row-.93) + 2.5*flight(stroke,.03,.465));
      return { gripAngle, bladeAngle, drawElbow, grip, upper, handle, bottom };
    }
    const { gripAngle, bladeAngle, drawElbow, grip, upper, handle, bottom } =
      paddleArm(pose, shoulderPose(1,0,0).shoulder, stow);
    // Rotate the far sleeve from the back of the shoulder. The forearm
    // folds forward out of sight on the other side of the jacket.
    const guideShoulder = [-16*cos(lean)+50*sin(lean),-16*sin(lean)-50*cos(lean)];
    const sweep = .323 - .72*pull;
    const guideElbow = [guideShoulder[0]-upperSpan*sin(sweep),guideShoulder[1]+upperSpan*cos(sweep)];
    // Intersect the shaft with the slanting waterline below the near gunwale.
    const edgeX = (u: number) => by + 22.5 - 0.216 * (u - bx);
    const depthAt = (tx: number, ty: number, angle: number) =>
      (ty - edgeX(tx)) / (1 + .216 * Math.tan(angle));
    // The hoodie opening moves with the waist as the rider leans.
    const waist = 16*cos(lean)+13*sin(lean);
    const waistY = 16*sin(lean)-13*cos(lean);
    const rein = [mix(35+1.8*sin(phase-.6),33,rest),mix(-22+1.6*sin(phase-1.15),-27.8+.45*breath,rest)];
    const withdraw = 6 * ramp(2.81,3.34,beat) * reachOut;
    // Clear the slanted seam as the apple comes out.
    const toSeam = sin(Math.PI*reachFruit)**2;
    const presenting = [
      mix(waist+6.8,52,reachOut) - 10.35*reachFruit - withdraw - 5.4*toSeam,
      mix(waistY+1.8,-15.4+.6*breath,reachOut) - 2.5*reachFruit - 2.35*toSeam
        - 2.4*flight(beat,.95,1.86)*presence + .69*withdraw,
    ];
    // The right trouser leg and the resting hand share the same anchors.
    const rightHip: Point = [8+2*riding,0], rightKnee: Point = [27,25+1.3*sin(phase-.55)];
    const thighAngle = Math.atan2(rightKnee[1],rightKnee[0]-rightHip[0]);
    // Place the heel of the palm on the upper contour of the trousers.
    // The knuckles follow the taper from hip to knee and curl over the edge.
    const thigh = along(rightHip,rightKnee,.29);
    const lap: Point = [thigh[0] + 9.8*sin(thighAngle),thigh[1] - 9.8*cos(thighAngle)];
    const tucked = ramp(.23,.97,reachFruit);
    const apple = [presenting[0]+4.8+2.3*tucked, presenting[1]-5.4+2.5*tucked];
    const fruitSize = 1 - eat;
    let mouth: Point | null = null;
    const nose = [x + apple[0] + 3.6 + withdraw, y + apple[1] - 6.25 - .69*withdraw + 1.35*eat];

    // Keep the muzzle on its own timing while the wrist arcs below it.
    const arcOffset = sin(Math.PI*lower);
    const palm = [
      mix(presenting[0],lap[0],lower) - .45*arcOffset,
      mix(presenting[1],lap[1],lower) - 1.55*arcOffset,
    ];

    c.save();
    c.globalAlpha = 1;
    c.lineCap = "round";
    c.lineJoin = "round";
    // Accelerate gently into the extended suspension, then settle at contact.
    // The tracking camera catches up over the recovery, more slowly than
    // the initial thrust. Keep the leaf litter in this same projection.
    const drive = ramp(0.135, 0.51, gait) - ramp(0.51, 1, gait);
    const spring = 1 - 0.011 * drive * (1-rest) * ramp(0.65, 1, wood);
    c.translate(854, 344);
    c.scale(spring, spring);
    c.translate(-854, -344);
    const center = c
      .getTransform()
      .transformPoint(new DOMPoint(x + sx * 0.5, y + torsoY - 34));
    riderCenter.x = (center.x * unitX) / c.canvas.width;
    riderCenter.y = (center.y * unitY) / c.canvas.height;

    function trailShadow(cx: number, cy: number, w: number, h: number, tint: string, angle = -0.16, opacity = 0.82) {
      local(cx, cy, angle, () => {
        c.scale(1, h / w);
        halo(0, 0, w, opacity, tint);
      });
    }
    const forestSpeed = 257 / 0.675;
    function street(z: number, lateral: number) {
      const q = 1 / (1 + z * 0.00265);
      return [854 + (lateral - 180) * q, 344 + 111 * q, q];
    }
    fade(tech, () => {
      trailShadow(674, 457, 53, 10, "1,5,10", -0.45, 0.72);
    });
    // Leaf litter and cast shadows move with the hooves in the tracking plane.
    fade((1-rest) * ramp(0.31, 0.84, magic), () => {
      // Pools of sunlight travel with the contact plane. Project their
      // footprints through the same perspective as the feet and dust.
      for (let i = 0; i < 18; i++) {
        const z = fract(i * .618034 - hoofTime * forestSpeed / 914) * 914 - 193;
        const lane = (noise(i*7, 37) - .5) * 212;
        const [px,py,q] = street(z,lane);
        fade(ramp(410,100,z) * ramp(-193,-122,z), () => {
          trailShadow(px, py, 78*q, 16*q, "94,35,54", -.29, .30);
          for(let k=0;k<5;k++){
            const s = q * (.46 + .65 * noise(i,k));
            trailShadow(px + (k-2)*14*q, py + (21*noise(i,k+14)-21)*q,
              29*s, 6*s, "255,225,148", -.26, .32);
          }
        });
      }
      for (let j = 0; j < 320; j++) {
        const dx = fract(j * 0.618034 - (hoofTime * forestSpeed) / 755) * 755 - 193;
        const spread = (noise(j * 4, 18) - 0.5) * 399;
        const [px, py, q] = street(dx, spread);
        const w = noise(j * 7, 80) * q;
        fade(
          0.86 *
            ramp(546, 106, dx) *
            ramp(-193, -125, dx) *
            ramp(199, 87, Math.abs(spread)),
          () => {
            if (j % 7 === 0)
              trailShadow(
                px,
                py,
                (44 + 20 * w) * q,
                (4 + 4 * w) * q,
                "99,43,48",
                -0.29,
                0.61,
              );
            else {
              oval(px, py, 1 + w * 3, 0.5 + w, "#78373261", -0.21);
              oval(
                px + 0.24,
                py - 1,
                1 + w * 2.6,
                0.4 + w * 0.74,
                ["#ffe0a8", "#ffbbab", "#fff5cb", "#b57352"][j % 4],
                sin(j * 47) * 0.64,
              );
            }
          },
        );
      }
    });
    // Project taps from the painting into the moving boat's frame.
    let wave = 0;
    if (hull && ripples.length) {
      const lamp = c.getTransform().transformPoint(new DOMPoint(bx+95,by+30));
      for (const drop of ripples) {
        const age = t - drop.start;
        const dx = lamp.x*unitX/c.canvas.width - drop.x;
        const dy = lamp.y*unitY/c.canvas.height - drop.y;
        const offset = Math.hypot(dx,dy*3.5) - 39*age;
        wave += 8*sin(.27*offset)*Math.exp(-Math.abs(offset)/43)*ramp(4,1,age);
      }
    }
    function skiff(front: boolean) {
      const t = lakeTime;
      const drift = 1 - ramp(0.39, 0.63, lake);
      local(bx - 86 * drift * drift, by + 18 * drift * drift, rocking, () => {
        c.transform(0.91, -0.127, 0, 1, 0, 0);
        if (!front) {
          // Broken reflected lamplight, cast shadow and wake.
          for (let j = 0; j < 55; j++) {
            const u = j / 55;
            const a = noise(j * 2, t * 0.93);
            oval(
              -31 + 16 * sin(j * 71 + t),
              17 + u * 49,
              126 * (1 - u) + 8,
              1.65,
              "rgba(3,10,24," + 0.65 * (1 - u) + ")",
              -0.072,
            );
            oval(
              97 - 26*sin(swing) + wave*cos(u*9) +
                sin(j*7+2*t)*(8 + 7*resistance) + 4*sin(row-9*u),
              4 + u * 110,
              (4 + 13 * u + 8*resistance) * a + 0.3,
              0.8 + 1.3 * a,
              "rgba(255,182,83," + a * (1 - u) + ")",
            );
          }
          for (let i = 0; i < 82; i++) {
            const u = fract(i * 0.279 + distance * 0.23),
              w = i % 2 ? 1 : -1;
            const px = 118 - u * 355,
              py = -9 + u * 53 + w * (10 + u * 27) + 1.5 * sin(131 * u + i);
            // Break up the reflections underneath the paddle. Long gold
            // strokes across the foam read as a second hard waterline.
            const glint = ramp(0, 25, Math.abs(py + .08*px - 24));
            fade((.08+.92*glint) * (0.18 + 0.65 * noise(i * 13, t)) * sin(u * Math.PI), () => {
              line(
                [
                  [px, py],
                  [px - 4 - 19 * glint * noise(i, 8), py + 1.6],
                ],
                i % 3 ? "#d1f4ff" : "#ffce87",
                0.45 + (i % 4) * 0.35,
              );
            });
          }
          // Widening wakes behind the stern. Wavelets stay in the water as
          // the boat draws away, with their spacing set by the paddle drive.
          for (let j = 0; j < 44; j++) {
            const u = fract(j * 0.618034 + distance * .21);
            const side = j % 2 ? 1 : -1;
            const px = -100 - 206 * u;
            const py = 16 + 19 * u + side * (10 + 28 * u) + 2 * sin(j * 17 + t);
            fade(.58 * sin(Math.PI * u) * (.45 + .55 * noise(j * 7,t)), () => {
              const wave = new Path2D();
              wave.moveTo(px, py);
              wave.quadraticCurveTo(px - 18, py + side * 3, px - 33 - u * 28, py + side * 3 + 5);
              paint(wave, null, j % 5 ? "#b1ddf6" : "#ffddaa", .55 + j % 3 * .27);
            });
          }
          c.drawImage(sprites.canoe, -178, -62, 331, 110.33);
          // Reveal the lantern only once the stag has cleared the bow.
          fade(dismount ? ramp(0.61, 0.725, lake) : 1, () => {
            paint("M74 -8 Q80 -67 98 -66 Q107 -65 105 -59", null, "#251921", 3.3);
            paint("M75 -8 Q81 -66 98 -66 L105 -64", null, bronze, 0.9);
            local(104, -60, swing, () => {
              line(
                [
                  [0, -3],
                  [0, 11],
                ],
                "#3d1d16",
                1.5,
              );
              halo(0, 21, 68, 0.56 + 0.09 * sin(t * 3), "255,145,28");
              halo(0, 21, 28, 0.78, "255,209,88");
              oval(
                0,
                21,
                11,
                14,
                grad(
                  -11,
                  0,
                  11,
                  0,
                  "#f58622",
                  "#ffdd72",
                  "#fff9cd",
                  "#ffcb55",
                  "#ef7c15",
                ),
                0,
                "#87411e",
                1,
              );
              for (let q = -2; q <= 2; q++)
                paint(
                  "M" + q * 2 + " 8 Q" + q * 7 + " 22 " + q * 2 + " 34",
                  null,
                  "#a9451577",
                  0.65,
                );
              for (const a of [8, 34])
                oval(0, a, 6, 1.8, "#6a3217", 0, bronze, 0.7);
              line(
                [
                  [0, 35],
                  [0, 41],
                ],
                "#fda73f",
                1.5,
              );
            });
          });
        } else {
          // The near gunwale obscures the hips and feet, even when the boat rocks.
          c.clip(
            new Path2D("M-178 -27 Q-143 9 -38 4 Q80 2 150 -36 L160 45 H-180Z"),
          );
          c.drawImage(sprites.canoe, -178, -62, 331, 110.33);
        }
      });
    }
    // Moonlit ripples pass the hull in depth. Distant streaks are short
    // and slow, near glints cross the viewer faster and disappear astern.
    fade(hull, () => {
      for (let j = 0; j < 134; j++) {
        const z = fract(j * .618034 - distance / 9) * 630 - 205;
        const q = 1 / (1 + .00285 * z);
        const spread = (noise(8*j,14) - .5) * 515;
        const px = 917 + (spread - 234) * q;
        const py = 358 + 108 * q + 1.1 * sin(j*7 + lakeTime*2);
        const size = (.35 + noise(j,41)) * q;
        if (py > 578 || px < 315 || px > 1025) continue;
        fade(ramp(420, 165, z) * ramp(-201, -122, z) *
            (.28 + .34 * noise(j*3, lakeTime*.76)), () => {
          oval(px,py, 11 * size, .7*q, j%4 ? "#97cee9" : "#ffcd80", -.045);
          oval(px-7*q,py+2*q, 3 * size, .44*q, "#fff1cb", -.04);
          if (j%13 === 1) {
            oval(px,py-1.4*q, 3.4*size, 1.45*q, "#ffb261", -.17 + .34*sin(j));
            oval(px+5*q,py-2*q, 2*size, 1.2*q, "#ffe6ad", -.49);
          }
        });
      }
      skiff(false);
    });
    // A low veil of spray follows the old hull on the direct crossing.
    if (shortcut && wood > .295 && wood < .585) {
      const u = (wood-.295)/.29;
      fade(sin(Math.PI*u)**2, () => {
        trailShadow(bx,by,175,31,"200,231,255",-.14,.56);
        for (let i=0;i<35;i++) {
          const dx = (noise(i,25)-.5)*330;
          const py = by-dx*.14-(16+49*noise(i,7))*4*u*(1-u);
          oval(bx+dx*(.7+u),py,1.5+noise(i,44)*5,1,"#dfedffbc",-.24);
        }
      });
    }
    // Stretch the last gold reflection along the vanishing line. Cyan
    // takes over at the leading edge before the first shoe lands.
    if (chosen === 1 && lake > .23 && lake < .68) {
      const u = (.68-lake)/.45;
      fade(.71*sin(Math.PI*u)**2, () => {
        trailShadow(bx+83,by+17,94,16,"255,197,108",-.19,.48);
        for (let i=0;i<12;i++) {
          const px = bx+93-7*i+5*sin(i*8), py = by+6+5*i;
          const len = (12+114*u)*(.5+noise(i,18));
          const dx = len * (854-px)/(py-344);
          const glow = grad(px,py,px+dx,py-len,"#ffd58a00","#ffd58ac9","#86efffc9","#64eaff00");
          line([[px,py],[px+dx,py-len]],glow,1.1+noise(i,32)*2);
        }
      });
    }
    // Four-beat collected gallop. The offsets leave a short free flight after
    // the leading forefoot releases. Positions below are relative to the saddle.
    function stag() {
      const animal = sprites.stag, sideCoat = sprites.broadside;
      if(!stagCoat)stagCoat=prepareCoat();
      // IK operates in the longitudinal plane. Project the skeleton only after
      // solving, so shortening toward the horizon cannot change the bone lengths.
      // A slightly wider hind stance separates the two silhouettes at small
      // sizes. Keep hoof, contact shadow and dust on the same track.
      // Turn across the trail in the last short step. Foreshorten depth
      // and separate the feet on the far side of the animal.
      const yaw = 1.05 + .29 * rest;
      const groundAt = (z: number,side: number): Point => [
        trailX + z * sin(yaw) + side * 13 * cos(yaw),
        trailY - z * .25 * cos(yaw) + side * 5 * sin(yaw),
      ];
      const project = ([z,y]: Point,side: number) => {
        const point=groundAt(z-stagX,side);
        point[0] += (stagX - trailX) * clamp((trailY - y)/90);
        point[1] += y-trailY;
        return point;
      };
      const bodyPoint = (dx: number, dy: number): Point => [
        stagX + dx * cos(pitch) - dy * sin(pitch),
        stagY + dx * sin(pitch) + dy * cos(pitch),
      ];
      const support = 0.277,
        travel = forestSpeed * 0.675;
      type Leg = {
        side: number; fore: boolean; fold: number;
        root: Point; joint: Point; knee: Point; fetlock: Point; tip: Point;
      };
      const legs: Leg[] = [];
      for (const side of [-1, 1])
        for (const fore of [false, true]) {
          const p = fract(gait - (fore ? 0.504 : 0) - (side > 0 ? 0.09 : 0));
          const root = bodyPoint(
            (fore ? 49 : -53) + 5 * cos(TAU * (p + 0.04)),
            fore ? 21 : 18,
          );
          const reach = fore ? 89 : -20;
          const [dx, height, strideFold] = trackPose(
            [
              [0, reach, 0, 0],
              [0.14, reach - 0.14 * travel, 0, 0],
              [support, reach - support * travel, 0, 0],
              [0.35, fore ? 11 : -111, 19, 0.29],
              [0.435, fore ? 12 : -130, fore ? 27 : 46, fore ? 0.86 : 0.3],
              [0.538, fore ? 26 : -114, fore ? 34 : 49, fore ? 1 : 0.49],
              [0.69, fore ? 57 : -72, fore ? 37 : 40, 0.92],
              [0.782, fore ? 95 : -33, fore ? 36 : 34, 0.46],
              [0.859, fore ? 117 : -10, fore ? 30 : 27, 0.12],
              [0.938, reach + 14, 12, 0.05],
              [1, reach, 0, 0],
            ],
            p,
          );
          const plantWeight = ramp(fore ? 1.42 : 1.61,fore ? 2.15 : 2.35,age)*(1-departing);
          const fold = strideFold * (1-plantWeight);
          const plant = (fore ? 54 : -59) - side * 10;
          const z = mix(p <= support ? reach - p * travel : dx, plant, plantWeight);
          const ground = trailY;
          const tip: Point = [
            stagX + z,
            ground -
              (p <= support ? 0 : Math.max(0, height)) * (1-plantWeight) +
              settle * fold -
              vault,
          ];
          const fetlock: Point = [tip[0] - 3 + fold * 6, tip[1] - 8 + 2 * fold];
          // Stifle points forward, hock back. Foreleg folds at the carpus.
          // Solve a fixed-length three-link limb. Choose how much of the bend
          // goes into the distal pair, then solve two intersecting triangles.
          const [upper, lower, cannon] = fore ? [25, 30, 28] : [32, 37, 33];
          const d = Math.hypot(fetlock[0] - root[0], fetlock[1] - root[1]);
          const direction = Math.atan2(
            fetlock[1] - root[1],
            fetlock[0] - root[0],
          );
          // The scapula glides under the fur at full extension.
          const span = Math.min(d, upper + lower + cannon - 0.65);
          root[0] += (d - span) * cos(direction);
          root[1] += (d - span) * sin(direction);
          const available = upper + lower + cannon - span;
          const distal = Math.max(
            Math.abs(lower - cannon) + 0.25,
            Math.abs(span - upper) + 0.45,
            Math.min(
              span + upper - 0.45,
              lower +
                cannon -
                available * (fore ? 0.052 + 0.53 * fold : 0.38 + 0.14 * fold),
            ),
          );
          const law = (a: number, b: number, c: number) =>
            Math.acos(
              Math.max(-1, Math.min(1, (a * a + b * b - c * c) / (2 * a * b))),
            );
          const turn = fore ? 1 : -1;
          const angle = direction + turn * law(span, upper, distal);
          const joint: Point = [
            root[0] + upper * cos(angle),
            root[1] + upper * sin(angle),
          ];
          const shin =
            Math.atan2(fetlock[1] - joint[1], fetlock[0] - joint[0]) -
            turn * law(distal, lower, cannon);
          const knee: Point = [
            joint[0] + lower * cos(shin),
            joint[1] + lower * sin(shin),
          ];
          legs.push({ side, fore, root, joint, knee, fetlock, tip, fold });
          const [hx,hy] = groundAt(z,side);
          trailShadow(
            hx,
            hy,
            15,
            4,
            "59,20,29",
            -0.52,
            0.93 * ramp(28, 0, ground - tip[1]),
          );
          if ((p < support || rest === 1) && vault < 0.35)
            oval(hx, hy + 0.3, 6.5, 1.75, "#512220bd", -0.23);
          // Keep each impact in the ground frame, including its trailing dust.
          if (p < 0.48 && bound < 0.0001) {
            const u = p / 0.48,
              [px, py] = groundAt(reach - p * travel,side);
            fade((1-rest) * sin(Math.PI * u) ** 0.65, () => {
              trailShadow(
                px - 8 * u,
                py - 5 * u,
                23 * u + 2,
                8 * u + 0.5,
                "255,212,153",
                -0.18,
                0.62,
              );
              for (let j = 0; j < 7; j++) {
                const size = 1 + (j % 3) * 0.56;
                oval(
                  px - (j * 4 + 6) * u,
                  py + 4 * u - (6 + ((j * 11) % 17)) * sin(Math.PI * u),
                  size,
                  size * 0.48,
                  j % 2 ? "#fff3c8" : "#ffbc9d",
                  u * 6 + j * 4,
                );
              }
            });
          }
        }
      trailShadow(stagX, trailY, 123, 14, "74,27,31", -.053, 0.66 + rise * 0.018);
      function limb({ side, fore, root, joint, knee, fetlock, tip, fold }: Leg) {
        [root, joint, knee, fetlock, tip] = [root, joint, knee, fetlock, tip].map(
          (a) => project(a, side),
        );
        const far = side < 0;
        // A pair of smooth contours wraps the entire leg, including the
        // hock and fetlock. Light and fibre direction run through the joints.
        const weightShift = side * rest * sin(1.86 * age + (fore ? 0 : .62));
        root[0] += fore ? 3 : -1;
        joint[0] += 1.8 * weightShift;
        if (fore) {
          knee[0] += rest * (2.5 - 1.65*weightShift);
        } else {
          joint[0] = mix(joint[0],root[0],.25 * rest);
          knee[0] -= rest * (6.2 - 1.5*weightShift);
        }
        const points = [root,along(root,joint,.53),joint,along(joint,knee,.46),
          along(joint,knee,.89),knee,along(knee,fetlock,.11),
          along(knee,fetlock,.69),fetlock,along(fetlock,tip,.67)];
        const radius = fore
          ? [14.3,11.6,8.35,6.25,4.18,4.48,3.22,2.37,3.01,2.96]
          : [17.3,17.8,13.2,9.14,4.1,5.16,3.84,2.43,3.33,3.1];
        function edge(k: number) {
          return points.map(([x,y],i): Point =>{
            const a=points[Math.max(i-1,0)],b=points[Math.min(i+1,points.length-1)];
            const d=Math.max(.01,Math.hypot(b[1]-a[1],b[0]-a[0]));
            const offset=radius[i]*k*(far ? .94 : 1);
            return [x+offset*(b[1]-a[1])/d,y-offset*(b[0]-a[0])/d];
          });
        }
        function contour(path: Path2D,pts: Point[]){
          path.lineTo(...pts[0]);
          for(let j=1;j<pts.length-1;j++)
            path.quadraticCurveTo(...pts[j],...along(pts[j],pts[j+1],.5));
          path.lineTo(...pts.at(-1)!);
        }
        function strip(inner: number,outer: number,color: Paint) {
          const shape=new Path2D();
          contour(shape,edge(inner));
          contour(shape,edge(outer).reverse());
          shape.closePath();
          paint(shape,color);
          return shape;
        }
        // The same pearl and lavender undertones as the flank, with
        // reflected amber light toward the road. Recess the far pair.
        const outline=strip(-1,1,grad(...root,...tip,...(far ?
          ["#988072","#ae968d","#bfaaa0","#ccafa0","#a8816c"] :
          ["#b29ba0","#b6a1ab","#cbb8b8","#dfcac0","#c7a48c"])));
        c.save();
        c.clip(outline);
        // Carry the actual grain of the flank into the upper leg. Give
        // the sunward edge a soft roll instead of a stripe of white.
        fade(far ? .17 : .48,()=>beam(root,knee,len=>{
          c.drawImage(legFur,-4,-24,len+10,48);
        }));
        strip(-1,-.42,"#7355661c");
        strip(-1,-.8,"#723f3a16");
        strip(.05,.96,far?"#ffe6c81c":"#fff1e425");
        strip(.54,.95,far?"#ffeccf26":"#fff5dc2b");
        strip(.91,1,"#ffc78261");
        const ridge=edge(-.87);
        const glint = new Path2D();
        glint.moveTo(...ridge[4]);
        glint.quadraticCurveTo(...ridge[5],...ridge[6]);
        paint(glint,null,"#a2705668",.69);
        // Short tapered tufts of hair follow the muscle of the thigh.
        const outer=edge(1), inner=edge(-1);
        for(let j=0;j<72;j++){
          const u=fract(j*.618), k=.9*noise(12,j)+.05;
          const start=j<48 ? j%4 : 4+j%4;
          const anchor=(i: number)=>along(inner[i],outer[i],k);
          const middle=anchor(start+1);
          const from=along(anchor(start),middle,u);
          const tuft=new Path2D();
          tuft.moveTo(...from);
          tuft.quadraticCurveTo(...along(from,middle,.64),...along(middle,anchor(start+2),u*.66));
          paint(tuft,null,j%3?"#fff5de32":"#71435a26",.48);
        }
        c.restore();
        local(...tip, -0.165 + fold * 0.96, () => {
          paint(
            "M-4 -.7 L-5 -5 Q-2 -7 2 -6 L6 -1 Q4 1 -4 -.7Z",
            grad(-4, -5, 4, 0, "#a36031", "#f2b655", "#74391e"),
            "#613522",
            0.65,
          );
          paint("M1 -5 L3 -1", null, "#ffd785", 0.83);
        });
      }
      // The side saddle and dapples belong to the broadside illustration.
      // Separate the tail at the dock so it hangs under its own weight.
      function coat(mask: string) {
        c.save();
        c.clip(new Path2D(mask));
        c.drawImage(sideCoat,0,0,1768,887);
        c.restore();
      }
      function feedingHead() {
        // Lead the turn with the base of the neck. The muzzle describes a
        // foreshortened arc about the poll. Move the whole head to take the
        // apple rather than stretching the snout to meet a moving hand.
        const a = turnHead + .033*sin(TAU*turnHead);
        const arch = gesture(.41,1.76)*gesture(4.8,3.37)*presence;
        const sway = mix(phase, age * 1.5, rest);
        const facing = cos(Math.PI*a), front = sin(Math.PI*a);
        const dx = (20.3 - 2.5*nibble)*facing;
        const dy = 11.2 + 6.6*front + 2.4*a + 1.7*nibble;
        const pollX = mix(stagX+88 + 1.35*sin(sway) - 6.4*arch + 1.7*front, nose[0]-dx, nibble);
        const pollY = mix(stagY-44 - 4.5*flight(beat,3.11,4.05)*presence + 1.4*sin(sway-.3) - 10.5*arch + 4*(1-rest)*neck, nose[1]-dy, nibble) + .28*chew;
        const muzzleX = pollX + dx, muzzleY = pollY + dy;
        mouth = [muzzleX-x, muzzleY-y];
        const ivory = "#fff4da";
        // One curved throat and mane anchored to the shoulder, with the
        // upper end tucked under the skull. The crest follows the bend.
        const baseX = stagX+47, baseY = stagY-2;
        const napeX = pollX - 5*facing, napeY = pollY + 5;
        const crest = [stagX+60+7*arch,stagY-29-4*arch];
        const neckPath = new Path2D();
        neckPath.moveTo(stagX+18,stagY-5);
        neckPath.bezierCurveTo(stagX+43,stagY-26,crest[0]-5,crest[1]+4,napeX-13,napeY-5);
        neckPath.bezierCurveTo(napeX-3,napeY-17,napeX+10,napeY-10,napeX+11,napeY+1);
        neckPath.bezierCurveTo(napeX+11,napeY+24,stagX+81+3*arch,stagY+6,stagX+66,stagY+24);
        neckPath.lineTo(baseX-11,baseY+10);
        neckPath.closePath();
        paint(neckPath,grad(baseX,baseY-32,napeX+8,napeY+26,"#ffefd1","#fff3e0","#e1c3b6","#fff5e5"));
        c.save();
        c.clip(neckPath);
        c.globalAlpha*=.71;
        stagTile(c,612,226,294,155,baseX-32,napeY-12,83,74);
        c.globalAlpha/=.71;
        // A warm contact shadow under the jaw ties the cheek to the throat.
        const shadow=c.createRadialGradient(pollX-3,pollY+4,4,pollX-3,pollY+4,24);
        shadow.addColorStop(0,"#73392bc7");shadow.addColorStop(.48,"#92534172");shadow.addColorStop(1,"#be8c6200");
        c.fillStyle=shadow;c.fillRect(pollX-30,pollY-18,58,50);
        for(let i=0;i<24;i++){
          const k=i/24;
          const tuft=new Path2D();
          tuft.moveTo(napeX-7+17*k,napeY-5+9*k);
          tuft.bezierCurveTo(napeX-15+20*k,napeY+10+13*k,crest[0]-2+15*k,crest[1]+14+15*k,
            baseX-22+31*k,baseY-5+22*k);
          paint(tuft,null,i%4===0?"#bd876030":"#fff9db5c",.45+.26*sin(i*73));
        }
        c.restore();
        // Loose locks lie over the crest instead of ending at the shoulder.
        for(let j=0;j<9;j++){
          const k=j/9, strand=new Path2D();
          strand.moveTo(napeX-10+6*k,napeY+1+5*k);
          const flutter = (1.4 + 3.2*(1-rest) + 2.8*rearLoad)*sin(8*age-3*k);
          strand.bezierCurveTo(napeX-22+6*k,napeY+21,stagX+54+6*k,stagY-30+12*k+flutter,
            stagX+27+8*k+flutter,stagY-12+3*k+.6*flutter);
          paint(strand,null,j%2?"#ffdaa8b8":"#fff3ddcc",.54+.41*sin(j*12));
        }
        local(pollX,pollY,0,()=>{
          // Independent rigid antlers, with the foremost tine lifted when
          // the head turns to avoid sweeping through the rider's shoulder.
          for(const side of [-1,1]){
            local(side*(4.4+2*front)-3*facing,-6+side*1.35*facing,side*(.065*a+.018*sin(2*age)) + (side<0?.32*a:0)-.065*facing,()=>{
              c.scale(.152,.152);
              c.translate(-855-side*24,-193);
              c.clip(new Path2D(side<0?
                "M310 -20H843L845 188L827 198 772 176 681 176 661 222H310Z":
                "M863 -20H1260V221H1040L1000 173 934 177 884 198 867 187Z"));
              c.drawImage(animal,0,0,1254,1254);
            });
          }
          for(const sign of [-1,1]) {
            local((7+2*front)*sign-3.1*facing,-2+sign*2*facing,sign*(.13*a + .29*flight(beat,2.55,2.93)+.34*flight(beat,.23,.83)+.08*sin(4*age+sign)),()=>{
              c.scale(sign,1);
              paint("M-2 2 Q4 -10 18 -9 Q12 6 -2 2Z",
                grad(1,0,15,-9,"#eca778",ivory,"#ffdfc3"),"#bb7956",.53);
              paint("M2 1 Q8 -7 16 -8 Q9 2 2 1","#b37866");
              paint("M4 1 Q9 -4 12 -5","#ecb299",ivory,.58);
              c.clip(new Path2D("M-2 2 Q4 -10 18 -9 Q12 6 -2 2Z"));
              c.translate(18,-10);
              c.scale(-.20,.18);
              coatTile(c,1351,144,103,76,0,0,103,76);
            });
          }
          // Isolate the jaw paint so only the edge over the neck feathers.
          // Preserve the outer contour against the sky and the nose.
          const headLayer=c;
          c=jawWash;
          c.resetTransform();
          c.clearRect(0,0,240,208);
          c.save();
          c.setTransform(4,0,0,4,120,80);
          c.lineCap=c.lineJoin="round";
          const mx=muzzleX-pollX,my=muzzleY-pollY;
          // Construct the two jaw edges perpendicular to the snout,
          // including the instant the nose crosses the centre of the face.
          const heading = Math.atan2(my,mx);
          const edge = (u: number,r: number): Point => [mx*u-r*sin(heading),my*u+r*cos(heading)];
          const cheek = new Path2D();
          cheek.moveTo(...edge(0,-12));
          cheek.bezierCurveTo(...edge(.51,-12),...edge(.69,-5.2),...edge(1,-5.4));
          cheek.quadraticCurveTo(...edge(1.31,0),...edge(1,5.2));
          cheek.bezierCurveTo(...edge(.61,6.1),...edge(.57,13.3),...edge(.04,12.4));
          cheek.bezierCurveTo(...edge(-.69,11),...edge(-.69,-11),...edge(0,-12));
          paint(cheek,grad(...edge(.3,-11),...edge(.3,12),"#c4957e","#f7ddbd","#fff9ed","#e4b997"));
          c.save();
          c.clip(cheek);
          // Ivory fur from the same painted coat as the shoulder. Shade
          // the underside of the jaw in head space as the muzzle turns.
          c.globalAlpha *= .72;
          coatTile(c,1264,232,177,147,-19,-17,44,40);
          c.globalAlpha /= .72;
          const shade=grad(0,-12,2,17,"#fff8ca96","#f1a35827","#76524954","#d9925577");
          c.fillStyle=shade;
          c.fillRect(-32,-16,64,50);
          for(let j=0;j<38;j++){
            const u=noise(4,j*5), r=19*noise(2,j*7)-9.5;
            const hair=new Path2D();
            hair.moveTo(...edge(u-.38,r));hair.quadraticCurveTo(...edge(u-.23,r*.84),...edge(u-.14,r*.76));
            paint(hair,null,j%4?"#ffffe648":"#a6654054",.36);
          }
          c.restore();
          const nx=-.26-.56*facing, ny=Math.sqrt(1-nx*nx);
          const feather=c.createLinearGradient(nx*5,ny*5,nx*13,ny*13);
          feather.addColorStop(0,"#fff");feather.addColorStop(.42,"#ffffffde");feather.addColorStop(1,"#ffffff00");
          // Protect the bridge and snout even when they project across
          // the crest. Only the posterior cheek can blend into the mane.
          jawMask.fillStyle=feather;
          jawMask.clearRect(-30,-20,60,52);
          jawMask.fillRect(-30,-20,60,52);
          const ridge=jawMask.createLinearGradient(...edge(.12,0),...edge(.57,0));
          ridge.addColorStop(0,"#ffffff00");ridge.addColorStop(1,"#fff");
          jawMask.fillStyle=ridge;
          jawMask.fillRect(-30,-20,60,52);
          c.globalCompositeOperation="destination-in";
          c.drawImage(jawMask.canvas,-30,-20,60,52);
          c.restore();
          c=headLayer;
          // Pale guard hairs run past the jaw into the mane.
          for(let j=0;j<23;j++){
            const u=11*noise(23,j)-5.5;
            const point=(r: number,d: number): Point =>[nx*r-ny*d,ny*r+nx*d];
            const hair=new Path2D();
            hair.moveTo(...point(7+noise(8,j)*2,u));
            hair.quadraticCurveTo(...point(11,u+.72),...point(13+noise(9,j)*2,u+1.7));
            paint(hair,null,j%4?"#fff3d64a":"#a2664538",.32);
          }
          c.drawImage(jawWash.canvas,-30,-20,60,52);
          fade(1,()=>{
            // One convex face, in skull coordinates. Longitude zero runs
            // from the crown, through the blaze, down to the nasal bridge.
            const yaw = Math.asin(.88*facing);
            const facePoint = (longitude: number, level: number): Point => {
              const ring = 12.3*Math.sqrt(1-((level-1)/15)**2);
              const crown = Math.max(0, 2-level);
              const theta = yaw + longitude;
              return [
                ring*sin(theta) - .49*crown*facing,
                level + 1.15*(cos(theta)-.65) + nibble*.36,
              ];
            };
            // Clip the eye along the turning horizon of the skull. An eye
            // passes behind the temple one edge at a time, with no dissolve.
            const blink = 1-.98*Math.max(flight(beat,.31,.49),flight(beat,2.31,2.76),
              flight(age % 4.7,3.96,4.22)*ramp(6,7,age));
            function eye(side: number) {
              const meridian = .81, half = .37;
              const inner = meridian-half;
              const outer = Math.min(meridian+half,Math.PI/2-side*yaw);
              if(outer<=inner) return;
              const point = (u: number,h: number): Point => facePoint(side*(meridian+half*u),3-.63*u+h);
              const limit = (outer-meridian)/half;
              const far = point(limit,0), near = point(-1,0);
              const width = Math.abs(far[0]-near[0]);
              if(width<.005) return;
              const [cx,cy] = point(0,0);
              const scale = width/8.2;
              const reveal = ramp(0,2.75,width);
              const upper = new Path2D(), aperture = new Path2D();
              for(let i=0;i<=16;i++){
                const u=mix(-1,limit,i/16);
                const h=(1-u*u)*(1.15-blink*3.94);
                const pt=point(u,h*reveal);
                if(i===0){upper.moveTo(...pt);aperture.moveTo(...pt)}
                else {upper.lineTo(...pt);aperture.lineTo(...pt)}
              }
              for(let i=16;i>=0;i--){
                const u=mix(-1,limit,i/16);
                aperture.lineTo(...point(u,(1-u*u)*(1.15+blink*1.04)*reveal));
              }
              aperture.closePath();
              const midX=(far[0]+near[0])/2;
              const rim=c.createRadialGradient(midX,cy,0,midX,cy,6.9);
              rim.addColorStop(0,"#79402fc9");rim.addColorStop(.56,"#b6785057");rim.addColorStop(1,"#e8c5a900");
              oval(midX,cy,6.9*scale,6*reveal,rim);
              c.save();
              c.clip(aperture);
              // Dark iris, horizontal pupil and a catchlight on the cornea.
              c.fillStyle=grad(0,cy-3,0,cy+2.5,"#24161b","#43231e","#a66d43");
              c.fillRect(-16,-3,32,12);
              const pupilX=mix(cx,midX,ramp(.08,.72,side*yaw));
              oval(pupilX,cy-.4,3.36*scale,1.85,"#20161a");
              oval(pupilX-1.25*scale,cy-1.36,.96*scale,.68,"#fff7d7");
              oval(pupilX+1.8*scale,cy+.84,.6*scale,.3,"#d7a477");
              c.restore();
              paint(upper,null,"#4d291e",.68*Math.min(1,scale*2));
              for(let j=0;j<4;j++){
                const theta=side*(.73+.09*j);
                const q=cos(yaw+theta);
                if(q>0)oval(...facePoint(theta,8-1.08*j),.75*q,.46,ivory);
              }
            }
            // Attach the inlay to the sloped forehead. Its long axis
            // follows the nose, including the pitch change during feeding.
            const tilt = Math.atan2(mx,my-2.4*facing*facing);
            const alongX=sin(tilt), alongY=cos(tilt);
            const brow = facePoint(0,-5.1);
            const surface = (u: number,v: number): Point => [
              brow[0]+alongX*u+alongY*v,
              brow[1]+alongY*u-alongX*v,
            ];
            const halfLength=3.8+.86*facing*facing;
            const halfWidth=2.06*(1-.43*facing*facing);
            const crown=surface(-halfLength,0), bridge=surface(halfLength,0);
            const left=surface(0,-halfWidth), right=surface(0,halfWidth);
            const blaze=new Path2D();
            blaze.moveTo(...surface(-halfLength-1,0));
            blaze.quadraticCurveTo(...surface(0,-3.4),...surface(halfLength+1,0));
            blaze.quadraticCurveTo(...surface(0,3.4),...surface(-halfLength-1,0));
            paint(blaze,grad(...crown,...bridge,"#fff3dc00","#fff0bc84","#fff3d600"));
            eye(-1);eye(1);
            const mark=new Path2D();
            mark.moveTo(...crown);mark.lineTo(...right);mark.lineTo(...bridge);
            mark.lineTo(...left);mark.closePath();
            paint(mark,grad(...crown,...bridge,"#fffacc","#ffdf70","#e6a04e"),"#ac7544",.45);
            const glint=new Path2D();
            glint.moveTo(...crown);glint.lineTo(...left);glint.lineTo(...bridge);
            paint(glint,"#fff9bdb3");
            local(mx,my,-.1*facing,()=>{
              c.translate(-.35*facing,0);
              oval(1,1.4+.8*chew+.75*flight(beat,2.52,2.99),5.64,3.06,grad(-1,-1,1,5,"#a46f53","#ffedcf","#d6966e"),-.2);
              paint("M-3 1 Q1 "+(2.8+1.3*chew)+" 6 -1",null,"#925854",.91);
              oval(.84*facing,-1.55,4.35,2.92,grad(-2,-4,0,2,"#8f5e4f","#39202a"),.12);
              oval(.84*facing-.68,-2.6,1.54,.61,"#ffe4c2",-.3);
              oval(-.52*facing,-1.5,1.41,.77,"#281616",-.25);
              paint("M-5 -.6 Q-1 2.25 3 -.1",null,"#ffd49d",.47);
            });
          });
        });
      }

      legs.filter(l=>l.side<0).forEach(limb);
      local(stagX,stagY,pitch*.55-.045,()=>{
        c.scale(.193,.193);
        c.translate(-1003,-443);
        local(717,470,-.28-.33*rest+.071*sin(age*2.6)
          +.10*(1-rest)*sin(phase-.6)+.14*flight(age,1.96,2.62)-.066*flight(age,2.52,3.18),()=>{
          c.scale(.78,.78);
          c.translate(-685,-454);
          coat("M0 265 H797 L697 440 Q611 521 554 548 L451 569 386 599 346 616 233 625 0 676Z");
        });
      });
      legs.filter(l=>l.side>0).forEach(limb);
      feedingHead();
      local(stagX,stagY,pitch*.55-.045,()=>{
        c.scale(.193,.193);
        c.translate(-1003,-443);

        c.clip(new Path2D(
          "M615 527 Q661 414 762 406 L852 414 1081 416 1221 355 " +
          "Q1381 344 1436 455 L1416 545 1368 580 Q1350 649 1294 658 " +
          "L1196 701 883 676 Q817 621 757 670 C695 676 612 625 615 527Z"));
        c.drawImage(stagCoat,540,340);
      });
    }
    // Keep the knee and shoe on the same projected leg throughout the stride.
    function socket(side: number) {
      // The hip above the advancing thigh follows the forward rotation
      // of the pelvis. The opposite shoulder leads the counter-swing.
      return side * (8 - 4.3*cos(TAU * (stride + .106)));
    }
    function solveLeg(side: number) {
      const { p, depth, clearance, a, heelRoll } = side < 0 ? leftStep : rightStep;
      const [toeX, toeY, scale] = street(depth, side * (footOffset - 1.65 * flight(p,.54,1)));
      // As the heel rises the sole turns towards the viewer. Account for
      // its projected length in both the boot and the ankle attachment.
      const angle = a - .14;
      const sole = ramp(.18, 1.45, a);
      const shoeScale = .67 + .24 * sole;
      const toeLift = clearance * scale + 23 * shoeScale * heelRoll;
      const ankle: Point = [
        toeX - 17 * shoeScale * cos(angle) + 6 * sin(angle) - hipRunX,
        toeY - 17 * shoeScale * sin(angle) - 6 * cos(angle) - toeLift - 455 + runH,
      ];

      // Solve in the direction of travel with the toe-to-ankle vector
      // rotated by the same angle as the foot. Project the resulting knee
      // relative to the two endpoints so it follows their line at extension.
      const forward = depth - 17*cos(a) + 6*sin(a);
      const down = runH - 6*cos(a) - 17*sin(a) - clearance - 22*heelRoll;
      const length = Math.hypot(forward, down);
      const bend = Math.sqrt(Math.max(0, 37**2 - length**2 / 4));
      const kneeZ = forward*.5 + down/length * bend;
      const kneeY = down*.5 - forward/length * bend;
      const q = 1 / (1 + .00265 * kneeZ);
      const ankleWeight = .5 * (1 + .00265 * forward) * q;
      const knee: Point = [
        mix(socket(side), ankle[0], ankleWeight) + (854 - hipRunX) * .00265 * (kneeZ - forward*.5) * q,
        (111 - runH + kneeY) * q - (111 - runH),
      ];
      return { p, ankle, knee, angle, toeX, toeY, clearance, shoeScale, sole };
    }
    const leftLeg = solveLeg(-1), rightLeg = solveLeg(1);
    fade(tech * (1 - jump), () => {
      for (const side of [-1, 1]) {
        const { p, toeX, toeY, clearance } = side < 0 ? leftLeg : rightLeg;
        // The contact patch rolls from the heel to the ball of the foot.
        const heel = 1 - ramp(0, toeOff, p) + ramp(.62, .94, p);
        const contactX = toeX - 2 - 11 * heel;
        const contactY = toeY + 2 * heel;
        trailShadow(
          contactX,
          contactY,
          17,
          4.3,
          "0,4,12",
          -0.18,
          0.7 * ramp(18, 0, clearance),
        );
        // Spray lags heel strike. Its origin continues down the same
        // projected street as the tile the foot has just left.
        if (p < .42) {
          const u = p/.42;
          const [px,py] = street(contactDepth(p) - 19, side * footOffset);
          fade(.54*(1-u)*ramp(0,.12,u), () => {
            for (let j=0;j<8;j++) {
              const z = u*(j%2 ? 1 : -1);
              const dx = z*(9+noise(j,2)*20) - 7*u;
              const dy = -4*u*(1-u)*(3+noise(j,5)*10) - .18*dx;
              oval(px+dx,py+dy,.72,.64+1.28*u,j%3 ? "#9eeaff" : "#fff0ca",z);
            }
            oval(px,py+1,4+19*u,1+2*u,null,-.2,"#80e5ff99",.8);
          });
        }
        if (p < toeOff)
          fade(sin((Math.PI * p) / toeOff), () => {
            halo(contactX, contactY, 9, 0.105, "71,210,241");
            line(
              [
                [contactX - 5, contactY + 1],
                [contactX + 5, contactY - 1],
              ],
              "#6af3ff55",
              1,
            );
          });
      }
    });
    // A single fabric silhouette wraps each chain. Bones are never stroked.
    // Cross sections overlap inside one nonzero fill, so even folded elbows
    // have no circular caps, cuffs or highlights at the internal pivot.
    function garment(start: Point, pivot: Point, end: Point, sleeve: boolean, side: number,
      { cuffScale = 1, taper = 0, elbowScale = 1, wristScale = 1 } = {}) {
      const w0 = sleeve ? 7.65 - .42*taper : 10.7 * runnerWidth,
        w1 = sleeve ? (6.9 - 1.12*taper) * elbowScale : 7.85 * runnerWidth,
        w2 = sleeve ? 5*cuffScale : 4.25 * runnerWidth;
      const outline = new Path2D();
      const length = (a: Point, b: Point) => Math.hypot(b[0] - a[0], b[1] - a[1]);
      const A = along(
        pivot,
        start,
        Math.min(0.55, 10 / Math.max(1, length(start, pivot))),
      );
      const B = along(
        pivot,
        end,
        Math.min(0.55, 10 / Math.max(1, length(end, pivot))),
      );
      const curve = (u: number) => along(along(A, pivot, u), along(pivot, B, u), u);
      const samples = [
        start,
        along(start, A, 0.52),
        A,
        ...[0.18, 0.34, 0.5, 0.66, 0.82].map(curve),
        B,
        along(B, end, 0.44),
        along(B, end, 0.78),
        end,
      ];
      const widths = [
        w0,
        w0 * 0.97,
        w1 * 1.07,
        w1 * 1.05,
        w1,
        w1,
        w1,
        w1,
        w1 * mix(1, wristScale, .45),
        w1 * 0.93 * mix(1, wristScale, .8),
        w2 * 1.08,
        w2,
      ];
      const point = (a: Point, b: Point, l: number, w: number): Point => {
        const dx = b[0] - a[0],
          dy = b[1] - a[1],
          d = Math.max(0.001, Math.hypot(dx, dy));
        return [a[0] + (dx * l - dy * w) / d, a[1] + (dy * l + dx * w) / d];
      };
      for (let i = 1; i < samples.length; i++) {
        const a = samples[i - 1],
          b = samples[i],
          w = widths[i - 1],
          v = widths[i];
        if (length(a, b) < 0.001) continue;
        outline.moveTo(...point(a, b, 0, -w));
        outline.lineTo(...point(b, a, 0, v));
        outline.lineTo(...point(b, a, 0, -v));
        outline.lineTo(...point(a, b, 0, w));
        outline.closePath();
        outline.moveTo(a[0] + w, a[1]);
        outline.arc(...a, w, 0, TAU);
        outline.closePath();
      }
      if (!sleeve && side < 0 && runWeight > 0) {
        // When the far thigh points into the scene its projected length
        // collapses. Carry the back panel down to the inseam instead of
        // letting the rounded top of the leg become the outside contour.
        const flex = ramp(31,12,pivot[1]);
        const left = start[0]-w0+.24;
        const back = new Path2D();
        back.moveTo(left+3.7,-6);
        back.lineTo(1,-6);
        back.lineTo(.5,12+4.4*flex);
        back.bezierCurveTo(left+7,11.5+2.8*flex,left-.7,9.2+.3*flex,left,2.6);
        back.quadraticCurveTo(left+.3,-2.5,left+3.7,-6);
        back.closePath();
        const inset = 1-runWeight;
        outline.addPath(back, new DOMMatrix([runWeight,0,0,runWeight,start[0]*inset,start[1]*inset]));
      }
      // The key light is above and to the right. The same light field
      // shades the whole sleeve, including its upper-arm occlusion pass.
      const [x0,y0] = start;
      const diffuse = sleeve
        ? grad(x0+17,y0-16,x0-9,y0+46,"#a84a29","#8c351e","#7c291a","#5a2019")
        : grad(x0+24,y0-12,x0-10,y0+76,"#242534","#1d1f2e","#151827","#0e101c");
      paint(outline, sleeve ? "#aa4e29" : "#323541");
      if (!sleeve && side > 0) fade(runWeight,()=>paint(outline,grad(0,0,0,24,"#151625","#32354100")));
      c.save();
      c.clip(outline);
      c.save();
      c.translate(-.63,.72);
      paint(outline, diffuse);
      c.restore();
      if (sleeve) {
        // Keep the weave at a fixed scale. The forearm cannot stretch
        // the shoulder texture by curling toward the chest.
        const weave = (a: Point,b: Point,w: number) => {
          beam(a,b,len=>{
            c.rotate(-Math.PI/2);
            c.drawImage(sleeveWeave,-w,-4,2*w,len+8);
          });
        };
        fade(.47 * (side < 0 ? 1-runWeight : 1),()=>{
          weave(start,pivot,8.1);
          weave(pivot,end,7.1);
        });
      }
      if (side < 0) {
        paint(outline, "#04061540");
        fade(runWeight, () => {
          paint(outline, sleeve ? "#1a0f1b96" : "#03091558");
          if (!sleeve) return;
          beam(pivot,end,len=>{
            c.rotate(-Math.PI/2);
            c.globalAlpha *= .41;
            c.drawImage(farSleeve,-8,-3,16,len+8);
          });
        });
      }
      if (!sleeve) fade(runWeight,()=>{
        paint(outline,grad(0,-3,0,17,"#10111def","#151726a6","#15172600"));
      });
      const cross =
        (pivot[0] - start[0]) * (end[1] - pivot[1]) -
        (pivot[1] - start[1]) * (end[0] - pivot[0]);
      const pressure = clamp(
        Math.abs(cross) / Math.max(1, length(start, pivot) * length(pivot, end)),
      );
      const sign = cross < 0 ? -1 : 1;
      fade(.36 * pressure * pressure, () => {
        for (const [offset, dy] of [
          [-4, 3],
          [2, 5],
          [7, -3],
        ]) {
          const from = point(pivot, end, offset, w1 * sign);
          const to = point(pivot, end, offset + dy, -0.34 * w1 * sign);
          const fold = new Path2D();
          fold.moveTo(...from);
          fold.quadraticCurveTo(
            ...point(pivot, end, offset + 2, 0.3 * sign * w1),
            ...to,
          );
          fold.lineTo(...point(pivot, end, offset + 2, w1 * sign));
          paint(fold, sleeve ? "#3e110e98" : "#020710ad");
        }
      });
      c.restore();
    }
    // The trouser waist turns less than the shoulders. Keep the cloth
    // under the hem as each femur swings through the pelvis in projection.
    const waistSpan = (7.35 + 7.5*(chestWidth-1)) * runnerWidth;
    const seatShift = -.57 + .58*roll;
    function leg(side: number) {
      const { knee: runKnee, ankle: runAnkle, angle, shoeScale, sole } = side < 0 ? leftLeg : rightLeg;
      const hip = [mix(side * rightHip[0], socket(side), tech), 0];
      const far = side < 0;
      const bootX = (far ? 2 : 14) + 1.2 * sin(phase - 1.08);
      const bootY = (far ? 46.3 : 58.8) + 1.5 * sin(phase - 0.85);
      const footX = 19 + side * 9 - hipOffset + 16 * ramp(0.6, 1, seated),
        footY = 70 - side * 1.5 - 69 * seated - crouch;
      const reachX = footX - hip[0],
        reach = Math.hypot(reachX, footY);
      const liftKnee = Math.sqrt(Math.max(0, 38 ** 2 - (reach * 0.5) ** 2));
      const knee: Point = [
        blend(
          hip[0] + reachX * 0.5 + (liftKnee * footY) / reach,
          runKnee[0],
          far ? 8 : rightKnee[0],
        ) +
          jump * (6 + side * 5) +
          6.3 * brace,
        blend(
          footY * 0.5 - (liftKnee * reachX) / reach,
          runKnee[1],
          far ? 21 + 1.3*sin(phase-.55) : rightKnee[1],
        ) -
          jump * (12 + side * 6) -
          4 * release,
      ];
      const ankle: Point = [
        blend(footX, runAnkle[0], bootX) -
          jump * 8,
        blend(footY, runAnkle[1], bootY) - pushOff - 4*preparation -
          jump * 16 -
          9 * release -
          4.5 * brace,
      ];
      // Let the outside boot arc around the saddle, clear of the seat.
      // Keep its knee between the hip and foot, then settle into the stirrup
      // just after the rider's weight transfers.
      if (!far && chosen === 2) {
        const clear = ramp(.315,.445,wood) * ramp(.695,.57,wood);
        const settle = ramp(0.52, 0.68, wood);
        knee[0] = mix(knee[0], 28 + 5 * settle, clear);
        knee[1] = mix(knee[1], 12 + 13 * settle, clear);
        ankle[0] = mix(ankle[0], 16 + 8 * settle, clear);
        ankle[1] = mix(ankle[1], 32 + 26 * settle, clear);
      }
      if (!far) fade(ramp(0.76, 1, riding) * (1 - jump), () => {
        const strap = new Path2D();
        strap.moveTo(12, 10);
        strap.quadraticCurveTo(19,22,ankle[0]-4,ankle[1]+4);
        paint(strap, null, "#613719", 3.3);
        paint(strap, null, "#f2bc72", 1);
      });
      const top: Point = [
        mix(hip[0], seatShift + side*waistSpan + (far ? 2.5*ramp(29,11,knee[1]) : 0), runWeight),
        runWeight*(2.2 + side*1.05*turn),
      ];
      garment(top, knee, ankle, false, side);
      local(...ankle, blend(-0.09, angle, 0.05 + side * 0.08 + 0.05 * sin(phase - 0.84)), () => {
        c.scale(1 - (1 - shoeScale) * tech - 0.38 * riding, 1);
        fade(runWeight * sole, () => {
          c.save();
          c.translate(0, 5);
          c.scale(1, sole);
          paint("M-6 0 Q-6 5 -3 5 L5 4 Q18 7 17 0Z", "#1a1f2c", "#636976", .7);
          line([[-2, 1], [-1, 4]], "#5a5d69", 1);
          line([[10, 1], [11, 4]], "#5a5d69", 1);
          c.restore();
        });
        paint(
          "M-5 -4 Q1 -2 5 -4 L9 1 Q20 1 17 6 Q8 8 -6 6Z",
          "#0b101c",
          "#60585b",
          0.85,
        );
        paint("M-6 5 Q7 8 17 5", null, "#a4a6a8", 1.45);
        line(
          [
            [1, 2],
            [6, 0],
            [12, 3],
          ],
          "#6c7281",
          1,
        );
        if (riding > 0.76 && !far)
          fade(ramp(0.76, 1, riding) * (1 - jump), () => {
            paint("M-2 -3 L-1 7 Q4 9 12 7 L11 -1",null,"#8d5421",2.6);
            paint("M-2 -3 L-1 7 Q4 9 12 7",null,"#f9ca7d",1.3);
          });
        if (tech > 0.01)
          fade(tech, () =>
            line(
              [
                [-5, 3],
                [2, 4],
              ],
              "#6af3ff",
              1.5,
            ),
          );
      });
    }
    // Keep the strap and the pack in the same frame, even when the
    // sleeve passes in front of the body between the two paint calls.
    function torsoLayer(draw: () => void, head = false) {
      local(0, 0, lean, () => {
        if (head) {
          c.translate(-.71*runWeight*cos(strideAngle + .115), 0);
        } else {
          // The yoke, straps and pack stay in one frame. Pivot at the hem.
          c.transform(chestWidth, slope, -chestDrift/50.5, 1, 0, 0);
        }
        c.scale(.061, .061);
        c.translate(-470, -1515);
        draw();
      });
    }

    function arm(side: number) {
      // One shoulder swing drives both segments of the running arm.
      const swing = side*armSwing;
      const advance = .5 + .5*swing;

      // The shoulder blade slides around the ribs. Let the sleeve cap
      // travel with the arm, and keep its inside edge under the pack strap.
      const drive = blend(
        0,
        side*shoulderSwing*(side>0 ? 1.34 : 2.55),
        .78*offer - .54*reachFruit + .08*breath,
      );
      const shrug = blend(
        0,
        .46*side*shoulderSwing + .09*cos(stepPhase-1.49),
        .87*offer - 1.06*reachFruit + .23*breath - (side>0 ? 1.12*lower : 0),
      );
      const running = (1-boating)*(1-riding);
      const {shoulder,rollX,rollY} = shoulderPose(side,drive,shrug);
      if(side<0){
        // Seat the far sleeve under the painted shoulder beside the strap.
        shoulder[0] -= (3.9 + 3.6 * advance) * running;
        shoulder[0]=mix(shoulder[0],guideShoulder[0],oar);
        shoulder[1]=mix(shoulder[1],guideShoulder[1],oar);
      }
      // The shoulder turns first, then the elbow. Let the wrist finish
      // its stroke just after the elbow starts to reverse.
      const follow = mix(advance, .5 + .5 * side * cos(strideAngle + .04), .4 * (1 - gather));
      const reach = follow + .68 * follow * (1 - follow);
      // The wrist travels farther in depth than the elbow.
      const depth = running * reach;
      const wristScale = 1 / (1 + .48 * depth);
      const elbowScale = mix(1, wristScale, .42);
      const handSize = (1 + .22 * running) * wristScale;
      const fistScale = .79 * handSize;
      // The elbow leaves the ribs with the shoulder, then catches the
      // wrist in projection as the forearm points down the street.
      const runElbow = side > 0
        ? along([19.5, -24.4], [45, -28], advance)
        : along([-30.9, -37.1], [-5.9, -33.4], advance);
      runElbow[1] += (side > 0 ? 10.5 : 16) * advance * (1 - advance);
      let runHand: Point;
      if (side > 0) {
        // Tuck the elbow toward the ribs in the second half of the reach.
        // Lower it slightly to preserve the projected upper-arm length.
        const tuck = ramp(.5, 1, advance);
        runElbow[0] -= 3.5 * tuck;
        runElbow[1] += 1.3 * tuck;
        // Start at an 85° bend and drive the fist diagonally ahead.
        // The wrist leads the elbow in depth and ends inside its outline.
        const fist = along([34, -25.05], [41.25, -36.5], reach);
        // The knuckles sit five units along the hand drawing. Work back
        // from that point so rotating the cuff cannot bend the fist path.
        const span = Math.hypot(fist[0] - runElbow[0], fist[1] - runElbow[1]);
        runHand = along(fist, runElbow, 5 * fistScale / span);
      } else {
        // The far elbow clears the left edge of the backpack while
        // the wrist travels in front of the ribs, behind the jacket.
        runHand = along([-12.5, -23.5], [10, -43], reach);
      }
      const target = side === 1 ? grip : upper;
      const hand: Point = [
        blend(
          mix(23 + side * 11, target[0], oar),
          runHand[0],
          side > 0 ? palm[0] : rein[0],
        ),
        blend(
          mix(-9, target[1], oar),
          runHand[1],
          side > 0 ? palm[1] : rein[1],
        ) -
          jump * 10,
      ];
      // Solve the saddle and transition poses before blending in the stroke.
      // At a short reach the elbow drops, keeping the hand clear of the chest.
      const dx = hand[0] - shoulder[0], dy = hand[1] - shoulder[1];
      const d = Math.max(.01, Math.hypot(dx,dy));
      const u = .5 + (29 ** 2 - 25 ** 2) / (2 * Math.max(100, d*d));
      const bend = Math.sqrt(Math.max(0, 29 ** 2 - (u*d)**2));
      const folding = side > 0 ? .83 : .95;
      const elbow: Point = [
        shoulder[0] + dx*u - dy/d * bend * folding,
        shoulder[1] + dy*u + dx/d * bend * folding,
      ];
      if(side>0){
        elbow[0] = mix(elbow[0],1.5,reachFruit);
        elbow[1] = mix(elbow[1],-24.5,reachFruit);
        // Bring the elbow back alongside the hip as the palm settles.
        // Leave a soft bend at the wrist with fingers pointing to the knee.
        // Lead with the elbow, staying low as it travels toward the hip.
        // Blending two IK solutions throughout the roll used to lift it
        // toward the ribs and kink the wrist midway through the reach.
        const repose = gesture(3.06,3.55)*riding;
        const lead = gesture(3.04,4.33);
        const forearmSlope = thighAngle + .272;
        const restX = lap[0]-27*cos(forearmSlope);
        const restY = lap[1]-27*sin(forearmSlope);
        elbow[0] = mix(elbow[0],mix(25.4,restX,lead),repose);
        elbow[1] = mix(elbow[1],mix(-18.65,restY,lower),repose);
      }
      const paddleElbow = side>0 ? drawElbow : guideElbow;
      elbow[0] = mix(elbow[0],paddleElbow[0],oar*(1-stow));
      elbow[1] = mix(elbow[1],paddleElbow[1],oar*(1-stow));
      elbow[0] = mix(elbow[0],runElbow[0],running);
      elbow[1] = mix(elbow[1],runElbow[1]-jump*5,running);
      // Keep a single curled hand during the vault. Bring the near elbow
      // back first, then rotate the forearm down into the pocket. The far
      // hand reaches forward behind the jacket before closing on the rein.
      if (fromStreet && gather > 0) {
        const near = side > 0;
        const settleArm = near ? ramp(.505,.885,wood) : ramp(.47,.655,wood);
        const entry: Point = near ? [1.5,-24.5] : [...elbow];
        const aim = near ? palm : rein;
        const lifted: Point = near ? [shoulder[0]-18,shoulder[1]+21] : [shoulder[0]+4,shoulder[1]+24];
        const socket = along(lifted,entry,settleArm);
        const bend = mix(near ? .26 : -.54,Math.atan2(aim[1]-entry[1],aim[0]-entry[0]),settleArm);
        const span = mix(near ? 18.5 : 22,Math.hypot(aim[0]-entry[0],aim[1]-entry[1]),settleArm);
        // Interpolate the turn and projected length separately so that
        // opposing wrist directions cannot collapse the forearm.
        const fx = runHand[0]-runElbow[0], fy = runHand[1]-runElbow[1];
        const angle = mix(Math.atan2(fy,fx),bend,gather);
        const length = mix(Math.hypot(fx,fy),span,gather);
        elbow[0] = mix(runElbow[0],socket[0],gather);
        elbow[1] = mix(runElbow[1],socket[1],gather);
        hand[0] = elbow[0]+length*cos(angle);
        hand[1] = elbow[1]+length*sin(angle);
      }
      // Tuck the top of the sleeve under the fabric yoke. The elbow stays
      // free to swing while the jacket covers the seam at every arm angle.
      // Draw the outside of the curled knuckles first, then the long cuff.
      const sleeveLead = side>0 ? (fromStreet ? ramp(.78,.58,wood) : running) : 0;
      const carry = fromStreet && side>0 ? ramp(.87,.72,wood) : sleeveLead;
      const closed = side > 0 ? carry : running;
      // The fist passes in front of the runner's ribs, beyond the visible
      // side of the jacket. Occlude it with the torso as it crosses that edge.
      const crossChest = sleeveLead*ramp(.42,.55,advance);
      fade(closed,()=>beam(elbow,hand,len=>{
        c.translate(len,0);
        // The thumb folds away from the camera. Only the narrow, shaded
        // edge of the fist is visible when it clears the sleeve.
        // The wrist follows the sleeve axis.
        c.scale(fistScale, 1.05 * handSize);
        paint("M-3 -2.46 Q.3 -2.12 2.75 -3.28 L4.78 -3.52 Q6.03 -3.61 6.78 -2.6 L7.83 -.92 Q8.12 .1 7.41 .96 Q7.33 2.39 5.82 2.39 Q4.93 3.74 2.93 3.12 L-3 2.09Z",
          grad(1,-3.36,2,3.2,"#e8a770","#cc8156","#984932","#622e27"),"#622f22",.48);
        paint("M1.35 -1.92 L4.4 -2.83 Q5.28 -3.06 6.11 -2.16",null,"#f8c68a99",.61);
        paint("M7.48 -.53 Q6.44 -1.37 5.83 -.66 M7.11 .96 Q6.01 -.18 4.93 .55 M5.77 2.27 Q4.35 1.12 3.26 1.61",null,"#673023",.68);
        paint("M4.24 .54 Q4.79 1.63 3.83 2.26 L1.61 2.31",null,"#854431",.49);
      }));
      const cuff = along(hand, elbow, .105-.059*sleeveLead);
      // Keep the running sleeve on the shoulder axis. Other poses
      // allow the joint to roll under the padded yoke.
      const sleeveTop: Point = side < 0 ? shoulder : [
        shoulder[0] - (1-running)*(.55*rollX*cos(lean) - .72*rollY*sin(lean)),
        shoulder[1] - (1-running)*(.55*rollX*sin(lean) + .72*rollY*cos(lean)),
      ];
      // The resting sleeve also flattens against the rider's thigh.
      const taper = side>0 ? riding*lower : 0;
      const cuffScale = (1 - .17*sleeveLead - .135*taper) * wristScale;
      const farFold = side<0 ? oar : 0;
      // Turn the hem of the far sleeve back under the backpack.
      const sleeveEnd = along(cuff,along(elbow,upper,.23),farFold);
      // Move the ribbing and the cut edge together. More of the wrist
      // falls behind the cuff as the forearm points into the street.
      const cuffOffset = sleeveLead * (1.95 + 2.65 * ramp(.1,.5,reach));
      if (sleeveLead > 0) {
        c.save();
        const a = Math.atan2(hand[1]-elbow[1],hand[0]-elbow[0]);
        const plane = new DOMMatrix().translate(...hand).rotate(a*180/Math.PI).scale(wristScale);
        const hem = new Path2D(), mask = new Path2D();
        const lip = cuffOffset + mix(6.7,-.34,sleeveLead);
        hem.moveTo(-160,-160);
        hem.lineTo(160,-160);
        hem.lineTo(160,-13);
        hem.lineTo(lip-12,-13);
        hem.quadraticCurveTo(lip-4,-6,lip-1.2,-4.6);
        hem.quadraticCurveTo(lip+1.2,0,lip-1.2,4.6);
        hem.quadraticCurveTo(lip-4,6,lip-12,13);
        hem.lineTo(160,13);
        hem.lineTo(160,160);
        hem.lineTo(-160,160);
        hem.closePath();
        mask.addPath(hem,plane);
        c.clip(mask);
      }
      garment(sleeveTop, elbow, sleeveEnd, true, side, { cuffScale, taper, elbowScale, wristScale });
      if (sleeveLead > 0) c.restore();
      // The strap and the pack are one painting. Fit only the fabric below
      // the strap to the swinging arm, with zero displacement at the seam.
      function cap(){
        torsoLayer(() => {
          const lift = Math.atan2(elbow[0]-shoulder[0],Math.max(1,elbow[1]-shoulder[1]));
          const shear = .29*lift + .042*rollX - .24*runWeight*(1-advance);
          const seamY = 526;
          c.save();
          const spread = .14 * nearReach;
          c.transform(1+spread, 0, shear, 1, -seamY*shear - 650*spread, 0);
          c.clip(new Path2D("M574 665 Q693 492 752 512 L784 515 L925 546 Q925 696 828 812 H624Z"));
          c.drawImage(shoulderWeave,530,412,395,400);
          c.restore();
          c.clip(new Path2D("M408 612 Q560 411 700 425 L780 477 L813 546 Q702 466 565 670 L553 687 Q519 658 456 654Z"));
          c.drawImage(sprites.traveler, 0, 0, 1024, 1536);
        });
      }
      if (side > 0 && running === 0) cap();
      const wristAngle = Math.atan2(hand[1]-elbow[1],hand[0]-elbow[0]);
      if (oar < 1) beam(elbow, hand, (l) => {
        c.translate(l + cuffOffset * wristScale, 0);
        c.scale(wristScale, cuffScale);
        c.globalAlpha *= 1 - oar;
        fade(1-sleeveLead,()=>{
          paint("M-7 -4.6 L-3 -4 -2 4 -7 4.8Z",grad(0,-5,0,5,"#a34322","#5a2017","#34171b"),"#44191a",.45);
          paint("M-6 -3.6 L-6 3.6 M-4.8 -3.4L-4.8 3.4",null,"#da864651",.56);
          paint("M-3.8 -3 Q1 -3.5 2 -1 L1 2.4 -3.5 3Z","#c67b51");
        });
        fade(sleeveLead,()=>{
          paint("M-5 -5.4 Q-3 -5.8 -1 -5.1 Q.55 0 -1 5.1 Q-3 5.7 -5 5.4 Q-3.6 0 -5 -5.4Z",
            grad(0,-5,0,5,"#ac522d","#7b301c","#441818"),"#501e16",.36);
          paint("M-3.8 -4.9 Q-2.4 0 -3.8 4.9 M-2.6 -4.7 Q-1.1 0 -2.6 4.7",null,"#edad6b66",.38);
          paint("M-1 -5 Q.55 0 -1 5",null,"#331216",.53);
        });
      });
      // Paint the actual chest over the reaching forearm, then the near
      // upper sleeve in front. No timed switch of the fist's visibility.
      fade(crossChest, jacketBody);
      // Both upper sleeves overlap their respective cuffs in this rear
      // view. Mirror the folds and catch cooler light on the far shoulder.
      fade(side > 0 ? sleeveLead : running,()=>beam(sleeveTop,elbow,len=>{
        const far = side < 0;
        if (far) c.scale(1,-1);
        const tip = elbowScale;
        const mid = mix(1, tip, .6);
        const shell=new Path2D();
        shell.moveTo(-5.9,-4.6);
        shell.bezierCurveTo(-3,-9.3,6,-8.5,len*.62,-7.05*mid);
        shell.quadraticCurveTo(len-2,-7.75*tip,len+2*tip,-6.12*tip);
        shell.bezierCurveTo(len+8*tip,-4.5*tip,len+8*tip,4.1*tip,len+2*tip,6.02*tip);
        shell.quadraticCurveTo(len-2,7.75*tip,len*.52,7.04*mid);
        shell.bezierCurveTo(2,8.4,-5,8,-6.8,3.4);
        shell.quadraticCurveTo(-8.4,-1,-5.9,-4.6);
        shell.closePath();
        paint(shell,far
          ? grad(0,-8,0,7,"#434967","#662c27","#52221e","#301518")
          : grad(1,-8,len*.55,7,"#af522d","#943d20","#762814","#551c11"));
        c.clip(shell);
        fade(far ? .76 : .56,()=>{
          c.rotate(-Math.PI/2);
          if (far) {
            c.scale(-1,1);
            c.drawImage(farSleeve,-8.4,-6,16.8,len+13);
          } else c.drawImage(sleeveWeave,-8.4,-4,16.8,len+9);
        });
        if (far) {
          paint(shell,null,grad(0,-8,0,0,"#98ceff38","#62aacc00"),.5);
        } else {
          paint("M-5 -5.3 Q-1 -8.7 6 -7.55",null,"#f3ad695c",.64);
        }
        c.translate(len,0);
        c.scale(tip,tip);
        paint("M-7 7 Q-3 5.1 -2 -.4 Q-1 3.1 -3 6.8 M-2 7 Q1 5 2 2 Q1.6 5.8 .4 7","#47110d4d");
      }));
      const openness = side === 1 ? (fromStreet ? 1-carry : ramp(.53,.74,wood)) : 0;
      const holding = side<0 ? (fromStreet ? ramp(.45,.53,wood) : ramp(.53,.74,wood)) : 0;
      fade((fromStreet && side>0 ? 0 : 1-oar)*(1-openness)*(1-closed)*(1-holding),()=>looseHand(hand,wristAngle,side,swing));
      fade(holding,()=>holdRein(hand,wristAngle));
      if (side > 0) {
        fade(oar, () => {
          // Skin goes inside the cuff. The near rim follows the forearm,
          // so the wrist stays seated as the shaft turns.
          local(...hand,wristAngle,()=>{
            paint("M-8 -4.9 Q-5 -5.5 -2 -4.8 Q0 0 -2 4.8 L-8 5Z",
              grad(0,-5,0,5,"#a34722","#58221a","#301719"));
            oval(-2.1,0,1.55,4.62,"#341818");
            paint("M-5 -2.8 L0 -3.1 L.7 2.6 L-5 2.7Z",grad(0,-3,0,3,"#ecad76","#be714b","#783925"));
          });
          grasp(hand);
          local(...hand,wristAngle,()=>{
            paint("M-8 -5 Q-5 -4.5 -2.45 -4.86 C-3.7 -1.4 -.51 2.4 -2 4.67 Q-4.85 5.6 -8 5.03Z",
              grad(0,-5,0,5,"#af522e","#84311e","#552119","#361920"),"#52201b",.36);
            paint("M-3.9 -4.4 Q-4.4 -.2 -3.04 4.28 M-5.34 -4.3 Q-5.4 .3 -4.55 4.52",null,"#e3945559",.51);
            paint("M-2.4 -4.54 Q-3 .1 -1.88 3.95",null,"#461915",.64);
          });
        });
        fade(openness, () => {
          giveFruit(hand,wristAngle);
          // Seat the rotating wrist under the front lip of the ribbed cuff.
          fade(gesture(.68,1.06),()=>local(...hand,wristAngle,()=>{
            c.scale(1,cuffScale);
            paint("M-7.4 -4.3 Q-5 -4.8 -2.8 -4.4 Q-1.2 -.4 -2.6 4.28 Q-5 4.75 -7.5 4.16Z",
              grad(0,-4,0,4,"#9b4225","#692714","#471b14"),"#512019",.34);
            paint("M-5.9 -3.9 Q-4.9 .1 -5.72 3.77 M-4.33 -3.82 Q-3.34 0 -4.21 3.86",null,"#eda25e6b",.38);
          }));
        });
        if (running > 0) cap();
      }
    }
    const skinLight = "#ffcf93", skinMid = "#cf8054", skinDark = "#6c352c";
    function digit(a: Point,b: Point,d: Point,width: number){
      const p = new Path2D();
      p.moveTo(...a);p.quadraticCurveTo(...b,...d);
      paint(p,null,skinDark,width+.6);
      paint(p,null,grad(...a,d[0]+.001,d[1],skinMid,skinLight,"#db8855"),width);
    }
    function holdRein(hand: Point,angle: number){
      // One grip in the wrist frame. Thread the leather over the palm,
      // under the folded fingers, and out below the little finger.
      const tilt = .09 + .72*angle;
      const exit: Point = [hand[0]+4*cos(tilt)-2*sin(tilt),hand[1]+4*sin(tilt)+2*cos(tilt)];
      const cord = new Path2D();
      cord.moveTo(...exit);
      cord.quadraticCurveTo(52,-1+1.8*sin(phase-.6),stagX-x+75,stagY-y+12);
      paint(cord,null,"#522419",2.2);
      paint(cord,null,"#d09a54",1.12);
      local(...hand,tilt,()=>{
        paint("M-3 -2.5 Q1 -4.5 4 -3.6 Q7 -2.9 6 1.8 Q5 4 1 3.3 L-3 2.1Z",
          grad(0,-4,0,4,skinLight,skinMid,skinDark),skinDark,.52);
        paint("M.4 -3.3 L4.4 2.6",null,"#59291f",2.24);
        paint("M.4 -3.3 L4.4 2.6",null,"#dfa95f",1.04);
        for(let i=3;i>=0;i--){
          const v=-2.4+i*1.43, u=5.94-.19*i*i;
          digit([u-.74,v-.2],[u+1.5,v+.42],[u-1.14,v+1.18],1.47-.11*i);
        }
        digit([-.32,-2.33],[1.86,-4.25],[4.44,-1.26],1.85);
      });
    }
    function looseHand(hand: Point,angle: number,side: number,swing: number){
      local(...hand,angle+(.04*side-.07*swing)*(1-tech),()=>{
        const relax=.56-.4*swing;
        for(let i=3;i>=0;i--){
          const x=7.14-.68*i+.72*relax, y=-2.27+1.49*i;
          const fold=new Path2D();
          fold.moveTo(.6,y-.85);
          fold.bezierCurveTo(x-1.41,y-1.27,x+1.02,y-.23,x-.17,y+1.52);
          fold.quadraticCurveTo(x-1.1,y+3.2,x-2.56+relax,y+2.58-.52*relax);
          fold.lineTo(x-2.8,y+1.25);
          fold.lineTo(.4,y+.44);
          paint(fold,grad(1,y-1,x,y+2,"#e8965d","#f4b273","#af573d"),"#7f402f",.42);
        }
        paint("M-4 -2.52 Q-.82 -3.9 3.25 -3.22 L4.35 -2.1 Q3.42 -.51 2.32 2.91 Q.17 4.34 -3.93 2.42Z",
          grad(-1,-3,2,3,skinLight,"#e79a65","#aa5439"),"#88412f",.42);
        local(-.39,-2.46,.16*relax,()=>{
          paint("M-2 .6 Q-.3 -2.4 2.24 -1.9 L5.76 -.36 Q6.6 1.18 4.85 1.27 L2.26 .35 Q.86 .3 .36 1.07",
            grad(0,-2,0,1.26,"#ffe2ae","#d78051"),"#8b442f",.46);
          oval(4.9,.03,.85,.45,"#ffd7ab",.33);
        });
      });
    }
    // Only the right knuckles clear the silhouette of the jacket.
    function grasp(hand: Point){
      local(...hand,-gripAngle,()=>{
        const load=ramp(.01,.14,stroke)*ramp(.53,.35,stroke);
        // Thumb is mostly hidden on the far side. Only the curved edge
        // shows above the index. No fingertips on the back of this hand.
        paint("M-3 -2.5 Q-1.72 -6.83 2.47 -4.5 L2.8 -2.69Z","#cd794b",skinDark,.44);
        paint("M-5.95 -2.77 Q-3.91 -3.05 -1.84 -4.17 Q.69 -5.08 3.08 -4.18 Q5.18 -3.4 4.57 -.3 L4.1 2.91 Q3.54 4.68 .29 4.24 Q-1.95 4.25 -5.75 2.54",
          grad(-2,-4,0,4.5,"#f6b274","#df8f5e","#c7764f","#974535"),"#81432e",.46);
        for(let j=0;j<4;j++){
          local(2.04-.19*j,-3.12+2.04*j,-.14+.09*j,()=>{
            c.scale(1-.05*j-.055*load,j===3?.82:1);
            paint("M-1.6 -.85 Q.61 -1.65 2.03 -.8 Q3.26 .33 1.93 1.1 L-.27 .93Z",
              grad(-.02,-1.1,1.73,1,"#f8bd82","#e29561","#a4553b"));
            paint("M.58 -1.01 Q3.47 -1 2.24 .94",null,"#8c432e",.44);
            paint("M-2.86 -.34 Q-1.51 -.7 -.05 -.26",null,"#ffdaa647",.43);
          });
        }
      });
    }
    function giveFruit(hand: Point,wristAngle: number){
      const hold=ramp(.32,.72,beat)*(1-ramp(2.61,3.03,beat))*(1-closeGrip);
      const support = -.055-.14*reachFruit+.07*eat*(1-closeGrip)-.08*closeGrip;
      // The hand follows the cuff, with a slight trailing extension.
      const cradle = mix(support,wristAngle-.132-.095*arcOffset,gesture(3.05,3.67));
      // Roll about the wrist before settling. The palm narrows edge-on,
      // the thumb passes over the edge, and the back of the hand comes into view.
      const rollAngle = Math.PI*pronate;
      const edgeOn = sin(rollAngle);
      // Project an oval cross-section around the long axis of the palm.
      // Seen edge-on the heel still has thickness. The far thumb rolls
      // under the index finger before the knuckles face the camera.
      const palmDepth = Math.hypot(cos(rollAngle),.86*edgeOn);
      const hideThumb = ramp(.19,.74,pronate);
      const backView = ramp(.37,.84,pronate);
      const settle = (j: number)=>gesture(4.29+.035*j,4.62+.035*j);
      // The last two fingers stay flexed a little longer than the index.
      const curl = (j: number)=>(.52+.17*j)*gesture(2.98,3.5+.04*j)*gesture(4.36+.035*j,3.72+.04*j);
      // Position each nail on its fingertip through the last fraction of the roll.
      function restingTip(j: number): Point {
        const pad=settle(j);
        return [[10.43,11.12,10.2,8.43][j]-.71*pad,
          -1.37+1.51*j+.46*pad-.61*(1-pad)];
      }
      function fingertip(j: number, f: number): Point {
        const up: Point = j===3 ? [8.1-4.7*f,.3-1.33*hold-1.26*f]
          : [10.2-j*.73-6.22*f,-.91+j*.78-(3.48-.38*j)*hold-2.37*f];
        const tip = along(up,restingTip(j),pronate);
        const flex = curl(j);
        // Foreshorten the curled tips as the palm passes through profile.
        return [tip[0]-flex*(.65+.65*edgeOn),
          tip[1]-flex*1.4*cos(rollAngle)-.39*(j-1.5)*edgeOn];
      }
      // The fingers turn away from the camera as they enter the slit.
      function inPalm(draw: () => void){
        local(...hand,cradle,()=>{
          c.scale(1-.37*tucked,(1-.09*tucked)*palmDepth);
          draw();
        });
      }
      c.save();
      if(tucked>0){
        c.beginPath();
        // The clipping edge follows the sloped lip of the pocket.
        const edge = waist + 9.8 - 14.6*tucked;
        c.moveTo(waist-35,waistY-28);
        c.lineTo(edge+6,waistY-28);
        c.quadraticCurveTo(edge+2,waistY-2,edge-7,waistY+14);
        c.lineTo(waist-35,waistY+14);
        c.closePath();
        c.clip();
      }
      inPalm(()=>{
        paint("M-4.3 -2.5 Q-2 -3.1 1 -1.85 Q3 -.4 7 -1.12 Q9 -.07 6.2 2 Q.6 4.8 -4.3 2.15Z",
          grad(0,-3,0,4,skinLight,skinMid,skinDark),skinDark,.48);
        // As the palm turns over, let the fingertips settle against the cloth.
        for(let j=0;j<3;j++){
          const f = ease(clamp(closeGrip*(1.19-.09*j)));
          // The heel of the palm lands first. The fingers follow, slightly
          // staggered, as the hand relaxes against the sloping pant leg.
          const pad = settle(j);
          const lift = .61*pronate*(1-pad);
          const [tipX,tipY] = fingertip(j,f);
          const finger = new Path2D();
          finger.moveTo(.4,-.58+j*1.16);
          finger.quadraticCurveTo(5.3,mix(1+j*.63,-1.4+j*1.38,pronate), mix(8.3,7.5,f)-.53*j, mix(.51+.65*j-1.5*f-1.8*hold,-1.64+1.47*j,pronate));
          finger.bezierCurveTo(9.8-j*.64-f, mix(-.1+.66*j-1.96*f-2.8*hold,-1.71+1.5*j,pronate)-lift*.4,
            mix(10.1-j*.72-4.25*f,tipX-.33,pronate)-.38*curl(j), mix(-.79+j*.75-3.73*f-3.31*hold,-1.72+1.53*j,pronate)-lift*.76-.6*curl(j)*cos(rollAngle),
            tipX,tipY);
          paint(finger,null,skinDark,2.16-.1*j);
          paint(finger,null,grad(4,-4,5,2,skinLight,"#e79960",skinMid),1.68-.105*j);
        }
      });
      // Hand off behind the upper lip. The fruit rolls in the fingers
      // before it moves with the muzzle. The thumb stays in front.
      if(beat>.29 && fruitSize>.001 && presence>0){
        const take=3.9*eat;
        const px=apple[0]+withdraw+take, py=apple[1]-.69*withdraw-11.75*eat;
        c.save();
        // The apple is fully behind the front panel when picked up.
        if(mouth && beat>1.68){
          const lipX=mouth[0], lipY=mouth[1]+1.6+.4*chew;
          const edge=new Path2D();
          edge.moveTo(lipX-58,lipY-60);
          edge.lineTo(lipX-25,lipY-17);
          edge.bezierCurveTo(lipX-8,lipY-15,lipX-7,lipY+.8,lipX,lipY);
          edge.quadraticCurveTo(lipX+6,lipY+.6,lipX+13,lipY-8);
          edge.lineTo(lipX+20,lipY+39);edge.lineTo(lipX-58,lipY+39);edge.closePath();
          c.clip(edge);
        }
        local(px,py,-.29+.32*offer+.65*eat,()=>{
          const skin=c.createRadialGradient(-2.5,-2.65,.3,.2,.1,6.25);
          ["#ffad69","#f76139","#cb2928","#992231","#571c27"].forEach((color,i)=>skin.addColorStop(i/4,color));
          paint("M0 -3.6 C-3.5 -6 -6 -3.2 -5.45 .2 C-5.1 3 -3.4 5.4 -1.8 5 Q0 4.32 1.7 4.93 C3.75 5.5 5.77 1.65 5.5 -.94 C5.3 -4.4 2.4 -5 0 -3.6Z",
            skin,"#70252a",.42);
          paint("M-4.65 -.4 Q-5 -3.28 -2 -3.8",null,"#ffe0a199",.53);
          oval(-3.27,-2.01,.7,1.18,"#fff0c49c",.58);
          for(let k=0;k<13;k++)oval(4*sin(k*17.6),2.4*cos(k*9.25),.105,.145,"#ffe69980");
          paint("M-1.6 -3.6 Q-.6 -2.6 1.52 -3.5",null,"#701b23",.53);
          paint("M0 -3 Q.2 -5.6 -1 -6.55",null,"#51352a",.79);
          paint("M-.22 -4.68 Q.85 -7.96 4.12 -6.85 Q3.27 -4.47 -.22 -4.68Z",
            grad(0,-7,2,-4,"#c1c467","#748c41","#394823"),"#5a5323",.25);
          paint("M.12 -4.96 L3 -6.45",null,"#e6cd79",.25);
        });
        c.restore();
      }
      inPalm(()=>{
        const f=closeGrip;
        // Little finger rolls to the outside. Show the knuckles beyond the wrist.
        digit([.25,1.53],[5.92+.61*f,2.86-.75*backView],
          fingertip(3,f),1.25);
        // In a loose supinated fist, the fingertips tuck beneath the
        // thumb. The four knuckles describe a curve toward the little finger.
        fade(ramp(.52,.94,f),()=>{
          paint("M2.6 -3.74 Q4 -5.46 6.31 -4.69 Q7.84 -4.89 8.34 -3.48 Q9.56 -2.56 8.77 -1.21 Q9.04 .23 7.54 1.01 Q7.17 2.36 5.74 2.45 Q3.21 2.72 1.07 2.18 Q4.69 .38 2.6 -3.74Z",
            grad(4,-5,7,3,"#ffd092","#e79a66","#c26c44","#955036"),"#6e3324",.45);
          paint("M8.34 -3.48 Q7.48 -2.87 5.77 -3.14 M8.77 -1.21 Q7.32 -.83 5.08 -1.48 M7.54 1.01 Q6.19 .97 4.07 -.27",
            null,"#773827",.52);
          paint("M7.94 -2.49 L6.79 -2.51 M7.91 -.58 Q7.1 -.42 6.3 -.78 M6.46 1.36 L5.23 .86",null,"#ffd497",.46);
        });
        fade(backView,()=>{
          paint("M-3.3 -2.27 Q.5 -3.25 5.62 -1.91 Q7.23 -1.31 6.51 .65 Q4.52 2.35 .3 2.52 L-3.4 1.84Z",
            grad(1,-3,1,2.8,"#f8bd81","#d58a5b","#a7593d"));
          for(let j=0;j<4;j++){
            const [x,y]=fingertip(j,0);
            oval(x-.18,y-.14,.51,.30*backView,"#ffce9d",.27+.35*settle(j));
            oval(5.6-.21*j,-1.51+1.14*j,.65,.26,"#ffc38c99",.15);
          }
          paint("M1.57 -1.8 Q3.14 -2.24 5.83 -1.35 M3.85 -.41 L5.87 -.13",null,"#ffdda67d",.43);
        });
        // Roll the thumb out of sight behind the palm.
        const thumb=new Path2D();
        const rollTo = (up: number,down: number)=>mix(up,down,pronate);
        thumb.moveTo(rollTo(-3.3,-1),rollTo(1.2,-1.84));
        thumb.bezierCurveTo(rollTo(-3,.1),rollTo(-2.4,-3.1),rollTo(-.65,2.95),rollTo(-2.5-1.6*hold,-3.35),
          rollTo(1.8+3.42*f,4.69),rollTo(-2.3-1.7*hold-1.61*f,-4.17)-.49*edgeOn);
        thumb.quadraticCurveTo(rollTo(3.54+3.56*f,6.39),rollTo(-2-1.75*hold-1.7*f,-4.07),
          rollTo(2.1+3.42*f,5.73),rollTo(-.5-1.75*hold-1.48*f,-2.81));
        thumb.quadraticCurveTo(rollTo(-.5+3.71*f,3.55),rollTo(.22-.71*f,-1.56),rollTo(-1,1),rollTo(1.65,-.88));
        fade(f,()=>paint("M1 .58 Q3.7 -2.26 5.8 -2.31 Q4.76 -.38 1 .58Z","#73291492"));
        c.save();
        // As the thumb rolls away, let the rounded thenar pad tuck
        // behind the index instead of cutting it off at a horizontal line.
        c.translate(.62*hideThumb,hideThumb*2.15);
        const rim = mix(5,-4.9,hideThumb);
        c.beginPath();
        c.moveTo(-6,-12);
        c.lineTo(14,-12);
        c.lineTo(14,rim+2);
        c.quadraticCurveTo(2,rim-1.6,-6,rim+.9);
        c.clip();
        paint(thumb,grad(-2,1.5,1,-3,skinMid,skinLight),"#945337",.32);
        c.restore();
        fade(1-ramp(.24,.48,pronate),()=>oval(rollTo(1.47+3.35*f,4.5),rollTo(-1.52-1.62*hold-1.39*f,-3.6),.85,.42,"#ffdbb5",-.26));
      });
      c.restore();
    }
    // The head counterbalances the stroke at the neck. The painted shoulder
    // seams end under the two independently articulated sleeves.
    function jacket() {
      const head = sprites.crew;
      torsoLayer(() => {
        c.save();
        c.translate(498 + 43*riding, 396);
        c.rotate(
          -lean * 0.57 +
            0.032 * sin(row) * ink - .012 * tech * cos(TAU*stride - .28) + .18 * turnHead +
            riding * (rideAngle(phase - 0.48) - rideAngle(phase)) * 0.57,
        );
        c.translate(-498, -396);
        // Keep a few lifted tips legible at the small on-page scale.
        // These share the head transform, so they stay still relative to the crown.
        paint("M364 130 L369 94 378 107 386 73 393 89 409 53 414 69 " +
          "434 38 438 53 460 28 457 45 483 23 479 38 510 16 505 35 " +
          "536 15 530 35 559 21 555 36 588 25 580 41 613 38 604 50 " +
          "635 51 626 59 653 67 638 87 526 70 419 111Z",
          grad(380,75,636,50,"#283043","#12101a","#17151d","#23191a","#493025"));
        // Fit the cutout to the new nape and the individual straight tips.
        // Keep the rim light inside the silhouette even over the bright lake.
        c.clip(new Path2D(
          "M405 393 L408 340 C405 307 374 275 363 232 Q347 191 353 150 " +
          "L357 157 355 127 360 134 363 109 366 118 375 92 376 100 " +
          "L390 77 391 84 402 61 404 69 420 53 419 60 438 42 436 50 " +
          "L456 36 454 43 476 32 473 38 498 29 495 34 517 26 516 32 " +
          "L538 26 535 32 560 30 554 35 579 34 574 38 598 40 593 44 " +
          "L617 48 611 51 635 59 629 61 650 73 644 73 663 91 657 89 " +
          "L673 110 668 109 679 132 674 128 676 148 670 144 670 169 " +
          "Q678 188 672 207 Q670 219 675 237 Q678 255 666 286 " +
          "Q658 302 654 340 Q653 373 631 375 L610 378 610 456H405Z"
        ));
        // Upper atlas tile starts at x=256 in the original neck coordinates.
        c.drawImage(head, 256, 0, 512, 464);
        c.restore();
      }, true);
      jacketBody();
    }
    function jacketBody(){
      const cloth = sprites.traveler;
      torsoLayer(() => {
        c.save();
        c.clip(
          new Path2D(
            "M395 374 L293 361 228 409 203 462 166 499 Q54 554 77 731 " +
            `L${mix(143,116,runWeight)} 806 107 1050 130 1394 147 1522 822 1536 ` +
            `827 1234 733 967 738 788 Q${783+108*nearReach} 642 747 550 L725 482 655 410 599 370 506 355Z`,
          ),
        );
        if (runWeight > 0) {
          // The pack hangs from the yoke. Keep the strap fixed and let
          // the load settle just after each footfall. The hood and hem
          // respond to different phases of the same stride.
          const lag = runWeight * (compression(.09) - load);
          const sway = 10*runWeight*sin(strideAngle-.7);
          const stretch = lag*.008;
          c.transform(1,0,sway/930,1+stretch,-sway*.54,-500*stretch);
          // Feather the shoulder into the moving sleeve. The only hard
          // edge crossing the arm now follows the strap and the pack.
          fade(1-runWeight,()=>fabricTile(c,0,514,220,520,0,514,220,520));
          c.drawImage(farShoulder,40,514,190,216);
          c.clip(packEdge);
          const hood = 15*runWeight*sin(stepPhase-.6);
          const hem = 20*runWeight*sin(stepPhase-1.54);
          fabricTile(c,0,0,1024,530,0,hood,1024,531-hood);
          fabricTile(c,0,530,1024,820,0,530,1024,821);
          fabricTile(c,0,1350,1024,200,0,1350,1024,200+hem);
        } else c.drawImage(cloth, 0, 0, 1024, 1536);
        c.restore();
      });
    }
    // The camera looks across the right flank. The whole left leg passes
    // behind the animal: its natural silhouette occludes the far shin and boot.
    // Move it behind only once the rider's feet have cleared the saddle.
    const astride = mount > 0;
    if (astride) local(x, y, 0, () => leg(-1));

    // Cut the deer out with the same wet edge that reveals the lake.
    // Compositing the whole animal at once keeps the overlaps opaque.
    const wipe = dismount && mount > 0 && lake > .39;
    const isolateStag = wipe || (mount > 0 && mount < 1);
    if (isolateStag) {
      c = stagWash;
      c.save();
      c.resetTransform();
      c.clearRect(0,0,c.canvas.width,c.canvas.height);
      c.setTransform(air.getTransform());
      c.lineCap = c.lineJoin = "round";
    }
    fade(isolateStag ? 1 : mount, () => {
      // Approach along the path, with the muzzle always ahead of the
      // traveller. On the reverse cut the stag runs on past the landing.
      if (boarding) c.translate(-26*approach, 7*approach);
      if (toStreet) c.translate(96*exit, -19*exit);
      if (dismount && exit > 0) {
        const q = mix(1,departure/progress,ramp(0,.32,exit));
        const pan = panFromTrail(lake);
        const release = ramp(0,.26,exit);
        c.translate(854+release*(exitOffset.x + pan - shotOffset.x)/progress,
          344+release*(exitOffset.y-shotOffset.y)/progress);
        c.scale(q,q);
        c.translate(-854,-344);
      }
      stag();
    });
    if (isolateStag) {
      if (wipe) {
        c.resetTransform();
        c.globalCompositeOperation = "destination-out";
        c.drawImage(mask.canvas,0,0,c.canvas.width,c.canvas.height);
        c.drawImage(mask.canvas,0,0,c.canvas.width,c.canvas.height);
      }
      c.restore();
      c = air;
      c.save();
      c.resetTransform();
      c.globalAlpha = mount;
      c.drawImage(stagWash.canvas,0,0);
      c.restore();
    }
    // Render the connecting fabric behind both thighs so a high knee
    // never uncovers a separate cap on top of the supporting leg.
    fade(runWeight,()=>local(x+seatShift,y,0,()=>{
      paint("M-13 -6 L13 -6 Q16 6 9 10 Q2 14 -8 11 Q-15 9 -13 -6Z",
        grad(0,-3,0,13,"#151521","#191b2b","#121321"));
    }));
    if (!astride) local(x, y, 0, () => leg(-1));
    local(x, y, 0, () => {
      fade(1-runWeight,()=>oval(0, 2, 17, 9, "#171522"));
      leg(1);
      // Both sleeves, head, jacket and pack share this displacement.
      c.translate(0, torsoY);
      c.scale(runnerWidth,1);
      arm(-1);
      // Place the handle behind the torso and join the two shaft
      // sections under the near knuckles, in front of the gunwale.
      fade(oar,()=>beam(handle,grip,l=>{
        paint("M0 -1.8 H"+l+" V1.8 H0 Q-2 0 0 -1.8Z",grad(0,-2,0,2,"#94562a","#452620","#211323"),black,.9);
        line([[0,-1.5],[l,-1.5]],"#ffc175",1.1);
      }));
      jacket();
      // Roll the blade over the near gunwale before letting go of it.
      const behindRim = stow > .76;
      if (!behindRim) fade(hull, () => local(-x, -y, 0, () => skiff(true)));
      fade(oar, () => {
        c.beginPath();
        c.moveTo(-250, -220);
        c.lineTo(250, -220);
        c.lineTo(250, edgeX(x + 250) - y);
        c.lineTo(-250, edgeX(x - 250) - y);
        c.closePath();
        c.clip();
        beam(grip, bottom, (l) => {
          // The neck of the blade stays a fixed distance from the fist.
          const neck = 23;
          paint(
            `M0 -1.8 H${neck} Q${neck+5} -9 ${l} -6 L${l} 6 Q${neck+5} 9 ${neck} 1.8 H0 Q-2 0 0 -1.8Z`,
            grad(0, -5, 0, 5, "#874623", "#452620", "#211323"), black, .9,
          );
          line([[0,-1.5],[neck,-1.5],[l-7,-5.5]],"#ffc175",1.1);
        });
      });
      if (behindRim) fade(hull, () => local(-x, -y, 0, () => skiff(true)));
      // The kangaroo pocket is sewn into the front panel. Its lower
      // seam follows the jacket hem and its opening yields to the wrist.
      const pocket = fromStreet ? ramp(.56,.72,wood) : ramp(.72,.91,wood);
      function frontPanel(){
        const lip = -4.6+1.16*tucked;
        const opening = new Path2D();
        opening.moveTo(.5,-10);
        opening.quadraticCurveTo(-.45,-3,lip,4.4);
        const pouch = new Path2D(opening);
        pouch.lineTo(-5,6.4);
        pouch.quadraticCurveTo(1,7.8,6.4,5.9);
        pouch.quadraticCurveTo(7.6,-2,4.8,-10.5);
        pouch.closePath();
        paint(pouch,grad(.6,-10,4.5,6,"#ac502a","#92381c","#802c19","#562017"));
        paint("M.7 -9.8 Q3 -10.6 4.6 -10.3 M-5 5.7 Q.7 7 6.3 5.4",null,"#4c1d17",.68);
        paint("M-.25 -8.4 Q1 -9.4 4.78 -9.2 M-4 4.7 Q.6 6 6 4.8",null,"#ed8b505d",.53);
        paint("M-.22 2 Q3 1.6 5 -2 Q3 2 .08 3Z","#521c174a");
        paint("M4.1 -7 Q5 -6 5.88 -2",null,"#db793c66",.59);
        paint(opening,null,"#461917",1.28);
        c.translate(.87,0);
        paint(opening,null,"#c46434",.9);
        c.translate(.88,0);
        c.setLineDash([.69,.65]);
        paint(opening,null,"#ffc68e85",.38);
      }
      fade(pocket,()=>local(waist,waistY,lean,()=>{
        paint("M-10 5 Q-9 -4 -3 -9 Q2 -12 4.7 -10 Q7 -3 6.1 6 Q-1 9 -10 5Z",
          grad(-6,-9,1,7,"#9f4020","#802d1b","#62211a"));
        paint("M-11 5.1 Q-6 6.5 -3.1 6 M-4 -9 Q.1 -11 4 -10",null,"#521c17",.67);
        paint("M-10 4.2 L-4 5",null,"#e589514f",.55);
        paint("M-1.4 -9 Q-1 -5 -7 4 Q-3 4 1.1 -4 L2 -9Z",
          grad(-6,-4,0,0,"#702819","#331719","#561d14"));
        paint("M-1.9 -8 Q-2 -4 -7.4 3.4",null,"#c15e32a8",.65);
        frontPanel();
      }));
      fade(ramp(.82,1,lower)*ramp(.77,.98,wood),()=>local(...lap,thighAngle,()=>{
        oval(2.9,2.27,5.78,1.63,"#06041187",.14);
        fade(gesture(4.34,4.72),()=>oval(8.2,3.02,3.65,1.46,"#05031480",.14));
      }));
      arm(1);
      // The sleeve passes in front of the hem until the wrist enters.
      // Reveal the same piece of cloth over the fingers from tip to cuff.
      if(tucked>.72) fade(pocket*(fromStreet ? ramp(.73,.85,wood) : 1),()=>local(waist,waistY,lean,()=>{
        c.beginPath();
        c.rect(7.8-14*ramp(.72,.98,tucked),-12,22,20);
        c.clip();
        frontPanel();
      }));
    });
    function paddleWater() {
      // Sample the same rig at the seated position once per animation.
      // Keep spray in lake coordinates after it separates from the blade.
      if (!launches.length) {
        for (let i = 0; i < paddlePeriod * samplesPerSecond; i++) {
          const time = i / samplesPerSecond, motion = rowingPose(time);
          const a = motion.tilt;
          const pivot: Point = [18.9*cos(a)+50.2*sin(a), 18.9*sin(a)-50.2*cos(a)];
          const { bottom: tip, bladeAngle: angle } = paddleArm(motion, pivot, 0);
          const tx = tip[0]-24;
          const depth = depthAt(bx+tx, by-2+tip[1], angle);
          if (i > 0 && launches[i-1].depth > 0 && depth <= 0) releaseIndex = i;
          launches.push({ time, distance: motion.distance, x: tx-Math.max(0,depth)*Math.tan(angle), depth, angle });
        }
      }
      c.translate(bx, by+22.5);
      c.transform(1,-.216,0,1,0,0);
      const cycle = Math.floor(lakeTime / paddlePeriod);
      const time = lakeTime - cycle * paddlePeriod;
      // Stable within a throw, different on the next pull.
      const variation = (i: number, axis: number) => noise(i+37*cycle,axis);
      const depth = depthAt(x+bottom[0], y+bottom[1], bladeAngle);
      const surface = x+bottom[0]-bx - Math.max(0,depth)*Math.tan(bladeAngle);
      const load = ramp(-1.5,6.5,depth);
      const waterX = (site: typeof launches[number]) =>
        site.x - 55*(distance - cycle*paddlePeriod - site.distance);
      const fan = .72+.55*variation(19,64);
      const swell = .78+.46*variation(12,69);
      const gust = .5-variation(33,82);
      // Let the wash spread and break into separate silver flecks.
      for (let i=0; i<launches.length && launches[i].time<time; i+=3) {
        const site = launches[i];
        const age = time - site.time;
        if (age > 1.05 || site.depth <= -1.5) continue;
        const power = ramp(-1.5,6.5,site.depth);
        const spread = 1 - Math.exp(-3.6*age);
        const px = waterX(site) - (9+20*variation(i,15))*spread;
        const py = spread * (3+23*variation(i,1));
        const a = .67*power * ramp(0,.12,age) * ramp(.95,.16,age);
        fade(a, () => local(px,py,.32*(variation(i,20)-.5),()=>{
          c.scale(.58 + spread, .55 + .8*variation(i,8));
          paint("M-23 1 Q-8 -4 9 0 Q-6 4 -23 1", "#22578454");
          if (i%2) paint("M-22 1 Q-11 -2 4 -.6 Q-6 -.8 -22 1", "#a7d8f89d");
          paint("M-9 2 L2 1 L-4 2.4 Z M5 0 L10 -.5 L7 .4 Z", i%2 ? "#bee5fff0" : "#ffdb9abc");
        }));
      }
      // Water piles up on the loaded face. The hollow on the other
      // side of the blade closes behind it with a broken, curved seam.
      fade(ramp(-1.6,1.8,depth), () => local(surface,0,0,()=>{
        c.scale(.42+.58*load,.46+.54*load);
        const roll = noise(9*lakeTime,48);
        paint("M-23 2 Q-6 -2 12 0 Q26 3 9 9 Q-5 13 -23 2",
          grad(0,0,0,11,"#072038d9","#031329ba","#0b264500"));
        paint("M12 1 Q23 3 10 6 Q18 4 12 1 M-15 5 Q-3 8 4 7 Q-5 10 -15 5 M-5 5 L7 4 L2 5Z", "#73add584");
        paint("M-22 4 Q-8 2 8 -1 L14 0 Q3 1 -6 4Z", "#96cdebdb");
        paint("M-14 3 Q1 2 9 -1 Q5 2 -14 3", "#fff6dc");
        local(-6,1,0,()=>{
          c.scale(.86+.39*roll,.67+.75*(1-roll));
          paint("M9 0 Q1 -1 -5 -4 L-10 -5 L-8 -4 Q-17 -4 -23 0 Q-17 -2 -13 0 L-23 3 Q-9 2 -6 4Z",
            grad(0,-5,0,4,"#bfebffdc","#659fc8bf","#4780a700"));
          paint("M5 1 L-4 -2 L-9 -2 L-7 -1 L-15 0 L-6 0Z M-8 -4 L-15 -3 L-10 -4Z","#d4eeffde");
        });
      }));
      const elapsed = time - (launches[releaseIndex]?.time ?? -1);
      // The gunwale slopes down towards the stern in screen space.
      // Compensate at the apex only, so spray still lands on the lake.
      const arcHeight = (rise: number, dx: number) => rise + .108*Math.max(0,-dx);
      // Reconstruct the sheet from the two edges of the moving blade.
      // Older slices roll outwards, then collapse back into the lake.
      for (const side of [-1,1]) {
        const near = side>0;
        const span = .34+.12*variation(side,31);
        const speed = near ? 46*fan : 41*swell;
        const start = Math.min(launches.length-1,Math.floor(time*samplesPerSecond));
        let previous: Point | undefined;
        for (let i=start; i>=0; i--) {
          const site = launches[i];
          const u = (time-site.time)/span;
          if (u>=1) break;
          const burst = variation(.17*i,side+90);
          const power = ramp(-1.4,4.8,site.depth)*(.42+.67*burst);
          if (!power) continue;
          const reach = u*(1.52-.52*u);
          const root = waterX(site) + side*4;
          const px = root + side*speed*reach*(.87+.3*variation(i*.19,side));
          const py = (near ? 15 : 9)*u*u + 10*reach*(variation(i*.29,71+side)-.5);
          const turbulence = variation(i*.37,side+15);
          const wet = variation(i,22+side);
          const lift = 4*u*(1-u)*power;
          const collapse = ramp(.29,.73,u)*(.4+.6*variation(i,83));
          // When the load comes off, the lip tears into flying fragments.
          const breakup = ramp(-.27,-.035,elapsed)*(.42+.56*variation(i,37));
          const h = lift*(near ? 10 : 10.5)*(.18+.93*turbulence+.21*wet)*(1-.72*collapse)*(1-breakup);
          const top = py-h;
          const tear = ramp(.29,.73,u)*variation(i,66+side);
          const opacity = power*ramp(0,.16,u)*ramp(.97,.46,u)*(1-tear)*(1-.49*breakup);
          const hue = variation(i,26)>.84 ? "#ffe3b6" : wet>.5 ? "#d4eaff" : "#a3cce6";
          // Split the lip into translucent overlapping strokes, leaving
          // dark gaps where each tongue breaks up into foam.
          fade(opacity*(.39+.61*wet),()=>{
            const w = side*(2.5+7.5*wet);
            const path = new Path2D();
            path.moveTo(px-w,py+1);
            path.quadraticCurveTo(px-w*.2,top,px,top);
            path.lineTo(px+w*.4,top+h*.3);
            path.lineTo(px+w,py+2);
            paint(path,grad(0,top,0,py+2,"#ccf1ffbf","#66a4d269","#4579b000"));
            if (previous && wet>.54 && u<.74)
              line([previous,[px,top+.6]],hue,.5+.86*wet);
            if (wet>.44) oval(px,top+.9, .54+1.78*wet,.48+.49*wet,hue,.7*(.65-wet));
            if (variation(i,78)>.52) oval(px+w*.49,top-4*variation(i,77),.36+.5*wet,.41,hue);
            oval(px+side*1.7,py-h*.33,1+1.9*wet,.61,"#acd9fbaf",-.26*side);
          });
          // The fastest fragments outrun the rim, stretch along their
          // trajectory and fall clear of the receding paddle.
          const mist = variation(i,72+side);
          if (mist>(near ? .63 : .55)) {
            const dx = side*speed*(.95+.68*mist);
            const dy = 7+19*variation(i,76);
            const rise = arcHeight(9+12*variation(i,79+side),dx);
            const vy = dy + 4*rise*(2*u-1);
            fade(.93*power*ramp(0,.23,u)*ramp(.94,.63,u),()=>{
              local(root+dx*u,dy*u-4*rise*u*(1-u),Math.atan2(vy,dx),()=>{
                const size = .44+1.03*variation(i,80+side);
                c.scale(size*(1+.011*Math.abs(vy)),size);
                paint("M-3 0 Q0 -1.5 1 -.4 Q2 1.2 -3 0","#acd9f6b8");
                oval(.1,-.18,.89,.52,hue);
                oval(-2.9,1.6*wet,.53,.37,hue);
              });
            });
          }
          previous = [px,top+.6];
        }
      }
      // Carry torn pieces of the lip past the blade. Larger fragments
      // stretch and split before falling into the broken wake.
      for (let j=0; j<15; j++) {
        const site = launches[releaseIndex-22+j];
        if (!site) continue;
        const seed = variation(j,128);
        const side = j%3 ? -1 : 1;
        const span = .245+.15*seed;
        const u = (time-site.time)/span;
        if (u<=0 || u>=1) continue;
        const dx = side*(24+36*variation(j,132)) - 6;
        const dy = 9+13*variation(j,129);
        const lift = arcHeight(135*span*span,dx);
        const px = waterX(site) + 7*side + dx*u;
        const py = -3 + dy*u - 4*lift*u*(1-u);
        const tilt = Math.atan2(dy+4*lift*(2*u-1),dx);
        const split = ramp(.12,.69,u);
        const size = (.46+1.16*seed*seed)*(1-.37*split);
        fade(ramp(0,.19,u)*ramp(1,.57,u),()=>local(px,py,tilt,()=>{
          c.scale(size,size);
          const tip = -7+5*split;
          paint(`M${tip} 0 Q-2 -1.5 1 -1 Q2 .6 0 1Z`,"#95c7e6bd");
          oval(.14,-.44,1.18,.54,"#e6f6ff");
          oval(tip-6*split,3*split*side,.89,.53,"#c7e4fedb");
        }));
      }
      // The crest rolls around a pocket of dark water on the aft edge.
      // Leave the pocket open at one end as it pinches off.
      fade(ramp(0,4,depth)*ramp(-.01,-.23,elapsed), () => local(surface-4,1.7, .17*(noise(lakeTime*8,19)-.5),()=>{
        c.scale((.42+.64*load)*fan, (.45+.82*load)*swell);
        paint("M-26 1 Q-13 -4 -8 -2 L4 -1 L14 0 Q2 7 -7 7 L-19 5 L-14 4 L-28 3 L-16 2Z",
          grad(0,-2,0,8,"#0a2447bc","#020f22ff","#0a2d4ade"));
        paint("M-23 1 Q-16 -4 -8 -2 L-4 -1 L-12 -2 L-19 0 L-16 0Z M-22 4 L-17 4 L-15 4.7 L-19 4.5Z", "#aed9eebb");
        paint("M-7 6 Q0 6 3 4 L0 5.6 L-3 6.3Z M4 4 L10 2 L7 3Z M-17 -2 L-13 -3 L-8 -2Z","#e3f5ff");
        paint("M-19 2 Q-10 0 -3 1 L-10 1.6 Z M-8 4 L1 3 L-5 4Z","#559ac593");
      }));
      // Clumps of churned water roll back independently and break into
      // flecks. Keep the last foam visible while the blade is in the air.
      for (let j=0; j<6; j++) {
        const site = launches[releaseIndex-15+3*j];
        if (!site) continue;
        const age = time-site.time;
        const u = age/(.72+.32*variation(j,80));
        if (u <= 0 || u >= 1) continue;
        const split = variation(j,82);
        const px = waterX(site) - (4+25*split)*u + (j%2 ? 8 : -8);
        const py = 3+(4+31*variation(j,84))*u + 4*sin(8*u+3*j);
        fade(.79*ramp(0,.22,age)*ramp(1,.39,u), () => local(px,py,(split-.4)*.82,()=>{
          // Break into separate flecks rather than stretching into lines.
          const scatter = ramp(.03,.68,u);
          fade(.62*(1-scatter), () => {
            paint("M-15 1 L-8 -3 L-4 -2 Q0 -5 5 -2 L12 0 L6 1 Q3 4 -4 3 L-9 2 Z",
              grad(0,-3,0,4,"#a5daffa6","#669bc2a6","#24578630"));
            paint("M-12 0 Q-9 -2 -6 -1 L-4 -2 L-3 0 L-10 1Z M1 1 Q6 -2 11 0 L6 0 L5 1Z", "#ddf1ffdf");
          });
          for (let k=0; k<5+5*variation(j,123); k++) {
            const r = variation(j,90+k);
            const dx = (r-.5)*(17+24*scatter);
            const dy = (variation(j,98+k)-.5)*(7+22*scatter);
            const size = (.38+1.18*variation(j,108+k)**1.4)*(1-.31*u);
            if (variation(j,134+k)>.66) {
              local(dx,dy,variation(j,116+k)-.5,()=>{
                c.scale(size*(.56+variation(j,144+k)),size);
                paint("M-5 0 Q-3 -2 0 -1 Q2 -2 5 -.4 L3 0 L4 1 Q0 2 -5 0Z","#9bc9eb99");
                paint("M-3 0 L-1 -1 L2 -.8 L0 .3Z M3 1 L6 .5 L4 1.5Z","#eefbffdb");
              });
            } else oval(dx,dy,size*1.25,size*.74,k===1 ? "#f4dbab" : "rgba(202,227,248,"+(.4+.58*r)+")");
          }
        }));
      }
      // A film lifts with the blade, separating into two narrow filaments.
      const clear = -depth*(1+.216*Math.tan(bladeAngle));
      fade(ramp(0,2,clear)*ramp(.32,.172,elapsed)*ramp(-.02,.03,elapsed), () => {
        const h = Math.max(0,clear-5*(sin(bladeAngle)-.216*cos(bladeAngle)));
        const split = ramp(.06,.21,elapsed);
        local(surface-4,0,0,()=>{
          const edge = 6-4*split;
          const gap = ramp(.165,.315,elapsed);
          c.translate(0,-h*gap);
          c.scale(1-.64*gap,1-gap);
          paint(`M-14 1 Q-2 0 -2 ${-h} L7 ${-h-1} Q${edge} 0 10 0 L3 1 L1 ${-h*split} L-4 1Z`,
            grad(0,-h,0,2,"#c5eaffb6","#5c9cc7cb","#a1dffa20"));
          paint(`M0 ${-h} Q0 1 -11 1 Q-2 1 -1 ${-h}Z M4 ${-h} Q3 ${-.5*h} ${edge} 0 L6 ${-h-1}Z`,"#daf4ffab");
        });
      });
      // Cast spray from the two blade edges at staggered instants. Its
      // launch velocity and flight time stay fixed as the shaft swings on.
      for (let i=0; i<launches.length && launches[i].time<time; i++) {
        const site = launches[i];
        const age = time-site.time;
        if (age > .53) continue;
        const base = waterX(site);
        if (site.depth > -1.5) {
          const side = i%2 ? 1 : -1;
          const power = ramp(-1.5,3.5,site.depth);
          const span = (.20+.17*variation(i+3,3))*(.6+.4*power);
          const u = age/span;
          const dx = side*(18 + 36*variation(i,6)) - 3 + gust*12;
          const dy = (side>0 ? 10 : 1) + 13*variation(i,4);
          if (u >= 1) {
            const settle = (age-span)/.12;
            fade(power*.7*(1-settle), () => local(base+5*side+dx,dy,0,()=>{
              c.scale(.38+settle,1);
              oval(-1,-1.6,1.3,.65,"#cff1ff");
              oval(-4,-2.1,.65,.42,"#b4eaff");
              paint("M-10 0 L5 -1 L0 .5 Z M3 1 L9 0 L5 1Z","#d4f0ff");
            }));
            continue;
          }
          const height = arcHeight((side>0 ? 171 : 158)*span*span,dx);
          const size = .43 + 1.18*variation(i,7)**2;
          const vy = dy + 4*height*(2*u-1);
          const stretch = 1 + .96*Math.abs(vy)/(4*height);
          const px = base+5*side+dx*u, py = dy*u-4*height*u*(1-u);
          fade(power*ramp(0,.11,u)*ramp(1,.76,u)*(.57+.43*variation(i,12)), () => {
            local(px,py,Math.atan2(vy,dx),()=>{
              c.scale(size*stretch,size);
              paint(`M${-2*stretch} 0 L0 -.6 L.3 .3 Z`,"#bfe5ff83");
              if (i%3) {
                oval(-2.3,2.7*variation(i,42),.49,.38,"#d1efffeb");
                oval(-4.1,-2.8*variation(i,43),.35,.3,"#b9e5ffdb");
              }
              if (size > 1) {
                const length = 4.1*ramp(.57,.06,u);
                paint(`M${-1.6-length} 0 Q.9 -1.85 1.2 -.1 Q1 1.5 -1.6 0`, "#8fc3e4cb");
                oval(-1-length*.56,.38,.52,.41,"#cff6ffb0");
              } else paint("M-1.6 0 Q.9 -1.85 1.2 -.1 Q1 1.5 -1.6 0", "#7eb3dac7");
              oval(.21,-.24,.76,.49,i%7 ? "#effaff" : "#ffdf9d");
            });
          });
        } else if (releaseIndex >= 0 && dripDelays.includes(i-releaseIndex)) {
          // A few last drops drain from the lower corner of the raised blade.
          const offset = -5+4*variation(i,2);
          const start = site.depth*(1+.216*Math.tan(site.angle)) - offset*(sin(site.angle)-.216*cos(site.angle));
          const py = start+420*age*age;
          if (py >= 0) {
            const fall = Math.sqrt(Math.max(0,-start/420));
            const ageOnWater = age-fall;
            fade(.78*ramp(0,.026,ageOnWater)*ramp(.2,.04,ageOnWater), () =>
              local(base+offset+fall*42,0,0,()=>{
                c.scale(.23+ageOnWater*4,1);
                paint("M-10 0 L1 -1 L6 0 L0 .2 Z M2 1 L7 .4 L4 1Z","#d4f0ff");
              }));
            continue;
          }
          const size = .8*ramp(0,.03,age)*ramp(0,-1.4,py);
          oval(base+offset+age*42,py,size*.75,size*1.65,"#e0f5ff",.22);
        }
      }
    }
    fade(oar * (1-stow), paddleWater);
    // Reflect the rendered silhouette, including its current stride, in
    // short strips of wet stone. Leave gaps between the puddles.
    if (runWeight > .45 && !mount && !hull) {
      const matrix = c.getTransform();
      const origin = matrix.transformPoint(new DOMPoint(x-48,282));
      reflectedRunner.globalCompositeOperation = "copy";
      reflectedRunner.drawImage(air.canvas,origin.x,origin.y,96*matrix.a,174*matrix.d,0,0,96,174);
      fade(.45*runWeight*(1-jump), () => {
        for (let j=0;j<32;j++) {
          const u = j/32;
          const wet = noise(j*3,t*4);
          const offset = (wet-.5)*(4+12*u);
          fade((1-u)*(.38+wet), () => {
            c.drawImage(reflectedRunner.canvas,0,168-j*5,96,5,
              x-48+offset-19*u,456+3*j,96,1.35+1.66*wet);
          });
        }
      });
    }
    // Disturb the water at the hull, even after the paddle is out.
    fade(splashDown, () => {
      const u = clamp((lake-.56)/.175);
      for (const side of [-1,1]) {
        for (let i=0;i<14;i++) {
          const dx = side*(56+59*noise(i,6)+u*48);
          oval(bx+dx,by+18-.17*dx-4*u*(1-u)*(6+16*noise(i,9)),
            1.7+u*2,.94,"#dbf5ffd9",-.16);
        }
      }
    });
    const hop = jump * 0.5;
    // A spray of sparks follows the contact point through the change of world.
    if (hop > 0.001)
      fade(clamp(hop * 2) ** 2, () => {
        const cx = x - 6,
          cy = 454;
        const tint = [255-118*tech,205+34*tech,128+127*tech].map(Math.round).join(",");
        // Let the street sparks unfurl into petals. The inverse cue
        // carries them down to the next patch of moonlight.
        const petals = ramp(.18,.68,magic);
        if (petals) {
          for (let j=0;j<18;j++) {
            const u = fract(j*.618 + t*.54);
            const px = cx+(noise(j,35)-.5)*281-45*u;
            const py = cy-16-(82+noise(j,63)*132)*u+10*sin(u*8+j);
            fade(petals*sin(Math.PI*u)**2, () => {
              oval(px,py,1+4*petals,.45+1.6*Math.abs(cos(t*5+j)),
                j%2 ? "#ffbfa9" : "#ffe3c5",j+u*5);
            });
          }
        }
        local(cx, cy, -0.18, () => {
          c.scale(1, 0.28);
          halo(0, 0, 126, 0.55, tint);
          halo(0, 0, 65, 0.53, "255,245,212");
        });
        for (let i = 0; i < 92; i++) {
          const u = fract(t * 0.72 + i * 0.618);
          const px = cx + 127 - 294 * u;
          const py =
            cy +
            26 * u -
            16 +
            (noise(i * 3, 5) - 0.5) * (40 + u * 76) -
            12 * sin(u * TAU + i);
          fade(sin(u * Math.PI) ** 2, () => {
            const size = 0.6 + noise(i * 13, 5) * 1.7;
            halo(px, py, 5 * size, 0.48, tint);
            oval(px, py, size * 1.72, size * 0.5, "#fff7dc", -0.28);
          });
        }
      });
    c.restore();
  };
}
