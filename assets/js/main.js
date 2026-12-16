"use strict";

const ACTIVITY_DAY_MILLISECONDS = 24 * 60 * 60 * 1000;
const ACTIVITY_DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const ACTIVITY_MONTH_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});
const ACTIVITY_UPDATED_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
});
const NUMBER_FORMAT = new Intl.NumberFormat("en-US");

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
    window.dispatchEvent(new Event("modalchange"));
  });
  return () => {
    dialog.showModal();
    dialog.scrollTop = 0;
    document.body.classList.add("modal-open");
    window.dispatchEvent(new Event("modalchange"));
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
  const links = header.querySelector(".section-links");
  function setOpen(open) {
    if (open === header.hasAttribute("data-menu-open")) return;
    button.setAttribute("aria-expanded", String(open));
    header.toggleAttribute("data-menu-open", open);
    if (links.getAttribute("role") === "tablist") {
      links.setAttribute("aria-orientation", open ? "vertical" : "horizontal");
    }
    if (!open) revealTab(links);
  }
  button.addEventListener("click", (event) => {
    const open = button.getAttribute("aria-expanded") !== "true";
    setOpen(open);
    if (open && event.detail === 0) {
      (
        links.querySelector('[aria-selected="true"]') || links.firstElementChild
      ).focus();
    }
  });
  header
    .querySelectorAll(".site-nav a")
    .forEach((link) => link.addEventListener("click", () => setOpen(false)));
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !header.hasAttribute("data-menu-open"))
      return;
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

// Keep the active tab in view without scrolling the page underneath it.
function revealTab(links) {
  const active = links.querySelector('[aria-selected="true"]');
  if (!active || links.scrollWidth <= links.clientWidth) return;
  links.scrollLeft =
    active.offsetLeft - (links.clientWidth - active.offsetWidth) / 2;
}

function initSections() {
  const pager = document.querySelector(".section-pager");
  if (!pager) return;
  const links = document.querySelector(".section-links");
  const tabs = [...links.querySelectorAll("a")];
  const panels = tabs.map((tab) => document.getElementById(tab.hash.slice(1)));
  const previous = pager.querySelector('[rel="prev"]');
  const next = pager.querySelector('[rel="next"]');
  const resumeTitle = document.querySelector(".resume-title");
  const title = document.title;
  let active = -1;

  function setNeighbor(link, tab) {
    link.hidden = !tab;
    if (tab) {
      link.href = tab.hash;
      link.textContent = tab.textContent;
    }
  }

  function select(index) {
    if (active !== index) {
      if (active === 0) panels[0].classList.add("intro-seen");
      active = index;
      tabs.forEach((tab, i) => {
        tab.tabIndex = i === index ? 0 : -1;
        tab.setAttribute("aria-selected", String(i === index));
        panels[i].hidden = i !== index;
      });
      setNeighbor(previous, tabs[index - 1]);
      setNeighbor(next, tabs[index + 1]);
      // The introduction already has the visible page heading.
      resumeTitle.hidden = index === 0;
      pager.querySelector("span").textContent = `${index + 1} / ${tabs.length}`;
      document.title = index
        ? `${tabs[index].textContent} — Adam Smith`
        : title;
    }
    revealTab(links);
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  // Resolve shared links and the browser's Back and Forward buttons.
  function fromLocation() {
    const target = document.getElementById(location.hash.slice(1));
    const index = panels.findIndex((panel) => panel.contains(target));
    if (index < 0 && location.hash && active >= 0) return;
    select(Math.max(0, index));
    if (index >= 0 && target !== panels[index]) {
      const comparison = target.querySelector(".comparison-details");
      if (comparison) comparison.open = true;
      target.scrollIntoView({ behavior: "instant" });
    }
  }

  links.setAttribute("role", "tablist");
  links.setAttribute("aria-label", "Résumé sections");
  tabs.forEach((tab, i) => {
    const panel = panels[i];
    tab.id = `tab-${panel.id}`;
    tab.setAttribute("role", "tab");
    tab.setAttribute("aria-controls", panel.id);
    panel.setAttribute("role", "tabpanel");
    panel.setAttribute("aria-labelledby", tab.id);
    panel.tabIndex = 0;
  });

  document.addEventListener("click", (event) => {
    const link = event.target.closest("a[href]");
    if (
      !link ||
      event.defaultPrevented ||
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    )
      return;
    if (!links.contains(link) && !link.getAttribute("href").startsWith("#"))
      return;
    const index = tabs.findIndex((tab) => tab.hash === link.hash);
    if (index < 0) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, "", link.hash);
    select(index);
    const focus = links.contains(link) ? tabs[index] : panels[index];
    focus.focus({ preventScroll: true });
  });

  links.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const vertical = links.getAttribute("aria-orientation") === "vertical";
    let index = tabs.indexOf(event.target);
    if (event.key === "Home") index = 0;
    else if (event.key === "End") index = tabs.length - 1;
    else if (event.key === (vertical ? "ArrowDown" : "ArrowRight")) index++;
    else if (event.key === (vertical ? "ArrowUp" : "ArrowLeft")) index--;
    else if (event.key === " ") {
      event.preventDefault();
      event.target.click();
      return;
    } else return;
    event.preventDefault();
    index = (index + tabs.length) % tabs.length;
    if (!vertical) {
      history.replaceState(null, "", tabs[index].hash);
      select(index);
    }
    tabs[index].focus();
  });

  fromLocation();
  pager.hidden = false;
  window.addEventListener("hashchange", fromLocation);
  window.addEventListener("resize", () => revealTab(links));
  document.fonts.ready.then(() => revealTab(links));
}

