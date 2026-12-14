// One pending frame, always for the most recent position. Leave the next
// refresh free for input when a draw takes more than half a frame.
export function seekPreview(draw, clock = window) {
  let frame = null, target, shown, nextDraw = 0;

  function update(now) {
    frame = null;
    if (target === shown) return;
    if (now < nextDraw) {
      frame = clock.requestAnimationFrame(update);
      return;
    }
    const start = clock.performance.now();
    draw(target);
    shown = target;
    nextDraw = now + 2 * (clock.performance.now() - start);
  }

  function cancel() {
    if (frame !== null) clock.cancelAnimationFrame(frame);
    frame = null;
  }

  return {
    move(time) {
      target = time;
      if (frame === null && time !== shown) frame = clock.requestAnimationFrame(update);
    },
    finish(time) {
      cancel();
      if (time !== shown) draw(time);
    },
    cancel,
  };
}
