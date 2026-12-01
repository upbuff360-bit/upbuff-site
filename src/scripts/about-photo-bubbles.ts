const duration = 23_000;
const sourceWidth = 3834;
const at = (milliseconds: number) => milliseconds / duration;

function setupPhotoBubbles() {
  const scene = document.querySelector<HTMLElement>('.about-photo-bubbles');
  if (!scene || scene.dataset.ready || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const photos = Array.from(scene.querySelectorAll<HTMLElement>('.photo-bubble:not(.logo-bubble)'));
  const logo = scene.querySelector<HTMLElement>('.logo-bubble');
  const bonds = scene.querySelector<SVGElement>('.molecule-bonds');
  if (!logo || !bonds) return;

  scene.dataset.ready = 'true';
  scene.classList.add('is-animating');
  let animations: Animation[] = [];
  let visible = false;
  const centerX = Number(scene.dataset.centerX);
  const centerY = Number(scene.dataset.centerY);

  function buildAnimations() {
    animations.forEach((animation) => animation.cancel());
    animations = [];
    const scale = scene!.getBoundingClientRect().width / sourceWidth;

    photos.forEach((photo, index) => {
      // The first five photos have a full second between entrances. The rest arrive quickly.
      const revealStart = index < 5 ? 300 + index * 1_000 : 5_200 + (index - 5) * 280;
      const revealEnd = revealStart + (index < 5 ? 700 : 230);
      const x = Number(photo.dataset.x);
      const y = Number(photo.dataset.y);
      const target = `translate(${(Number(photo.dataset.targetX) - x) * scale}px, ${(Number(photo.dataset.targetY) - y) * scale}px) scale(.44)`;
      const collapsed = `translate(${(centerX - x) * scale}px, ${(centerY - y) * scale}px) scale(.04)`;

      animations.push(
        photo.animate(
          [
            { offset: 0, opacity: 0, transform: 'scale(.5)' },
            { offset: at(revealStart), opacity: 0, transform: 'scale(.5)', easing: 'ease-out' },
            { offset: at(revealEnd), opacity: 1, transform: 'scale(1)' },
            { offset: at(10_500), opacity: 1, transform: 'scale(1)', easing: 'cubic-bezier(.2,.7,.2,1)' },
            { offset: at(13_500), opacity: 1, transform: target },
            { offset: at(14_900), opacity: 1, transform: target, easing: 'cubic-bezier(.65,0,.75,1)' },
            { offset: at(17_500), opacity: 0, transform: collapsed },
            { offset: 1, opacity: 0, transform: collapsed },
          ],
          { duration, iterations: Infinity, fill: 'both' }
        )
      );
    });

    animations.push(
      logo!.animate(
        [
          { offset: 0, opacity: 0, transform: 'scale(.7)' },
          { offset: at(8_800), opacity: 0, transform: 'scale(.7)', easing: 'ease-out' },
          { offset: at(9_700), opacity: 1, transform: 'scale(1)' },
          { offset: at(10_500), opacity: 1, transform: 'scale(1)', easing: 'ease-in-out' },
          { offset: at(13_500), opacity: 1, transform: 'scale(.6)' },
          { offset: at(14_900), opacity: 1, transform: 'scale(.6)', easing: 'ease-out' },
          { offset: at(17_500), opacity: 1, transform: 'scale(1.12)', easing: 'ease-out' },
          { offset: at(18_000), opacity: 1, transform: 'scale(1)' },
          { offset: at(22_200), opacity: 1, transform: 'scale(1)' },
          { offset: 1, opacity: 0, transform: 'scale(.9)' },
        ],
        { duration, iterations: Infinity, fill: 'both' }
      )
    );

    animations.push(
      bonds!.animate(
        [
          { offset: 0, opacity: 0 },
          { offset: at(13_200), opacity: 0 },
          { offset: at(13_700), opacity: 1 },
          { offset: at(14_900), opacity: 1 },
          { offset: at(16_300), opacity: 0 },
          { offset: 1, opacity: 0 },
        ],
        { duration, iterations: Infinity, fill: 'both' }
      )
    );

    if (!visible) animations.forEach((animation) => animation.pause());
  }

  buildAnimations();
  new ResizeObserver(buildAnimations).observe(scene);
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.isIntersecting;
      animations.forEach((animation) => (visible ? animation.play() : animation.pause()));
    },
    { threshold: 0.15 }
  ).observe(scene);
}

setupPhotoBubbles();
document.addEventListener('astro:page-load', setupPhotoBubbles);
