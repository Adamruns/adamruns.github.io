(() => {
  const canvas = document.querySelector(".wave-canvas");
  const ctx = canvas.getContext("2d");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const { sin, cos } = Math;
  let points = [],
    width,
    height,
    dx = 0,
    dy = 0,
    toX = 0,
    toY = 0,
    frame;

  function render() {
    ctx.clearRect(0, 0, width, height);
    for (const p of points) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x + dx * p.depth, p.y + dy * p.depth, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function build() {
    width = canvas.offsetWidth;
    height = canvas.offsetHeight;
    const scale = Math.min(3, devicePixelRatio || 1);
    canvas.width = width * scale;
    canvas.height = height * scale;
    ctx.scale(scale, scale);
    const phone = matchMedia("(max-width: 720px)").matches;
    const cols = phone ? 100 : 128;
    const rows = phone ? 29 : 48;
    const size = phone ? Math.min(1.4, width / 355) : Math.max(1.3, width / 455);
    let seed = 11;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    points = [];
    for (let i = 0; i <= cols; i++) {
      const u = i / cols;
      for (let j = 0; j <= rows; j++) {
        const v = j / rows - 0.5;
        const phase = (phone ? 7.9 : 8.2) * u - 0.34 + 2.22 * v;
        const opacity = phone ? 1 : clamp((u - 0.045) * 4.2);
        const scatter = phone ? 0 : (1 - opacity) ** 3;
        const x = u * 752 + 40 * v + sin(u * 9 + 0.4) * v * 108;
        const y = 249 + sin(phase) * (113 + 54 * v) + v * 204 + 54 * sin(u * 10 - 0.29 + v * 4);
        const z = 0.5 + 0.5 * sin(u * 5.2 - v * 3.45);
        const color = [65 - 51 * z, 151 - 111 * z, 253 - 126 * z * z].map(Math.round);
        points.push({
          x: (phone ? (x - 90) / 555 : (x + 4) / 642) * width + scatter * 74 * (random() - 0.5),
          y: (y / 536) * height + scatter * 166 * (random() - 0.5),
          depth: z - 0.5,
          r: (0.49 + z) * size,
          color: "rgba(" + color.join(",") + "," + opacity * (0.48 + 0.52 * z) + ")",
        });
      }
    }
    points.sort((a, b) => a.depth - b.depth);
    render();
  }

  function ease() {
    dx += (toX - dx) * 0.085;
    dy += (toY - dy) * 0.085;
    render();
    frame = Math.abs(dx - toX) + Math.abs(dy - toY) > 0.1 ? requestAnimationFrame(ease) : 0;
  }
  function steer(x, y) {
    toX = x;
    toY = y;
    if (!frame && !motion.matches) frame = requestAnimationFrame(ease);
  }
  const section = canvas.closest("section");
  section.addEventListener("pointermove", (event) => {
    if (motion.matches || event.pointerType === "touch") return;
    const bounds = canvas.getBoundingClientRect();
    steer(
      (clamp((event.clientX - bounds.left) / width) - 0.5) * 38,
      ((event.clientY - bounds.top) / height - 0.5) * 40,
    );
  });
  section.addEventListener("pointerleave", () => steer(0, 0));
  motion.addEventListener("change", () => {
    cancelAnimationFrame(frame);
    frame = dx = dy = toX = toY = 0;
    render();
  });
  new ResizeObserver(build).observe(canvas);
  build();
})();
