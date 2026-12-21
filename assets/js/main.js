"use strict";

document.querySelectorAll("[data-year]").forEach((node) => {
  node.textContent = new Date().getFullYear();
});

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

function initMenu() {
  const header = document.querySelector(".site-header");
  const button = header?.querySelector(".menu-button");
  if (!button) return;
  const links = header.querySelector(".site-nav");

  function setOpen(open) {
    button.setAttribute("aria-expanded", String(open));
    header.toggleAttribute("data-menu-open", open);
  }

  button.addEventListener("click", (event) => {
    const open = button.getAttribute("aria-expanded") !== "true";
    setOpen(open);
    // A keyboard click has no pointer detail.
    if (open && event.detail === 0) links.querySelector("a").focus();
  });
  links.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !header.hasAttribute("data-menu-open")) return;
    setOpen(false);
    button.focus();
  });

  function closeOutside(event) {
    if (!header.contains(event.target)) setOpen(false);
  }

  document.addEventListener("click", closeOutside);
  document.addEventListener("focusin", closeOutside);
  window
    .matchMedia("(min-width: 1051px)")
    .addEventListener("change", () => setOpen(false));
}

function initCurrentSection() {
  const sections = document.querySelectorAll("main > section");
  const links = [...document.querySelectorAll(".site-nav a")];
  if (!sections.length || !window.IntersectionObserver) return;
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        const current = target.dataset.nav ?? target.id;
        for (const link of links) {
          if (link.hash === `#${current}`) link.setAttribute("aria-current", "true");
          else link.removeAttribute("aria-current");
        }
      }
    },
    { rootMargin: "-45% 0px -54%" },
  );
  sections.forEach((section) => observer.observe(section));
}

// The dock only needs its own links while the page's résumé button is off screen.
function initDock() {
  const header = document.querySelector(".site-header");
  const actions = document.querySelectorAll(".hero .actions, .contact .actions");
  if (!actions.length || !window.IntersectionObserver) return;
  const visible = new Set();
  const observer = new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) {
      if (isIntersecting) visible.add(target);
      else visible.delete(target);
    }
    header.toggleAttribute("data-actions-visible", visible.size > 0);
  });
  actions.forEach((group) => observer.observe(group));
}

function initFilm() {
  const dialog = document.querySelector("#film-dialog");
  const opener = document.querySelector("[data-film-open]");
  if (!dialog || !opener) return;
  const open = setupDialog(dialog);
  const video = dialog.querySelector("video");
  opener.addEventListener("click", (event) => {
    event.preventDefault();
    open();
    video.play().catch(() => {});
  });
  dialog.addEventListener("close", () => video.pause());
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) video.pause();
  });
}

// Phones start with the second comparison closed to keep the page short.
function initComparisonDetails() {
  const details = document.querySelector("#smith-and-shin .comparison-details");
  if (!details || location.hash === "#smith-and-shin") return;
  details.open = !matchMedia("(max-width: 560px)").matches;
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
  toolbar.hidden = false;
  stage.querySelector(".comparison-before").hidden = false;
  showSplit(reset.value);
}

initPhotos();
initMenu();
initCurrentSection();
initDock();
initFilm();
initComparisonDetails();
document.querySelectorAll(".site-project").forEach(initComparison);
