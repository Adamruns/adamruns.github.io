const frame = document.getElementById("frame"),
  viewer = document.getElementById("viewer"),
  head = document.getElementById("header");
const letters = document.querySelectorAll("[data-id]"),
  phone = document.getElementById("phone"),
  desktop = document.getElementById("desktop");
let mobile = window.innerWidth < 720,
  design = "a",
  observer;
function resize() {
  const max = window.innerWidth,
    w = mobile ? Math.min(max, 390) : Math.max(1280, Math.min(max, 1440));
  const factor = Math.min(1, (max - (max <= 680 ? 0 : 40)) / w);
  frame.style.width = w + "px";
  frame.style.transform = "scale(" + factor + ")";
  viewer.style.width = w * factor + "px";
  const hero = frame.contentDocument?.getElementById("about");
  const height = hero ? Math.ceil(hero.getBoundingClientRect().bottom) : 760;
  frame.style.height = height + "px";
  viewer.style.height = Math.ceil(height * factor) + "px";
  phone.setAttribute("aria-pressed", String(mobile));
  desktop.setAttribute("aria-pressed", String(!mobile));
}
// Only use the four local pages. Parse in a template so hidden content never loads.
const pages = new Map();
async function loadPage(id) {
  if (!pages.has(id)) {
    pages.set(
      id,
      fetch("../" + id + "/")
        .then(async (response) => {
          if (!response.ok) throw new Error(response.status);
          const template = document.createElement("template");
          template.innerHTML = await response.text();
          const header = template.content.querySelector(".site-header");
          const hero = template.content.querySelector(".hero");
          return { header: header.outerHTML, hero: hero.outerHTML };
        })
        .catch((error) => {
          pages.delete(id);
          throw error;
        }),
    );
  }
  return pages.get(id);
}
let request = 0;
async function show() {
  const h = head.value;
  for (const btn of letters) btn.setAttribute("aria-pressed", String(btn.dataset.id === design));
  const latest = ++request;
  history.replaceState(null, "", "#" + design + h);
  const full = document.getElementById("full");
  full.href = "../" + design + "/";
  full.textContent = "Open design " + design.toUpperCase() + " ↗";
  const error = document.getElementById("error");
  error.hidden = true;
  let header, body;
  try {
    const [page, brand] = await Promise.all([loadPage(design), loadPage(h)]);
    if (latest !== request) return;
    header = brand.header.replaceAll("/options/" + h + "/", "/options/" + design + "/");
    body = page.hero;
  } catch (e) {
    if (latest === request) {
      error.hidden = false;
      viewer.hidden = true;
    }
    return;
  }
  viewer.hidden = false;
  let rules = "main{padding-bottom:0}body{overflow:hidden}";
  if (design !== h) {
    rules +=
      "header.site-header{background:" +
      { a: "#fafaf8", b: "#f2f5fb", c: "#fcfbf7", d: "#f6f9ff" }[design] +
      "}";
    if (h === "d") {
      rules += ".profile-name p,.byline .location{display:none}";
    }
    if (design === "b") {
      const meta = h === "d" ? "MedShift" : 'MedShift<span aria-hidden="true"></span>Charlotte, NC';
      body = body.replace(
        /<p class="wave-meta">.*?<\/p>/,
        '<p class="wave-meta"><strong>Adam Smith</strong><span aria-hidden="true"></span>' + meta + "</p>",
      );
      rules += "@media(max-width:420px){.wave-hero .wave-meta{font-size:clamp(13px,3.75vw,15px);gap:.54em}}";
    }
    if (design === "d")
      body = body.replace(
        '<p class="intro">',
        '<p style="margin-top:.55em;color:#405878">Charlotte, NC</p><p class="intro">',
      );
  }
  observer?.disconnect();
  frame.onload = () => {
    const doc = frame.contentDocument;
    // The CDN can replace mail links before the preview is extracted.
    const email = doc.querySelector('.actions a[href*="/cdn-cgi/"]');
    if (email) email.href = "mailto:adamruns27@gmail.com";
    observer = new ResizeObserver(resize);
    observer.observe(doc.body);
    doc.fonts.ready.then(resize);
    resize();
  };
  const wave = design === "b" ? '<script src="/options/wave.js?v=1" defer></script>' : "";
  frame.srcdoc = `<!doctype html><html lang="en"><head>
   <meta charset="utf-8"><title>Adam Smith</title>
   <base href="/" target="_top">
   <link rel="stylesheet" href="/assets/css/style.css?v=26">
   <link rel="stylesheet" href="/assets/css/dots.css?v=26">
   <link rel="stylesheet" href="/options/designs.css?v=1">
   <style>${rules}</style>${wave}</head>
   <body>${header}<main>${body}</main></body></html>`;
}
for (const btn of letters)
  btn.onclick = () => {
    head.value = design = btn.dataset.id;
    show();
  };
head.onchange = show;
phone.onclick = () => {
  mobile = true;
  resize();
};
desktop.onclick = () => {
  mobile = false;
  resize();
};
window.addEventListener("resize", resize);
function restore() {
  const fragment = location.hash.slice(1);
  const choice = /^[a-d]{2}$/.test(fragment) ? fragment : "aa";
  design = choice[0];
  head.value = choice[1];
  show();
}
window.addEventListener("hashchange", restore);
resize();
restore();
