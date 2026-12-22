import { SITE, workUrl, works } from "./museum/works.ts";

// The museum in words, for whoever can't see it: search engines, browsers without
// JavaScript (index.html, filled in by vite.config.ts), and devices without 3D (main.tsx).
// One text for all three, from the same list as the paintings.

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export const plain = `<main class="plain">
  <h1>Tony Kang: a 3D museum of software projects</h1>
  <p>A museum in the browser, built with Three.js, where each painting stands for a project. It needs JavaScript and a device that can draw 3D. These are the works on show:</p>
  <ul>
${works
  .map((w) => `    <li><h2><a href="${workUrl(w)}">${esc(w.title)}</a></h2><p>${esc(w.line)}</p><p>${esc(w.role)} · ${esc(w.period)}</p></li>`)
  .join("\n")}
  </ul>
  <p><a href="${SITE}">Tony Kang's portfolio</a></p>
</main>`;
