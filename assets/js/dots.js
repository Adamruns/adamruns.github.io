"use strict";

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

  // draw_dots.py groups round, zero-length strokes by diameter. Use those exact
  // positions so the face, file branches and application count match the SVGs.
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

  // Loosen the edges of the printed portrait into individual airborne dots.
  // Keep the same composition when reloaded or resized.
  function scatter(dots) {
    const ink = [];
    const accents = [];
    let seed = 17;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const dot of dots) {
      const { x, y } = dot;
      const outside = Math.hypot((x - 380) / 233, (y - 305) / 272);
      const sky = (y < 515 || x < 295) && outside > 1 && dot.radius < 3.4;
      const jacket = clamp((y + 0.29 * (x - 500) - 790) / 213);
      const spread = sky ? 1 : jacket;
      const angle = random() * turn;
      const distance = spread * spread * random();
      dot.x += 56 + distance * (215 * Math.cos(angle) + 240 * jacket);
      dot.y += -30 + distance * 164 * Math.sin(angle);
      if (sky) {
        dot.radius = random() < 0.14 ? 2 + 5 * random() : 0;
        // Leave negative space around the eyes, smile and the adjacent copy.
        if (dot.x < 44 || Math.hypot((dot.x - 440) / 256, (dot.y - 276) / 300) < 1) continue;
        if (dot.radius) accents.push(dot);
      } else {
        dot.radius *= 1 - 0.67 * jacket;
        ink.push(dot);
      }
      dot.radius *= clamp((dot.y + 130) / 130) * clamp((1130 - dot.y) / 160);
      dot.drift = spread * (8 + random() * 34);
      dot.phase = random() * turn;
    }
    return { ink, accents };
  }

  // Rows of dots travel along a twisting surface behind the portrait.
  function ribbon(context, time, compact) {
    const step = compact ? 22 : 16;
    const rows = compact ? 23 : 34;
    for (let row = 0; row <= rows; row++) {
      const v = row / rows;
      context.beginPath();
      for (let x = -128 + ((time * 38 + v * 260) % step); x < 1640; x += step) {
        const wave = x * 0.005 + 1.2 * Math.sin(time * 0.62) - 0.6;
        const y = 770 - x * 0.23 - 176 * Math.cos(wave + v) + (v - 0.5) * 430
          + 125 * Math.sin(x * 0.007 - v * 4 + time * 0.7);
        const edge = clamp((x + (compact ? 12 : 104)) / 225) * clamp((1640 - x) / 260)
          * clamp((1110 - y) / 160) * clamp((y + 136) / 170);
        const behind = clamp((Math.hypot((x - 440) / 267, (y - 345) / 350) - 1) * 3);
        const radius = edge * behind * (compact ? 6 : 4.2) * (0.81 + 0.19 * Math.cos(wave + v * 3));
        if (radius < 0.6) continue;
        context.moveTo(x + radius, y);
        context.arc(x, y, radius, 0, turn);
      }
      context.fillStyle = `hsla(${231 - v * 39}, 78%, 51%, ${0.14 + 0.53 * Math.sin(v * Math.PI)})`;
      context.fill();
    }
  }

  async function mount(root) {
    const image = root.querySelector("img");
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) return;
    // Let the browser load the fallback first, including native lazy-loading.
    const dots = await readDots(image).catch(() => []);
    if (!dots.length) return;

    const portrait = root.classList.contains("portrait");
    const { ink, accents } = portrait ? scatter(dots) : { ink: dots };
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
    let compact;

    function drawDots(points, color) {
      context.beginPath();
      for (const dot of points) {
        let { x, y, radius } = dot;
        if (portrait) {
          // A rolling current gathers the outer dots into the silhouette.
          const drift = dot.drift * Math.sin(time * 0.9 + dot.phase);
          x += drift;
          y += drift * 0.46;
          if (time < 2) {
            const opening = clamp(1 - time + (x + y - 1000) * 0.00035) ** 3;
            const distance = opening * (24 + dot.drift * 8);
            x += distance * Math.cos(dot.phase);
            y += distance * Math.sin(dot.phase);
            radius *= 1 - opening * 0.24;
          }
        } else if (time < 2) {
          // Pass a single wave through the diagram and figure, then rest.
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
      context.clearRect(-width, -height, 3 * width, 3 * height);
      if (portrait) {
        ribbon(context, time, compact);
        drawDots(accents, "#4278ef85");
      }
      drawDots(ink, gradient);
    }

    function tick(now) {
      frame = 0;
      const elapsed = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      time += elapsed;
      // Let the image recover even if the cursor comes to rest on the face.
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
      if (portrait || time < 2 || ripple || pointer) {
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
      compact = box.width < 360;
      canvas.width = Math.round(bounds.width * ratio);
      canvas.height = Math.round(bounds.height * ratio);
      const scale = (box.width * ratio) / width;
      context.setTransform(scale, 0, 0, scale, (box.left - bounds.left) * ratio, (box.top - bounds.top) * ratio);
      gradient = context.createLinearGradient(0, 0, portrait ? 420 : width, height);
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
