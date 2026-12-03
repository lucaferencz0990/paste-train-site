// Section by section: with a mouse or trackpad, a turn of the wheel at the end of a section fades
// it out and fades the next one in, instead of scrolling from one to the other. Inside a section
// taller than the screen (and inside the train scene) the wheel scrolls as usual until its end.
// Touch screens and reduced motion keep ordinary scrolling.

(() => {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (!matchMedia('(hover: hover) and (pointer: fine)').matches) return;

  const sections = [...document.querySelectorAll('[data-page]')];
  if (sections.length < 2) return;
  document.documentElement.classList.add('paged'); // each section fills the screen

  const FADE_OUT_MS = 220;
  const FADE_IN_MS = 420;
  const NEW_GESTURE_MS = 160; // a pause this long between wheel events starts a new gesture
  const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)';
  const EDGE = 2;

  const topOf = (section) => section.getBoundingClientRect().top + scrollY;
  // Where the page stands when a section's end is in view
  const endOf = (section) => Math.max(topOf(section), topOf(section) + section.offsetHeight - innerHeight);
  // The section filling the screen: the last one starting above its middle
  const current = () => {
    const middle = scrollY + innerHeight / 2;
    let index = 0;
    sections.forEach((section, i) => {
      if (topOf(section) <= middle) index = i;
    });
    return index;
  };
  const atEnd = (i) => scrollY >= endOf(sections[i]) - EDGE;
  const atStart = (i) => scrollY <= topOf(sections[i]) + EDGE;
  const jump = (y) => scrollTo({ top: y, behavior: 'instant' });

  let turning = false;
  async function turnTo(index, landAt = 'start') {
    if (turning || index < 0 || index >= sections.length) return;
    turning = true;
    const from = sections[current()];
    const to = sections[index];
    try {
      await from.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_OUT_MS, easing: 'ease-out', fill: 'forwards' }).finished;
      to.style.opacity = '0';
      jump(landAt === 'end' ? endOf(to) : topOf(to));
      window.pasteTrainScene?.settle(); // the train stands where this scroll puts it, without gliding there
      for (const animation of from.getAnimations()) animation.cancel();
      const fadeIn = to.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_IN_MS, easing: EASE_OUT });
      to.style.opacity = '';
      await fadeIn.finished;
    } finally {
      turning = false;
    }
  }

  // ---------- The wheel ----------

  let lastWheel = 0;
  let gestureFromEdge = false;
  addEventListener(
    'wheel',
    (event) => {
      if (event.ctrlKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return; // zooming, or sideways
      const now = performance.now();
      const newGesture = now - lastWheel > NEW_GESTURE_MS;
      lastWheel = now;
      if (turning) return void event.preventDefault();

      const i = current();
      const down = event.deltaY > 0;
      const atEdge = down ? atEnd(i) : atStart(i);
      // Only a gesture that starts at the edge turns the page: a fling that merely reaches it stops there
      if (newGesture) gestureFromEdge = atEdge;
      if (atEdge) {
        event.preventDefault();
        if (gestureFromEdge) {
          gestureFromEdge = false;
          void turnTo(down ? i + 1 : i - 1, down ? 'start' : 'end');
        }
        return;
      }
      // Don't scroll past the edge into the next section: stop at it
      const pixels = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
      const stop = down ? endOf(sections[i]) : topOf(sections[i]);
      if (down ? scrollY + pixels > stop : scrollY + pixels < stop) {
        event.preventDefault();
        jump(stop);
      }
    },
    { passive: false },
  );

  // ---------- Keys ----------

  const typingIn = (element) => element?.closest?.('input, textarea, select, [contenteditable=""], [contenteditable="true"]');
  addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey || typingIn(event.target)) return;
    const page = innerHeight * 0.85;
    const steps = { ArrowDown: 80, ArrowUp: -80, PageDown: page, PageUp: -page, ' ': event.shiftKey ? -page : page };
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      return void turnTo(event.key === 'Home' ? 0 : sections.length - 1);
    }
    const step = steps[event.key];
    if (step === undefined || (event.key === ' ' && event.target?.closest?.('button, a, label'))) return;
    event.preventDefault();
    if (turning) return;
    const i = current();
    const down = step > 0;
    if (down ? atEnd(i) : atStart(i)) return void turnTo(down ? i + 1 : i - 1, down ? 'start' : 'end');
    const target = down ? Math.min(scrollY + step, endOf(sections[i])) : Math.max(scrollY + step, topOf(sections[i]));
    scrollTo({ top: target, behavior: 'smooth' });
  });

  // ---------- Links to a section ----------

  document.addEventListener('click', (event) => {
    const link = event.target.closest?.('a[href^="#"]');
    const target = link && document.getElementById(link.getAttribute('href').slice(1));
    const index = target ? sections.findIndex((section) => section.contains(target)) : -1;
    if (index < 0) return;
    event.preventDefault();
    if (index !== current()) void turnTo(index);
    else jump(topOf(sections[index]));
  });

  // ---------- Anything else that leaves the page between two sections ----------
  // (dragging the scroll bar, tabbing to a field, find in page): settle on the nearer edge

  addEventListener('scrollend', () => {
    if (turning) return;
    for (let i = 0; i < sections.length - 1; i++) {
      const end = endOf(sections[i]);
      const nextTop = topOf(sections[i + 1]);
      if (scrollY > end + EDGE && scrollY < nextTop - EDGE) {
        scrollTo({ top: scrollY - end < nextTop - scrollY ? end : nextTop, behavior: 'smooth' });
        return;
      }
    }
  });
})();
