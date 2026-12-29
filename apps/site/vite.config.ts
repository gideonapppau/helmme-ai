import { readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";

const PAGES = ["index", "how", "privacy", "404"];
const SITE = "https://helmme.corsacloud.com";
const TELL = "mailto:support@corsacloud.com?subject=Tell%20me%20when%20helmme%20opens";
const mark = readFileSync(new URL("./public/icon.svg", import.meta.url), "utf8").trim().replace("<svg ", '<svg aria-hidden="true" ');
const logo = `<a class="logo" href="/" aria-label="helmme, home">${mark}<span aria-hidden="true">helmme</span></a>`;

/** The same head, header and footer on every page. */
const HEAD = `<meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="theme-color" content="#ffffff" />
    <link rel="icon" href="/icon.svg" type="image/svg+xml" />
    <link rel="apple-touch-icon" href="/icon-180.png" />
    <link rel="preload" href="/fonts/hanken.woff2" as="font" type="font/woff2" crossorigin />
    <link rel="stylesheet" href="/src/style.css" />
    <meta property="og:type" content="website" />
    <meta property="og:image" content="${SITE}/share.png" />
    <meta name="twitter:card" content="summary_large_image" />`;
const here = (page: string, name: string) => (page === name ? ' aria-current="page"' : "");
const parts: Plugin = {
  name: "helmme-parts",
  transformIndexHtml: { order: "pre", handler: (html, { path }) => {
    const page = path.replace(/^\/|\.html$/g, "") || "index";
    const top = `<a class="skip" href="#main">Skip to the page</a>
    <header class="top">${logo}<nav aria-label="Main"><a class="link" href="/how"${here(page, "how")}>How it works</a><a class="btn" href="${TELL}">Tell me when it opens</a></nav></header>`;
    const foot = `<footer>${logo}<nav aria-label="Footer"><a href="/how"${here(page, "how")}>How it works</a><a href="/privacy"${here(page, "privacy")}>Privacy</a><a href="mailto:support@corsacloud.com">Ask us</a></nav><p>© 2026 helmme</p></footer>`;
    return html.replace("<!--head-->", HEAD).replace("<!--top-->", top).replace("<!--foot-->", foot).replaceAll("TELL", TELL);
  } },
};

export default defineConfig({ appType: "mpa", plugins: [parts], build: { target: "es2022", rollupOptions: { input: PAGES.map((p) => `${p}.html`) } } });