function activityLevelThresholds(counts) {
  const activeCounts = counts
    .filter((count) => count > 0)
    .sort((first, second) => first - second);
  return [0.25, 0.5, 0.75].map(
    (quantile) =>
      activeCounts[Math.floor(quantile * (activeCounts.length - 1))] ?? 0,
  );
}

function renderActivity(container, activity) {
  const startTime = Date.parse(`${activity.start}T00:00:00Z`);
  const firstWeekday = new Date(startTime).getUTCDay();
  const weekCount = Math.ceil((firstWeekday + activity.counts.length) / 7);
  const thresholds = activityLevelThresholds(activity.counts);
  const activeDays = activity.counts.filter((count) => count > 0).length;
  const grid = container.querySelector(".activity-grid");
  const months = container.querySelector(".activity-months");
  const monthLabels = [];
  let previousMonth = null;

  activity.counts.forEach((count, index) => {
    const date = new Date(startTime + index * ACTIVITY_DAY_MILLISECONDS);
    const cell = document.createElement("span");
    cell.dataset.level = count
      ? 1 + thresholds.filter((threshold) => count > threshold).length
      : 0;
    cell.title = `${NUMBER_FORMAT.format(count)} ${count === 1 ? "contribution" : "contributions"} on ${ACTIVITY_DATE_FORMAT.format(date)}`;
    if (index === 0) cell.style.gridRowStart = firstWeekday + 1;
    grid.append(cell);

    const position = firstWeekday + index;
    if (index > 0 && position % 7 !== 0) return;

    if (date.getUTCMonth() !== previousMonth) {
      monthLabels.push({
        column: Math.floor(position / 7) + 1,
        text: ACTIVITY_MONTH_FORMAT.format(date),
      });
    }
    previousMonth = date.getUTCMonth();
  });

  // A partial first month would print its label on top of the next one.
  if (monthLabels.length > 1 && monthLabels[1].column - monthLabels[0].column < 3)
    monthLabels.shift();
  monthLabels.forEach(({ column, text }) => {
    const label = document.createElement("span");
    label.textContent = text;
    label.style.gridColumnStart = column;
    months.append(label);
  });

  grid.style.setProperty("--activity-weeks", weekCount);
  months.style.setProperty("--activity-weeks", weekCount);
  const total = NUMBER_FORMAT.format(activity.total);
  const days = NUMBER_FORMAT.format(activeDays);
  grid.setAttribute(
    "aria-label",
    `${total} contributions in the past year, on ${days} different days`,
  );
  container
    .querySelector("[data-activity-summary]")
    .replaceChildren(
      Object.assign(document.createElement("strong"), { textContent: total }),
      " contributions in the past year, on ",
      Object.assign(document.createElement("strong"), { textContent: days }),
      " different days.",
    );
  container.querySelector("[data-activity-updated]").textContent =
    `Updated ${ACTIVITY_UPDATED_FORMAT.format(new Date(activity.updated))}`;
  const scroller = container.querySelector(".activity-scroll");
  scroller.scrollLeft = scroller.scrollWidth;
}

