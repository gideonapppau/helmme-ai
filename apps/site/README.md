# The helmme website

Home, How it works, Privacy and a "not found" page. The search on it is real: `src/around.ts` has the same rules as the server (`services/api/around`), and both pass the same test cases. It runs on 14 example saves in `src/saves.ts`, and nothing typed there leaves the browser.

```
npm install
npm run dev
npm test
npm run build    # makes dist/
```

The head, header and footer are in `vite.config.ts`. Pages use short addresses such as `/how`, so the server must look for `how.html` (see `deploy/Caddyfile`).

The 3D pictures are our own. `art/render.cjs` draws them, and `art/draw.cjs` makes the icons and share picture. The font is Hanken Grotesk, and the name in the logo is Outfit, both under the SIL Open Font Licence.
