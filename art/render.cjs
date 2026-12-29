// Draws the 3D pictures for the website into apps/site/public/3d. First: npm install.
//   node render.cjs            all of them
//   node render.cjs hug,bowl   only these
// "_clean" leaves out the shadow on the floor.
const fs = require("fs"), http = require("http"), path = require("path"), root = path.join(__dirname, "../..");
const { chromium } = require(process.env.PLAYWRIGHT || root + "/corsa-cloud/web/node_modules/playwright"), sharp = require(process.env.SHARP || root + "/rookery-africa/node_modules/sharp");
const SETS = { "squirrel.js": { hug: 1100, peek: 1100, paws: 1100, hole: 3000, acorn: 260 }, "things.js": { bowl: 640, flat: 640, passport: 640, chair: 760, bowl_clean: 640, flat_clean: 640, passport_clean: 640, chair_clean: 640 } };
const page = (js) => `<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/node_modules/three/build/three.module.js","three/addons/":"/node_modules/three/examples/jsm/"}}</script><script type="module" src="/${js}"></script>`;
const server = http.createServer((q, a) => { const f = path.join(__dirname, path.normalize(q.url)); if (q.url.startsWith("/page/")) return a.writeHead(200, { "content-type": "text/html" }).end(page(q.url.slice(6))); if (!f.startsWith(__dirname) || !fs.existsSync(f)) return a.writeHead(404).end(); a.writeHead(200, { "content-type": "text/javascript" }).end(fs.readFileSync(f)); }).listen(4632, "127.0.0.1");
(async () => {
  const only = process.argv[2]?.split(","), b = await chromium.launch({ channel: "chrome", args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), p = await b.newPage();
  p.on("pageerror", (e) => console.log("ERR", e.message));
  for (const [js, set] of Object.entries(SETS)) {
    await p.goto(`http://127.0.0.1:4632/page/${js}`); await p.waitForFunction("window.ready", { timeout: 20000 });
    for (const [n, w] of Object.entries(set)) if (!only || only.includes(n)) await sharp(Buffer.from((await p.evaluate((x) => window.draw(x), n)).split(",")[1], "base64")).resize({ width: w }).webp({ quality: 86 }).toFile(path.join(__dirname, "../apps/site/public/3d", `${n}.webp`));
  }
  server.close(); process.exit();
})().catch((e) => { console.log(e.message); process.exit(1); });
