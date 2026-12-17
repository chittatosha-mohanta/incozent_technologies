/**
 * Renders the shared header (nav) and footer into #site-header / #site-footer
 * placeholders. Keeps navigation/footer markup consistent across every page
 * without duplicating it in each HTML file.
 */
(function () {
  const cfg = window.companyConfig || {};
  const solutions = window.solutionsData || [];
  const industries = window.industriesData || [];

  function currentPath() {
    let p = window.location.pathname.split("/").pop();
    if (!p) p = "index.html";
    return p;
  }

  function getPrefix() {
    return window.location.pathname.includes("/solutions/") ? "../" : "";
  }

  function headerHTML() {
    const pfx = getPrefix();
    const groups = [
      ["Solutions", [["Data Catalog", "data-catalog.html"], ...solutions.map(s => [s.title, "solutions/" + s.slug + ".html"]), ["All Solutions", "solutions.html"]]],
      ["Industries", industries.map((industry, index) => [industry.name, "industries.html#industry-" + (index + 1)])],
      ["How It Works", [["Collection Workflow", "how-it-works.html"], ["Pilot Program", "pilot-program.html"], ["Data Quality", "data-quality.html"], ["Privacy &amp; Consent", "privacy-consent.html"]]],
      ["Resources", [["Guides", "resources.html"], ["FAQ", "faq.html"], ["Sample Deliverables", "sample-deliverables.html"]]],
      ["Company", [["About Incozent", "about.html"], ["Careers", "careers.html"], ["Join the Participant Network", "join-participant-network.html"], ["Contact", "contact.html"]]]
    ];
    return `
    <div class="nav-bar">
      <a href="${pfx}index.html" class="brand" aria-label="${cfg.fullName}">
        <span class="brand-mark"><img src="${pfx}assets/logo_mark_white.png" alt="" class="brand-mark-img"></span>
        <span class="brand-name">${cfg.name}</span>
      </a>
      <button class="menu-switch" aria-label="Navigation menu" aria-expanded="false" aria-controls="primary-nav"><span></span></button>
      <nav id="primary-nav" class="main-nav" aria-label="Main navigation">
        ${groups.map(([label, links]) => `
          <details class="nav-item">
            <summary class="nav-link">${label}</summary>
            <div class="dropdown">${links.map(([title, path]) => `<a href="${pfx}${path}">${title}</a>`).join("")}</div>
          </details>`).join("")}
      </nav>
      <a class="btn btn-primary nav-cta" href="${pfx}request-dataset.html">Request a Dataset</a>
    </div>`;
  }

  function bindNavigation(header) {
    const nav = header.querySelector(".main-nav");
    const groups = [...nav.querySelectorAll("details")];
    const toggle = header.querySelector(".menu-switch");
    const mobile = matchMedia("(max-width: 899px)");
    function updateHeader() {
      header.classList.toggle("floating", window.scrollY > 10);
    }
    updateHeader();
    window.addEventListener("scroll", updateHeader, {passive:true});
    toggle.onclick = () => {
      const open = header.classList.toggle("expanded");
      toggle.setAttribute("aria-expanded", String(open));
      if (!open) close();
    };
    mobile.addEventListener("change", close);
    function close() {
      header.classList.remove("expanded");
      toggle.setAttribute("aria-expanded", "false");
      groups.forEach(group => { group.open = false; });
    }
    groups.forEach(group => {
      let leaveTimer;
      function closeOthers() {
        groups.forEach(other => { if (other !== group) other.open = false; });
      }
      group.addEventListener("pointerenter", event => {
        if (mobile.matches || event.pointerType !== "mouse") return;
        clearTimeout(leaveTimer);
        closeOthers();
        group.open = true;
      });
      group.addEventListener("pointerleave", event => {
        if (mobile.matches || event.pointerType !== "mouse") return;
        leaveTimer = setTimeout(() => { group.open = false; }, 200);
      });
      group.querySelector("summary").addEventListener("click", closeOthers);
    });
    document.addEventListener("click", event => {
      if (!header.contains(event.target) || event.target.closest(".dropdown a")) close();
    });
    header.addEventListener("focusout", event => {
      if (event.relatedTarget && !header.contains(event.relatedTarget)) close();
    });
    header.addEventListener("keydown", event => {
      if (event.key !== "Escape") return;
      const group = groups.find(item => item.open);
      close();
      if (mobile.matches) toggle.focus();
      else if (group) group.querySelector("summary").focus();
    });
  }

  function footerHTML() {
    const pfx = getPrefix();
    const solutionLinks = solutions.slice(0, 6).map(s =>
      `<li><a href="${pfx}solutions/${s.slug}.html">${s.title}</a></li>`
    ).join("");

    return `
    <div class="container">
      <div class="footer-grid">
        <div>
          <div class="footer-brand">
            <a href="${pfx}index.html" class="brand footer-brand-link" aria-label="${cfg.fullName || cfg.name}">
              <span class="brand-mark">
                <img src="${pfx}assets/logo_mark_white.png" alt="" class="brand-mark-img" width="22" height="13">
              </span>
              <span class="brand-name">${cfg.name}</span>
            </a>
          </div>
          <p class="footer-desc">${cfg.tagline}. ${cfg.geography}.</p>
          <div class="footer-contact-info" style="margin-top:14px; font-size:14px; display:flex; flex-direction:column; gap:6px;">
            <a href="mailto:${cfg.email}" style="color:var(--color-ink-soft); display:inline-flex; align-items:center; gap:8px; text-decoration:none; transition:color 0.2s;" onmouseover="this.style.color='#fff'" onmouseout="this.style.color='var(--color-ink-soft)'">
              <i class="fa-regular fa-envelope" style="color:var(--color-primary-light,#38bdf8);"></i> ${cfg.email}
            </a>
            <span style="color:var(--color-ink-soft); font-size:13px; display:inline-flex; align-items:center; gap:8px;">
              <i class="fa-solid fa-location-dot" style="color:var(--color-primary-light,#38bdf8);"></i> ${cfg.location}
            </span>
          </div>
        </div>
        <div class="footer-col">
          <h4>Solutions</h4>
          <ul>${solutionLinks}<li><a href="${pfx}solutions.html">View All</a></li></ul>
        </div>
        <div class="footer-col">
          <h4>Company</h4>
          <ul>
            <li><a href="${pfx}how-it-works.html">How It Works</a></li>
            <li><a href="${pfx}data-quality.html">Data Quality</a></li>
            <li><a href="${pfx}privacy-consent.html">Privacy &amp; Consent</a></li>
            <li><a href="${pfx}pilot-program.html">Pilot Program</a></li>
            <li><a href="${pfx}about.html">About</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>Resources</h4>
          <ul>
            <li><a href="${pfx}resources.html">Resources</a></li>
            <li><a href="${pfx}data-catalog.html">Data Catalog</a></li>
            <li><a href="${pfx}industries.html">Industries</a></li>
            <li><a href="${pfx}faq.html">FAQ</a></li>
          </ul>
        </div>
        <div class="footer-col">
          <h4>Legal &amp; Privacy</h4>
          <ul>
            <li><a href="${pfx}privacy-policy.html">Privacy Notice (DPDP)</a></li>
            <li><a href="${pfx}terms.html">Terms of Use</a></li>
            <li><a href="${pfx}data-rights.html">Data Rights Portal</a></li>
            <li><a href="${pfx}cookie-policy.html">Cookie Policy</a></li>
            <li><button type="button" id="cookie-preferences">Cookie preferences</button></li>
            <li><a href="mailto:${cfg.email}">Grievance Redressal</a></li>
          </ul>
        </div>
      </div>
      <div class="footer-bottom">
        <div>
          <span>&copy; ${cfg.year} ${cfg.fullName || cfg.name}. All rights reserved.</span>
          <span style="display:block; font-size:12px; color:var(--color-ink-faint); margin-top:4px;">
            Grievance Officer: Chittatosha Mohanta | <a href="mailto:${cfg.email}" style="color:inherit; text-decoration:underline;">${cfg.email}</a> | DPDP Act (India) Compliant
          </span>
        </div>
        <div class="footer-legal-links">
          <a href="${pfx}privacy-policy.html">Privacy Notice</a>
          <a href="${pfx}terms.html">Terms</a>
          <a href="${pfx}data-rights.html">Exercise Data Rights</a>
          <a href="${pfx}cookie-policy.html">Cookies</a>
        </div>
      </div>
    </div>`;
  }

  function setupBeam(footer) {
    const word = document.createElement("div");
    word.className = "beam-word";
    word.setAttribute("aria-hidden", "true");
    for (const letter of cfg.name) {
      const glyph = document.createElement("span");
      glyph.textContent = letter;
      word.append(glyph);
    }
    footer.append(word);
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let pointer = null;
    let position = 58;
    let frame;
    let visible = false;
    function fit() {
      word.style.fontSize = "100px";
      const width = Array.from(word.children).reduce((sum, glyph) => sum + glyph.offsetWidth, 0);
      if (width) word.style.fontSize = (footer.clientWidth * 94 / width) + "px";
    }
    new ResizeObserver(fit).observe(footer.querySelector(".container"));
    document.fonts.ready.then(fit);
    function drift(time) {
      const target = pointer === null ? 58 + 11 * Math.sin(time * .00035) : 30 + 52 * pointer;
      position += (target - position) * .055;
      footer.style.setProperty("--beam", position + "%");
      frame = requestAnimationFrame(drift);
    }
    function updateMotion() {
      cancelAnimationFrame(frame);
      if (visible && !motion.matches) frame = requestAnimationFrame(drift);
    }
    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) footer.classList.add("beam-ready");
      updateMotion();
    }).observe(footer);
    motion.addEventListener("change", updateMotion);
    footer.addEventListener("pointermove", event => {
      const rect = footer.getBoundingClientRect();
      pointer = (event.clientX - rect.left) / rect.width;
      footer.style.setProperty("--glow-x", pointer * 100 + "%");
      footer.style.setProperty("--glow-y", (event.clientY - rect.top) + "px");
    });
    footer.addEventListener("pointerleave", () => {
      pointer = null;
      footer.style.removeProperty("--glow-x");
    });
    word.addEventListener("click", event => {
      if (motion.matches || event.target === word) return;
      event.target.animate([{transform:"translateY(-.04em)"},{transform:"translateY(-.13em)"},{transform:"translateY(-.04em)"}], {duration:390,easing:"ease-out"});
    });
  }

  function init() {
    // Inject brand favicon if not already present
    if (!document.querySelector("link[rel*='icon']")) {
      const fav = document.createElement("link");
      fav.rel = "icon";
      fav.type = "image/png";
      fav.href = window.location.pathname.includes("/solutions/") ? "../assets/favicon.png" : "assets/favicon.png";
      document.head.appendChild(fav);
    }

    // Inject DPDP CSS if not present
    if (!document.querySelector("link[href*='dpdp.css']")) {
      const dpdpCss = document.createElement("link");
      dpdpCss.rel = "stylesheet";
      dpdpCss.href = window.location.pathname.includes("/solutions/") ? "../css/dpdp.css" : "css/dpdp.css";
      document.head.appendChild(dpdpCss);
    }

    // Inject DPDP Consent Banner script if not present
    if (!document.querySelector("script[src*='consent-banner.js']")) {
      const dpdpScript = document.createElement("script");
      dpdpScript.src = window.location.pathname.includes("/solutions/") ? "../js/consent-banner.js" : "js/consent-banner.js";
      document.body.appendChild(dpdpScript);
    }

    const headerEl = document.getElementById("site-header");
    const footerEl = document.getElementById("site-footer");
    if (headerEl) {
      headerEl.innerHTML = headerHTML();
      bindNavigation(headerEl);
    }
    if (footerEl) {
      footerEl.innerHTML = footerHTML();
      setupBeam(footerEl);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();
