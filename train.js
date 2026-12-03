// The first screen's scroll scene: the train crosses, the slogan lifts away, the second line
// takes over and the big number counts the tickets. Everything follows the scroll with a short
// glide, so the jumps of a mouse wheel turn into one smooth movement.
// Without this script, or with reduced motion, the first screen simply stays still.

(() => {
  const hero = document.querySelector('.hero');
  if (!hero || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  document.documentElement.classList.add('scene'); // makes the first screen tall and pins it

  const DRAWING_WIDTH = 1730; // the train drawing's width in its own units
  const GLIDE_MS = 180; // how long the scene takes to catch up with the scroll
  const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
  const all = (selector) => [...hero.querySelectorAll(selector)];
  const trainRun = hero.querySelector('.train-run');
  const message2 = hero.querySelector('.message-2');
  const introOut = hero.querySelector('.intro-out');

  // Each track is one paused animation, played by hand between two points of the scroll (0 to 1)
  let tracks = [];
  function track(elements, keyframes, from, to, { easing = 'linear', stagger = 0 } = {}) {
    elements.forEach((element, index) => {
      const animation = element.animate(keyframes, { duration: 1000, fill: 'both', easing });
      animation.pause();
      tracks.push({ animation, from: from + index * stagger, to: to + index * stagger });
    });
  }

  function build() {
    for (const { animation } of tracks) animation.cancel();
    tracks = [];
    const width = trainRun.getBoundingClientRect().width;
    const startX = new DOMMatrix(getComputedStyle(trainRun).transform).m41; // where the CSS parks it
    const endX = -width - innerWidth * 0.04;
    const turns = ((startX - endX) / (width / DRAWING_WIDTH)) * (180 / Math.PI); // rolled distance, in degrees per unit of radius

    track([trainRun], [{ transform: `translateX(${startX}px)` }, { transform: `translateX(${endX}px)` }], 0, 1);
    track(all('.spin-run:not(.small)'), [{ transform: 'none' }, { transform: `rotate(${-turns / 13}deg)` }], 0, 1);
    track(all('.spin-run.small'), [{ transform: 'none' }, { transform: `rotate(${-turns / 12}deg)` }], 0, 1);
    track(all('.lift'), [{ transform: 'none' }, { transform: 'translateY(-104%)' }], 0.03, 0.22, { stagger: 0.03 });
    track([introOut], [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'translateY(-16px)' }], 0, 0.14);
    track(all('.enter'), [{ transform: 'translateY(104%)' }, { transform: 'none' }], 0.22, 0.44, { easing: EASE_OUT, stagger: 0.04 });
    track(all('.enter-fade'), [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], 0.36, 0.52);

    // The big number: holds, then rolls to the next ticket
    const step = (n) => `translateY(${-0.86 * n}em)`;
    const frames = [{ offset: 0, transform: step(1) }];
    for (let n = 1; n <= 5; n++) {
      const rollAt = 0.12 + (n - 1) * 0.14;
      frames.push({ offset: rollAt, transform: step(n), easing: EASE_OUT }, { offset: rollAt + 0.04, transform: step(n + 1) });
    }
    frames.push({ offset: 1, transform: step(6) });
    track(all('.counter-strip'), frames, 0, 1);
  }

  function show(progress) {
    for (const { animation, from, to } of tracks) {
      animation.currentTime = Math.min(1, Math.max(0, (progress - from) / (to - from))) * 1000;
    }
    message2.style.visibility = progress > 0.2 ? 'visible' : 'hidden';
    introOut.style.visibility = progress < 0.14 ? 'visible' : 'hidden'; // no clicking what you can't see
  }

  const scrolled = () => {
    const range = hero.offsetHeight - innerHeight;
    return range > 0 ? Math.min(1, Math.max(0, -hero.getBoundingClientRect().top / range)) : 0;
  };

  let target = scrolled();
  let shown = target;
  let lastFrame = 0;
  let gliding = false;

  function glide(now) {
    const elapsed = Math.min(64, now - lastFrame);
    lastFrame = now;
    shown += (target - shown) * (1 - Math.exp(-elapsed / GLIDE_MS));
    if (Math.abs(target - shown) < 0.0004) shown = target;
    show(shown);
    gliding = shown !== target;
    if (gliding) requestAnimationFrame(glide);
  }

  function onScroll() {
    target = scrolled();
    if (gliding) return;
    gliding = true;
    lastFrame = performance.now();
    requestAnimationFrame(glide);
  }

  // For pager.js: after jumping to another part of the page, stand there without gliding
  window.pasteTrainScene = {
    settle() {
      target = shown = scrolled();
      show(shown);
    },
  };

  build();
  show(shown);
  addEventListener('scroll', onScroll, { passive: true });
  let builtForWidth = innerWidth;
  addEventListener('resize', () => {
    if (innerWidth === builtForWidth) return; // a phone's address bar coming and going changes only the height
    builtForWidth = innerWidth;
    build();
    target = shown = scrolled();
    show(shown);
  });
})();
