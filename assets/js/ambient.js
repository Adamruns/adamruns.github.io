/* Afterglow light ribbons. Autoplays while visible; no control panel. */
function initAfterglow() {
  const canvas = document.querySelector("#afterglow-canvas");
  const ctx = canvas?.getContext("2d");
  if (!ctx || !window.ResizeObserver || !window.IntersectionObserver) return;
  const intro = canvas.closest(".intro");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const tau = Math.PI * 2;
  let width = 0,
    height = 0,
    frame = 0,
    last = 0,
    elapsed = 0;
  let visible = true,
    scroll = 0,
    clock = 0;
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
  function draw() {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    // The canvas is three portrait diameters wide. Work in portrait radii.
    const radius = width / 6;
    const rows = radius < 100 ? 32 : 42;
    const columns = radius < 100 ? 96 : 128;
    const rotation = -0.31 + 0.05 * Math.sin(clock * 0.32) + scroll * 0.09;
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.rotate(rotation);
    const gradient = ctx.createLinearGradient(-2.5 * radius, 0, 2.5 * radius, 0);
    gradient.addColorStop(0, "#4256ff");
    gradient.addColorStop(0.26, "#6fdcff");
    gradient.addColorStop(0.52, "#a8bcff");
    gradient.addColorStop(0.76, "#daacff");
    gradient.addColorStop(1, "#755bff");
    ctx.strokeStyle = gradient;
    ctx.lineWidth = radius < 100 ? 0.85 : 1.1;
    // Hide the far side of the loop behind the photo. The near side
    // sweeps across its lower rim, leaving the face clear.
    ctx.beginPath();
    ctx.rect(-width, -height, 2 * width, 2 * height);
    ctx.moveTo(-radius, 0);
    ctx.arc(0, 0, radius, Math.PI, tau);
    ctx.clip("evenodd");
    for (let row = 0; row < rows; row++) {
      const v = row / rows;
      const phase = v * tau;
      ctx.globalAlpha = 0.24 + 0.5 * Math.sin(v * Math.PI);
      ctx.beginPath();
      for (let i = 0; i <= columns; i++) {
        const u = (i / columns) * tau;
        const wave = Math.sin(u * 2 + clock * 0.45 + phase) * 0.18;
        const r = 2.04 + 0.46 * Math.cos(phase) + wave;
        const x = Math.cos(u) * r;
        const y =
          Math.sin(u) * (1 + 0.23 * Math.sin(phase + u * 2 + clock * 0.4)) +
          Math.sin(u * 2 + clock * 0.35) * 0.12;
        ctx.lineTo(x * radius, y * radius);
      }
      ctx.shadowBlur = row % 8 === 0 ? 10 : 0;
      ctx.shadowColor = "#719aff";
      ctx.stroke();
    }
    ctx.restore();
  }
  function allowed() {
    return visible && !document.hidden;
  }
  function tick(now) {
    frame = 0;
    if (!allowed()) return;
    if (motion.matches) {
      clock = 0;
      draw();
      return;
    }
    if (now - last >= 32) {
      elapsed += Math.min(now - last, 65) / 1000;
      clock = elapsed + scroll * 1.2;
      draw();
      last = now;
    }
    frame = requestAnimationFrame(tick);
  }
  function sync() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    if (!allowed()) return;
    if (motion.matches) {
      clock = 0;
      draw();
    } else {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  }
  function resize() {
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  }
  let scrollFrame = 0;
  window.addEventListener(
    "scroll",
    () => {
      if (motion.matches || !allowed() || scrollFrame) return;
      scrollFrame = requestAnimationFrame(() => {
        scrollFrame = 0;
        scroll = clamp(-intro.getBoundingClientRect().top / innerHeight, -1, 1);
      });
    },
    { passive: true },
  );
  motion.addEventListener("change", () => {
    sync();
  });
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    sync();
  }).observe(canvas);
  document.addEventListener("visibilitychange", sync);
  resize();
  sync();
}
