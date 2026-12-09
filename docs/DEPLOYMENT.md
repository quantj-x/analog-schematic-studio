# Public Web Deployment Guide

**Analog Schematic Studio** compiles to a pure static Single-Page Application (`dist/`) with zero backend database or server-side runtime dependencies. All schematic editing, connectivity analysis, auto-save (`localStorage`), and SVG/PNG/PDF exports run 100% client-side in the user's browser.

---

## 1. Build Production Bundle

```bash
cd analog-schematic-studio
npm ci
npm run build
```

This runs strict TypeScript verification (`tsc --noEmit`) and outputs optimized static assets into `dist/`:
- `dist/index.html`
- `dist/assets/*.js` (with `jspdf` and `svg2pdf.js` lazy-loaded on demand during PDF export)
- `dist/assets/*.css`

Verify locally before deploying:

```bash
npm run preview
```

---

## 2. Deploy to Cloudflare Pages (Recommended)

### Option A: Git Integration
1. Push the `analog-schematic-studio` repository to GitHub / GitLab.
2. In the Cloudflare Dashboard → **Workers & Pages** → **Create** → **Pages** → **Connect to Git**.
3. Configure build settings:
   - **Root directory**: `analog-schematic-studio` (or `/` if repo root)
   - **Build command**: `npm run build`
   - **Build output directory**: `dist`
   - **Node version**: `20` or newer (`NODE_VERSION=22`)
4. Click **Save and Deploy**.

### Option B: Direct CLI Deploy
```bash
npm run build
npx wrangler pages deploy dist --project-name analog-schematic-studio
```

---

## 3. Deploy to Vercel

1. Push repository to GitHub/GitLab/Bitbucket.
2. Import the project at [vercel.com/new](https://vercel.com/new).
3. Framework preset: **Vite** (`Build Command: npm run build`, `Output Directory: dist`).
4. Click **Deploy** (or run `npx vercel --prod` from `analog-schematic-studio`).

---

## 4. Deploy to Netlify

1. Connect the repository at [app.netlify.com](https://app.netlify.com).
2. Set:
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
3. Deploy (or run `npx netlify deploy --prod --dir=dist`).

---

## 5. Self-Hosted Nginx / Static Server

Serve `dist/` from any static HTTP server (Nginx, Caddy, Apache, S3 + CloudFront). Example Nginx site block:

```nginx
server {
    listen 80;
    server_name schematics.example.com;
    root /var/www/analog-schematic-studio/dist;
    index index.html;

    location /assets/ {
        expires 1y;
        add_header Cache-Control "public, immutable";
    }

    location / {
        try_files $uri $uri/ /index.html;
    }
}
```
