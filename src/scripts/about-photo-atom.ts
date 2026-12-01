// About page banner: photos appear one by one at an even pace, circle an empty
// centre on three unseen orbits, spiral into it and come back out as the UpBuff logo.
// All positions are in the units of the original 3834 x 2171 collage.

const SOURCE_WIDTH = 3834;
const ORBIT_TILTS = [0, 60, 120]; // degrees, one per orbit
const ORBIT_A = 1000; // long radius of each orbit
const ORBIT_B = 310; // short radius of each orbit
const ORBIT_BUBBLE = 230; // photo diameter while orbiting
const SPIN_SPEED = 0.0011; // steady circling speed, radians per millisecond
const SPIN_BUILD = 0.0000013; // how fast the circling winds up before the logo forms
const TAIL_STEPS = 30; // comet tail: how many soft puffs, and the time between them
const TAIL_STEP_TIME = 18;
const TAIL_OVERFLOW = 0.15; // the tail canvas is taller than the scene by this share, top and bottom

// Timeline in milliseconds.
const REVEAL_START = 300; // every photo appears at the same pace
const REVEAL_GAP = 210;
const REVEAL_FADE = 520;
const GATHER_START = 4300; // photos ease out to their orbits
const GATHER_TIME = 1500;
const HOLD_END = 7200; // the molecule turns steadily until here, then winds up
const COLLAPSE_START = 8000; // photos sweep into the centre
const COLLAPSE_END = 9000;
const LOGO_START = 8850;
const FAN_START = 9300; // photos slide out from behind the logo as it settles
const FAN_WAIT = 200; // they take their place behind it this long before sliding
const FAN_GAP = 45;
const FAN_TIME = 1000;
const FADE_START = 18600;
const LOOP = 20000;

const clamp = (value: number) => Math.min(1, Math.max(0, value));
const span = (time: number, start: number, length: number) => clamp((time - start) / length);
const easeOut = (p: number) => 1 - Math.pow(1 - p, 3);
const easeIn = (p: number) => p * p * p;
const easeInOut = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
// Settles like a spring: starts from rest, overshoots a little, eases to a stop.
const SPRING_END = 1 - Math.exp(-6) * (Math.cos(7) + (6 / 7) * Math.sin(7));
const easeSpring = (p: number) =>
  p >= 1 ? 1 : (1 - Math.exp(-6 * p) * (Math.cos(7 * p) + (6 / 7) * Math.sin(7 * p))) / SPRING_END;
const mix = (from: number, to: number, p: number) => from + (to - from) * p;

