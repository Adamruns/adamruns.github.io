"use strict";

document.querySelectorAll("[data-year]").forEach((node) => {
  node.textContent = new Date().getFullYear();
});

// Keep the current job's dots growing, with a row for each year.
function initTenure() {
  const current = document.querySelector("[data-since]");
  if (!current) return;
  const [startYear, startMonth] = current.dataset.since.split("-").map(Number);
  const today = new Date();
  const total = (today.getFullYear() - startYear) * 12 + today.getMonth() + 2 - startMonth;
  const years = [];
  for (let remaining = total; remaining > 0; remaining -= 12) {
    const year = document.createElement("span");
    year.style.setProperty("--months", Math.min(12, remaining));
    years.push(year);
  }
  current.replaceChildren(...years);
}

function setupDialog(dialog) {
  if (!dialog) return () => {};
  dialog
    .querySelector(".dialog-close")
    .addEventListener("click", () => dialog.close());
  dialog.addEventListener("keydown", (event) => {
    if (event.key !== "Tab") return;
    const stops = [
      ...dialog.querySelectorAll(
        'a[href], button:not([disabled]), [tabindex="0"]',
      ),
    ].filter((node) => node.getClientRects().length);
    const first = stops[0],
      last = stops[stops.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
  dialog.addEventListener("click", (event) => {
    const bounds = dialog.getBoundingClientRect();
    if (
      event.target === dialog &&
      (event.clientX < bounds.left ||
        event.clientX > bounds.right ||
        event.clientY < bounds.top ||
        event.clientY > bounds.bottom)
    )
      dialog.close();
  });
  dialog.addEventListener("close", () => {
    document.body.classList.toggle(
      "modal-open",
      Boolean(document.querySelector("dialog[open]")),
    );
  });
  return () => {
    dialog.showModal();
    dialog.scrollTop = 0;
    document.body.classList.add("modal-open");
  };
}

function initPhotos() {
  const buttons = [...document.querySelectorAll("[data-photo]")];
  const dialog = document.querySelector("#photo-dialog");
  if (!buttons.length || !dialog) return;
  const open = setupDialog(dialog);
  let current = 0;
  function show(index) {
    current = (index + buttons.length) % buttons.length;
    const original = buttons[current].querySelector("img");
    const image = document.querySelector("#lightbox-image");
    image.src = original.src;
    image.alt = original.alt;
    document.querySelector("#lightbox-caption").textContent = original.alt;
    document.querySelector("#photo-count").textContent =
      current + 1 + " / " + buttons.length;
  }
  buttons.forEach((button, index) =>
    button.addEventListener("click", () => {
      show(index);
      open();
    }),
  );
  dialog
    .querySelector("[data-photo-prev]")
    .addEventListener("click", () => show(current - 1));
  dialog
    .querySelector("[data-photo-next]")
    .addEventListener("click", () => show(current + 1));
  dialog.addEventListener("keydown", (event) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      show(current + (event.key === "ArrowLeft" ? -1 : 1));
    }
  });
  let start = null;
  const image = document.querySelector("#lightbox-image");
  image.addEventListener(
    "touchstart",
    (event) => {
      start = { x: event.touches[0].clientX, y: event.touches[0].clientY };
    },
    { passive: true },
  );
  image.addEventListener(
    "touchend",
    (event) => {
      if (!start) return;
      const dx = event.changedTouches[0].clientX - start.x;
      const dy = event.changedTouches[0].clientY - start.y;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy))
        show(current + (dx < 0 ? 1 : -1));
      start = null;
    },
    { passive: true },
  );
}

function initFilm() {
  const video = document.querySelector(".agent-film video");
  const button = document.querySelector(".agent-film button");
  if (!video || !button || !window.IntersectionObserver) return;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  let resume = !reduced.matches;

  function showState() {
    const action = video.ended ? "Replay" : video.paused ? "Play" : "Pause";
    button.classList.toggle("show-play", video.ended || (video.paused && !resume));
    button.setAttribute("aria-label", action + " agent animation");
  }

  function play() {
    // A low-power or autoplay policy may require a tap to start.
    video.play().catch((error) => {
      if (error.name !== "AbortError") {
        resume = false;
        showState();
      }
    });
  }

  function update() {
    if (!visible || document.hidden) video.pause();
    else if (resume && video.paused && !video.ended) play();
    showState();
  }

  // The whole film is a target so controls never cover the date and token count.
  button.addEventListener("click", () => {
    resume = video.paused && !reduced.matches;
    if (video.paused) play();
    else video.pause();
  });
  video.addEventListener("play", showState);
  video.addEventListener("pause", showState);
  video.addEventListener("ended", showState);
  reduced.addEventListener("change", () => {
    resume = !reduced.matches;
    if (reduced.matches) video.pause();
    else update();
  });
  document.addEventListener("visibilitychange", update);
  new IntersectionObserver(
    ([entry]) => {
      visible = entry.intersectionRatio >= 0.5;
      update();
    },
    { threshold: [0, 0.5] },
  ).observe(video);

  video.defaultPlaybackRate = video.playbackRate = 0.75;
  video.controls = false;
  button.hidden = false;
}

