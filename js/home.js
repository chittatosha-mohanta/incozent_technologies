/**
 * Homepage dynamic sections: workflow strip, capability cards, featured
 * solutions, facial category grid, industries grid, and how-it-works mini steps.
 * Built from content/solutions-data.js so the homepage stays in sync with
 * the solution pages without duplicating content.
 */
function typeHeroTitle() {
  const heading = document.querySelector(".hero-title");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  if (!heading || motion.matches) return;

  const title = heading.textContent;
  const typed = document.createElement("span");
  typed.className = "hero-typed";
  typed.setAttribute("aria-hidden", "true");
  heading.append(typed);
  heading.classList.add("is-typing");

  let length = 0;
  function advance() {
    if (motion.matches || length === title.length) {
      heading.classList.remove("is-typing");
      typed.remove();
      return;
    }
    typed.textContent = title.slice(0, ++length);
    const delay = title[length - 1] === " " ? 95 : 48;
    setTimeout(advance, length === title.length ? 480 : delay);
  }
  advance();
}

typeHeroTitle();

document.addEventListener("DOMContentLoaded", function () {
  const solutions = window.solutionsData || [];
  const industries = window.industriesData || [];

  // ---- Workflow strip ----
  const workflowSteps = ["Requirement", "Collection Design", "Recruitment", "Collection", "Curation", "Annotation", "Quality Control", "Privacy Review", "Delivery"];
  const workflowEl = document.getElementById("home-workflow");
  if (workflowEl) {
    workflowEl.innerHTML = workflowSteps.map((s, i) =>
      `<span class="workflow-step">${s}</span>` + (i < workflowSteps.length - 1 ? `<i class="fa-solid fa-arrow-right workflow-arrow"></i>` : "")
    ).join("");
  }

  // ---- Capability cards (all 9 solutions) ----
  const capEl = document.getElementById("capabilities-grid");
  if (capEl) {
    capEl.innerHTML = solutions.map(s => `
      <a href="solutions/${s.slug}.html" class="card solution-card">
        <div class="icon-badge"><i class="${s.icon}"></i></div>
        <h3>${s.title}</h3>
        <p>${s.shortDesc}</p>
        <p class="applications"><b>Applications:</b> ${s.applications}</p>
        <span class="card-link">Learn more <i class="fa-solid fa-arrow-right"></i></span>
      </a>
    `).join("");
  }

  // ---- Industries grid ----
  const indEl = document.getElementById("industries-grid");
  if (indEl) {
    indEl.innerHTML = industries.map((industry, index) => `
      <a href="industries.html#industry-${index + 1}">
        <i aria-hidden="true" class="${index === 1 ? 'fa-solid fa-eye' : industry.icon}"></i>
        <h3>${industry.name}</h3>
        <p>${industry.desc}</p>
      </a>
    `).join("");
  }


});
