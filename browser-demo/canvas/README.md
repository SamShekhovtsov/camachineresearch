# CA Machines Browser MVP

The demo runs entirely in the browser. Render compiles `src/app.ts` on each deployment.

The implementation keeps simulation and drawing fused in the hot path:

1. state buffers are contiguous typed arrays,
2. each model updates its next-state buffer,
3. the same inner loop writes RGBA pixels into one `ImageData` buffer,
4. Canvas presents that buffer without per-cell DOM work.

## Run

With Node.js and npm installed, build the same files that Render publishes.

```powershell
cd browser-demo\canvas
npm ci --include=dev
npm run build
```

Open `dist/index.html` in a browser. Run `npm run build` again after editing the source.

The original `index.html` and Dockerfile still use the checked-in `app.js` snapshot.
Render ignores that snapshot. You can deploy changes without updating it.

## Public documents

Place approved PDFs in `public/docs/` and commit them. The build copies the contents
of `public/` to the site root, so `public/docs/example.pdf` is served at `/docs/example.pdf`.

## Deploy on Render

Push the project files, including `package-lock.json` and the repository's
`render.yaml`, to `browserMVP1`. Keep `dist` and `node_modules` out of Git.

For a new site, choose **New → Blueprint** in Render, connect the GitHub
repository, select `browserMVP1`, and apply the root-level `render.yaml`.

For an existing static site, update its settings instead of creating a second site.

| Setting | Value |
| --- | --- |
| Branch | `browserMVP1` |
| Root Directory | `browser-demo/canvas` |
| Build Command | `npm ci --include=dev && npm run build` |
| Publish Directory | `dist` |
| Environment variable | `SKIP_INSTALL_DEPS=true` |
| Auto-Deploy | On Commit |

Changes under `browser-demo/canvas` on the linked branch trigger a deploy.
TypeScript errors stop the build before publishing.