function initComparison(root) {
  const live = root.querySelector(".comparison-heading a");
  const site = live.href;
  const comparison = root.querySelector(".comparison");
  const stage = root.querySelector(".comparison-stage");
  const toolbar = root.querySelector(".comparison-toolbar");
  const tools = document.getElementById("comparison-tools").content.cloneNode(true);
  toolbar.append(tools.querySelector(".comparison-devices"));
  stage.before(tools.querySelector(".comparison-controls"));
  stage.append(tools);

  const range = stage.querySelector("input");
  const caption = root.querySelector("figcaption");
  const [after, before] = stage.querySelectorAll("img");
  const pages = root.querySelectorAll("[data-page]");
  const devices = root.querySelectorAll("[data-device]");
  const controls = root.querySelectorAll(".comparison-controls button");
  const reset = root.querySelector("[data-reset]");
  reset.value = root.dataset.split ?? range.defaultValue;
  range.setAttribute("aria-label", root.querySelector("h3").textContent + " original design visible");
  const hint = root.querySelector(".comparison-controls span");
  const sources = stage.querySelectorAll("source");
  const narrow = matchMedia(sources[0].media);
  const home = {
    page: "home",
    path: "",
    before: before.alt,
    after: after.alt,
    note: caption.textContent.trim(),
  };

  function showSplit(value) {
    range.value = value;
    const amount = range.valueAsNumber;
    stage.style.setProperty("--split", amount + "%");
    range.setAttribute("aria-valuetext", `${amount}% before, ${100 - amount}% after`);
    stage.classList.toggle("is-split", amount > 0 && amount < 100);
    for (const button of controls) {
      button.setAttribute("aria-pressed", String(button.value === range.value));
    }
    const atDefault = range.value === reset.value;
    hint.hidden = !atDefault;
    reset.hidden = atDefault;
  }

  // Follow the viewport until a visitor picks a different preview.
  function selectDevice(device, media) {
    comparison.dataset.view = device;
    for (const button of devices) {
      button.setAttribute("aria-pressed", String(button.dataset.device === device));
    }
    for (const source of sources) {
      if (source.media !== media) source.media = media;
    }
  }

  function showImage(image, page, side, alt) {
    const path = `assets/img/projects/${root.id}/${page}`;
    image.previousElementSibling.srcset = `${path}-phone-${side}.webp`;
    image.src = `${path}-desktop-${side}.webp`;
    image.alt = alt;
  }

  for (const button of pages) {
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-pressed") === "true") return;
      const view = button.dataset.page === "home" ? home : button.dataset;
      for (const option of pages) {
        option.setAttribute("aria-pressed", String(option === button));
      }
      showImage(before, button.dataset.original ?? view.page, "before", view.before);
      const snapshot = root.dataset.snapshot;
      showImage(after, snapshot ? `${view.page}-${snapshot}` : view.page, "after", view.after);
      live.href = site + view.path;
      caption.textContent = view.note;
    });
  }
  for (const button of devices) {
    const device = button.dataset.device;
    button.addEventListener("click", () => {
      selectDevice(device, device === "phone" ? "all" : "not all");
    });
  }
  function matchScreen() {
    selectDevice(narrow.matches ? "phone" : "desktop", narrow.media);
  }
  narrow.addEventListener("change", matchScreen);
  matchScreen();

  // Use the whole image for dragging. A vertical swipe should still scroll the page.
  let start;
  function move(event) {
    const bounds = stage.getBoundingClientRect();
    showSplit(((event.clientX - bounds.left) / bounds.width) * 100);
  }
  stage.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    stage.setPointerCapture(event.pointerId);
    start = event;
    range.focus({ preventScroll: true });
  });
  stage.addEventListener("pointermove", (event) => {
    if (!event.isPrimary || !stage.hasPointerCapture(event.pointerId)) return;
    if (!stage.classList.contains("dragging")) {
      const dx = Math.abs(event.clientX - start.clientX);
      const dy = Math.abs(event.clientY - start.clientY);
      if (dx < 5 || dx < dy) return;
      stage.classList.add("dragging");
    }
    move(event);
  });
  stage.addEventListener("pointerup", (event) => {
    if (event.isPrimary && stage.hasPointerCapture(event.pointerId)) move(event);
  });
  stage.addEventListener("lostpointercapture", () => stage.classList.remove("dragging"));
  range.addEventListener("input", () => showSplit(range.value));
  for (const button of controls) {
    button.addEventListener("click", () => {
      if (button === reset) range.focus({ preventScroll: true });
      showSplit(button.value);
    });
  }
  // Opening moves the project to a full-width row, which can push it off screen.
  root.querySelector(".comparison-details").addEventListener("toggle", (event) => {
    if (event.target.open) root.scrollIntoView({ block: "nearest" });
  });
  toolbar.hidden = false;
  stage.querySelector(".comparison-before").hidden = false;
  showSplit(reset.value);
}

initTenure();
initPhotos();
initFilm();
document.querySelectorAll(".site-project").forEach(initComparison);
