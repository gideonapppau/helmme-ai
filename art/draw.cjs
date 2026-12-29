// Makes the icon and the share picture in apps/site/public: node draw.cjs
const fs = require("fs"), path = require("path"), out = path.join(__dirname, "../apps/site/public");
const { chromium } = require(process.env.PLAYWRIGHT || path.join(__dirname, "../../corsa-cloud/web/node_modules/playwright"));
const f = (p, t) => `data:${t};base64,${fs.readFileSync(path.join(out, p)).toString("base64")}`, icon = fs.readFileSync(path.join(out, "icon.svg"), "utf8");
(async () => {
  const b = await chromium.launch({ channel: "chrome" }), p = await b.newPage({ viewport: { width: 180, height: 180 } });
  await p.setContent(`<style>*{margin:0}svg{display:block;width:100vw}</style>${icon.replace('rx="27"', "")}`); await p.screenshot({ path: path.join(out, "icon-180.png") });
  await p.setViewportSize({ width: 1200, height: 630 });
  await p.setContent(`<style>@font-face{font-family:H;font-weight:100 900;src:url(${f("fonts/hanken.woff2", "font/woff2")})}@font-face{font-family:O;font-weight:100 900;src:url(${f("fonts/outfit-name.woff2", "font/woff2")})}*{margin:0;box-sizing:border-box}body{position:relative;width:1200px;height:630px;overflow:hidden;background:#fff;color:#1c1917;font:600 34px/1.3 H}.l{position:absolute;left:64px;top:52px;display:flex;align-items:center;gap:18px;font:600 48px O;letter-spacing:-.03em}.l svg{width:74px}h1{position:absolute;left:60px;top:176px;font-size:112px;font-weight:800;line-height:.95;letter-spacing:-.05em}.q{position:absolute;left:62px;top:436px;width:640px;padding:28px 36px;border-radius:46px;box-shadow:0 0 0 3px #e9e2d9,0 20px 50px #3b211218}.b{position:absolute;right:46px;top:46px;width:400px;height:538px;overflow:hidden;border-radius:48px;background:#ffcdb0}.b img{position:absolute;width:480px;left:-40px;top:34px}</style><div class="l">${icon}helmme</div><h1>You saved it.<br>Now find it.</h1><div class="q">that rice recipe from when I was looking for a flat</div><div class="b"><img src="${f("3d/bowl.webp", "image/webp")}"></div>`);
  await p.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())])); await p.screenshot({ path: path.join(out, "share.png") }); process.exit();
})();