function setupPhotoAtom() {
  const scene = document.querySelector<HTMLElement>('.about-photo-atom');
  if (!scene || scene.dataset.ready || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const logo = scene.querySelector<HTMLElement>('.atom-logo');
  const sparks = scene.querySelector<HTMLElement>('.atom-sparks');
  const tails = scene.querySelector<HTMLCanvasElement>('.atom-tails');
  const pen = tails?.getContext('2d');
  if (!logo || !sparks || !tails || !pen) return;

  const centerX = Number(scene.dataset.centerX);
  const centerY = Number(scene.dataset.centerY);
  const photos = Array.from(scene.querySelectorAll<HTMLElement>('.atom-photo')).map((element, index) => {
    const ring = index % ORBIT_TILTS.length;
    const slot = Math.floor(index / ORBIT_TILTS.length);
    const perRing = Math.ceil((17 - ring) / ORBIT_TILTS.length);
    return {
      element,
      x: Number(element.dataset.x),
      y: Number(element.dataset.y),
      size: Number(element.dataset.size),
      tilt: (ORBIT_TILTS[ring] * Math.PI) / 180,
      angle: (slot / perRing) * Math.PI * 2 + ring * 0.7,
      direction: ring === 1 ? -1 : 1,
      revealStart: REVEAL_START + index * REVEAL_GAP,
      revealTime: REVEAL_FADE,
      fanStart: FAN_START + index * FAN_GAP,
    };
  });

  scene.dataset.ready = 'true';
  scene.classList.add('is-animating');

  let unit = 1;
  let pixelRatio = 1;
  function measure() {
    const box = scene!.getBoundingClientRect();
    unit = box.width / SOURCE_WIDTH;
    pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
    tails!.width = Math.round(box.width * pixelRatio);
    tails!.height = Math.round(box.height * (1 + 2 * TAIL_OVERFLOW) * pixelRatio);
  }
  measure();
  let visible = false;
  let clock = 0;
  let last = 0;

  function place(element: HTMLElement, dx: number, dy: number, scale: number, opacity: number, layer?: number) {
    element.style.transform = `translate(${(dx * unit).toFixed(2)}px, ${(dy * unit).toFixed(2)}px) scale(${scale.toFixed(4)})`;
    element.style.opacity = opacity.toFixed(3);
    element.style.visibility = opacity < 0.01 ? 'hidden' : 'visible';
    if (layer !== undefined) element.style.zIndex = String(layer);
  }

  // Where a photo is on its way to, or around, the atom at a given moment.
  function orbitState(photo: (typeof photos)[number], time: number) {
    // Photos ease out to their orbits, turn steadily, then wind up and sweep inward.
    const gather = easeInOut(span(time, GATHER_START, GATHER_TIME));
    const shrink = 1 - easeIn(span(time, COLLAPSE_START, COLLAPSE_END - COLLAPSE_START));
    const wind = Math.max(0, time - HOLD_END);
    const spin = Math.max(0, time - GATHER_START) * SPIN_SPEED + wind * wind * SPIN_BUILD;
    const theta = photo.angle + photo.direction * spin;
    const depth = Math.sin(theta);
    const ex = ORBIT_A * shrink * Math.cos(theta);
    const ey = ORBIT_B * shrink * depth;
    const orbitX = centerX + ex * Math.cos(photo.tilt) - ey * Math.sin(photo.tilt);
    const orbitY = centerY + ex * Math.sin(photo.tilt) + ey * Math.cos(photo.tilt);
    const orbitScale = ((ORBIT_BUBBLE * (1 + 0.24 * depth)) / photo.size) * (0.2 + 0.8 * shrink);
    return {
      x: mix(photo.x, orbitX, gather),
      y: mix(photo.y, orbitY, gather),
      scale: mix(1, orbitScale, gather),
      fade: easeInOut(clamp(shrink / 0.35)),
      depth,
      gather,
    };
  }

  // One soft round puff of light; the tails are built from many of these.
  const puff = document.createElement('canvas');
  puff.width = puff.height = 64;
  const puffPen = puff.getContext('2d')!;
  const puffGlow = puffPen.createRadialGradient(32, 32, 0, 32, 32, 32);
  puffGlow.addColorStop(0, 'rgba(226, 255, 180, 1)');
  puffGlow.addColorStop(0.3, 'rgba(110, 225, 140, 0.55)');
  puffGlow.addColorStop(0.65, 'rgba(50, 190, 110, 0.16)');
  puffGlow.addColorStop(1, 'rgba(39, 174, 97, 0)');
  puffPen.fillStyle = puffGlow;
  puffPen.fillRect(0, 0, 64, 64);

  // A comet tail: soft puffs along the places the photo has just been. They grow wider
  // and fainter with distance, so the tail spreads out like mist and has no hard edge.
  function drawTail(photo: (typeof photos)[number], time: number, now: ReturnType<typeof orbitState>) {
    const strength = now.gather * now.fade * (0.65 + 0.175 * (now.depth + 1));
    if (strength < 0.02) return;
    const offsetY = tails!.height * (TAIL_OVERFLOW / (1 + 2 * TAIL_OVERFLOW));
    const px = unit * pixelRatio;
    // Keep the tail from wrapping round the orbit once the circling winds up.
    const speedUp = 1 + (Math.max(0, time - HOLD_END) * 2 * SPIN_BUILD) / SPIN_SPEED;
    const stepTime = TAIL_STEP_TIME / Math.pow(speedUp, 0.7);
    const head = Math.min(photo.size * now.scale, ORBIT_BUBBLE * 1.3) * 0.5 * px;
    for (let step = TAIL_STEPS; step >= 1; step--) {
      const point = orbitState(photo, time - step * stepTime);
      const along = step / TAIL_STEPS;
      const radius = head * (0.85 + 1.5 * along);
      pen!.globalAlpha = 0.27 * strength * Math.pow(1 - along, 1.6);
      pen!.drawImage(puff, point.x * px - radius, point.y * px + offsetY - radius, radius * 2, radius * 2);
    }
    pen!.globalAlpha = 1;
  }

  function draw(time: number) {
    const ending = 1 - easeInOut(span(time, FADE_START, 900));
    pen!.clearRect(0, 0, tails!.width, tails!.height);

    photos.forEach((photo) => {
      if (time >= COLLAPSE_END) {
        // Each photo waits at full size behind the logo circle, hidden by it, then
        // slides out from under its edge to its place in the collage.
        const fan = span(time, photo.fanStart, FAN_TIME);
        const out = easeSpring(fan);
        place(
          photo.element,
          mix(centerX - photo.x, 0, out),
          mix(centerY - photo.y, 0, out),
          mix(0.86, 1, out),
          time < FAN_START - FAN_WAIT ? 0 : ending,
          1
        );
        return;
      }

      const now = orbitState(photo, time);
      const reveal = easeOut(span(time, photo.revealStart, photo.revealTime));
      if (time > GATHER_START) drawTail(photo, time, now);
      place(
        photo.element,
        now.x - photo.x,
        now.y - photo.y,
        now.scale * (0.72 + 0.28 * reveal),
        reveal * now.fade,
        now.gather > 0.5 && now.depth < 0 ? 1 : 3
      );
    });

    // The small sparkling stars: there from the start and all the way through.
    sparks!.style.opacity = (easeInOut(span(time, 150, 900)) * ending).toFixed(3);

    const logoIn = span(time, LOGO_START, 750);
    place(logo!, 0, 0, Math.max(0.01, easeSpring(logoIn)), easeOut(clamp(logoIn * 2.6)) * ending);
  }

  function frame(now: number) {
    if (!scene!.isConnected) return;
    if (visible) {
      clock = (clock + Math.min(now - last, 100)) % LOOP;
      draw(clock);
    }
    last = now;
    requestAnimationFrame(frame);
  }

  new ResizeObserver(() => {
    measure();
    draw(clock);
  }).observe(scene);
  new IntersectionObserver(([entry]) => (visible = entry.isIntersecting), { threshold: 0.15 }).observe(scene);

  // Lets a test or the browser console jump to any moment of the sequence.
  scene.addEventListener('atom:seek', (event) => {
    clock = Number((event as CustomEvent).detail) % LOOP;
    draw(clock);
  });

  draw(0);
  requestAnimationFrame((now) => {
    last = now;
    frame(now);
  });
}

setupPhotoAtom();
document.addEventListener('astro:page-load', setupPhotoAtom);
