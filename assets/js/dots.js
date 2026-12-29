"use strict";

// The wave responds to pointer movement and rests when the pointer stops.
(() => {
  const canvas = document.querySelector(".wave-canvas");
  const ctx = canvas?.getContext("2d");
  if (!ctx || !window.ResizeObserver) return;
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

(() => {
  if (!window.ResizeObserver || !window.IntersectionObserver) return;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const refreshers = [];

  function refreshAll() {
    for (const refresh of refreshers) refresh();
  }

  reduced.addEventListener("change", refreshAll);
  document.addEventListener("visibilitychange", refreshAll);

  const clamp = (value) => Math.max(0, Math.min(1, value));
  const turn = 2 * Math.PI;

  // Read the exact application dots from the fallback SVG.
  async function readDots(image) {
    const response = await fetch(image.src, { cache: "force-cache" });
    if (!response.ok) return [];
    const svg = new DOMParser().parseFromString(await response.text(), "image/svg+xml");
    const dots = [];
    for (const path of svg.querySelectorAll("path")) {
      const radius = Number(path.getAttribute("stroke-width")) / 2;
      for (const [, x, y] of path.getAttribute("d").matchAll(/M([\d.]+) ([\d.]+)h0/g)) {
        dots.push({ x: Number(x), y: Number(y), radius });
      }
    }
    return dots;
  }

  async function mount(root) {
    const image = root.querySelector("img");
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) return;
    // Let the browser load the fallback first, including native lazy-loading.
    const dots = await readDots(image).catch(() => []);
    if (!dots.length) return;

    const width = Number(image.getAttribute("width"));
    const height = Number(image.getAttribute("height"));
    canvas.setAttribute("aria-hidden", "true");
    root.prepend(canvas);
    let visible = false;
    let frame = 0;
    let last = 0;
    let time = reduced.matches ? 2 : 0;
    let pointer = null;
    let ripple = null;
    let gradient;

    function drawDots(points, color) {
      context.beginPath();
      for (const dot of points) {
        let { x, y, radius } = dot;
        if (time < 2) {
          const crest = (x / width + 0.2 - time * 0.7) * 6;
          const wave = Math.exp(-crest * crest * 2);
          y += 15 * wave * Math.sin(crest * 4) * Math.sin(Math.PI * y / height);
          radius *= 1 + 0.36 * wave;
        }
        if (pointer) {
          const dx = x - pointer.x;
          const dy = y - pointer.y;
          const push = clamp(1 - (dx * dx + dy * dy) / 26000) ** 3 * pointer.strength;
          x += dx * push;
          y += dy * push;
          radius *= 1 - push * 0.34;
        }
        if (ripple) {
          const dx = x - ripple.x;
          const dy = y - ripple.y;
          const distance = Math.sqrt(dx * dx + dy * dy) || 1;
          const crest = (distance - ripple.age * width) / 65;
          if (Math.abs(crest) < 3) {
            const shift = 58 * (1 - ripple.age) * Math.sin(crest * 2) * Math.exp(-crest * crest);
            x += (dx / distance) * shift;
            y += (dy / distance) * shift;
          }
        }
        context.moveTo(x + radius, y);
        context.arc(x, y, radius, 0, turn);
      }
      context.fillStyle = color;
      context.fill();
    }

    function render() {
      context.clearRect(0, 0, width, height);
      drawDots(dots, gradient);
    }

    function tick(now) {
      frame = 0;
      const elapsed = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      time += elapsed;
      // Let the image recover even if the cursor comes to rest.
      if (pointer) {
        pointer.age += elapsed;
        const target = pointer.age < 0.16 ? 1 : 0;
        pointer.strength += (target - pointer.strength) * Math.min(1, elapsed * 12);
        if (!target && pointer.strength < 0.01) pointer = null;
      }
      if (ripple) {
        ripple.age += elapsed;
        if (ripple.age >= 1) ripple = null;
      }
      render();
      if (time < 2 || ripple || pointer) {
        frame = requestAnimationFrame(tick);
      } else {
        last = 0;
      }
    }

    function refresh() {
      cancelAnimationFrame(frame);
      frame = last = 0;
      if (!visible || reduced.matches || document.hidden) {
        pointer = ripple = null;
        if (reduced.matches && visible) time = Math.max(2, time);
        if (visible) render();
      } else {
        frame = requestAnimationFrame(tick);
      }
    }

    function resize() {
      const ratio = Math.min(devicePixelRatio, 2);
      const box = root.getBoundingClientRect();
      const bounds = canvas.getBoundingClientRect();
      canvas.width = Math.round(bounds.width * ratio);
      canvas.height = Math.round(bounds.height * ratio);
      const scale = (box.width * ratio) / width;
      context.setTransform(scale, 0, 0, scale, (box.left - bounds.left) * ratio, (box.top - bounds.top) * ratio);
      gradient = context.createLinearGradient(0, 0, width, height);
      gradient.addColorStop(0, "#0c2353");
      gradient.addColorStop(0.48, "#193b87");
      gradient.addColorStop(0.8, "#2859d7");
      gradient.addColorStop(1, "#2284d8");
      render();
    }

    function point(event) {
      const box = root.getBoundingClientRect();
      return {
        x: ((event.clientX - box.left) * width) / box.width,
        y: ((event.clientY - box.top) * height) / box.height,
      };
    }

    canvas.addEventListener("pointermove", (event) => {
      if (reduced.matches || event.pointerType === "touch") return;
      pointer = { ...point(event), strength: pointer?.strength || 0, age: 0 };
      if (!frame) refresh();
    });
    canvas.addEventListener("pointerdown", (event) => {
      if (reduced.matches || !event.isPrimary || event.button !== 0) return;
      ripple = { ...point(event), age: 0 };
      if (!frame) refresh();
    });

    resize();
    new ResizeObserver(resize).observe(root);
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      refresh();
    }).observe(root);
    refreshers.push(refresh);
  }

  for (const root of document.querySelectorAll(".dot-art")) {
    const image = root.querySelector("img");
    if (image.complete) mount(root);
    else image.addEventListener("load", () => mount(root), { once: true });
  }
})();