function initActivity() {
  const container = document.querySelector("[data-activity-source]");
  if (!container) return;
  fetch(container.dataset.activitySource)
    .then((response) => {
      if (!response.ok)
        throw new Error(`Activity request failed with ${response.status}`);
      return response.json();
    })
    .then((activity) => renderActivity(container, activity))
    .catch(() => {
      container.classList.add("activity-unavailable");
      container.querySelector("[data-activity-summary]").textContent =
        "The contribution calendar didn’t load. You can still see it on GitHub.";
    });
}

function initAgentFilm() {
  const video = document.querySelector("[data-agent-film]");
  const toggle = document.querySelector("[data-agent-film-toggle]");
  if (!video || !toggle || !window.IntersectionObserver) return;
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let visible = false;
  let paused = motion.matches;
  function sync() {
    if (visible && !paused && !document.hidden) video.play().catch(() => {});
    else video.pause();
  }
  function label() {
    toggle.textContent = video.paused ? "Play animation" : "Pause animation";
  }
  toggle.addEventListener("click", () => {
    paused = !video.paused;
    sync();
  });
  video.addEventListener("play", label);
  video.addEventListener("pause", label);
  motion.addEventListener("change", () => {
    paused = motion.matches;
    sync();
  });
  document.addEventListener("visibilitychange", sync);
  new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    sync();
  }).observe(video);
  toggle.hidden = false;
  label();
}

function initPortrait() {
  const button = document.querySelector(".portrait-button");
  const caption = document.getElementById("portrait-caption");
  if (!button || !caption) return;

  function showCaption(open) {
    button.setAttribute("aria-expanded", String(open));
    caption.hidden = !open;
  }

  button.addEventListener("click", () => showCaption(caption.hidden));
  document.addEventListener("click", (event) => {
    if (!caption.hidden && !button.contains(event.target) && !caption.contains(event.target)) {
      showCaption(false);
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !caption.hidden) {
      showCaption(false);
      button.focus();
    }
  });
  button.addEventListener("blur", () => showCaption(false));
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
  toolbar.hidden = false;
  stage.querySelector(".comparison-before").hidden = false;
  showSplit(reset.value);
}

function initStories() {
  const choices = document.querySelector("#numbers .choices");
  if (!choices) return;
  const buttons = choices.querySelectorAll("button");

  function select(active) {
    for (const button of buttons) {
      const story = document.getElementById(button.getAttribute("aria-controls"));
      button.setAttribute("aria-pressed", String(button === active));
      story.hidden = button !== active;
    }
  }

  for (const button of buttons) {
    button.addEventListener("click", () => select(button));
  }
  select(buttons[0]);
  choices.hidden = false;
}

initPortrait();
initStories();
initPhotos();
initMenu();
document.querySelectorAll(".site-project").forEach(initComparison);
initSections();
initActivity();
initAgentFilm();
if (typeof initAfterglow === "function") initAfterglow();
