# DMC frontend

The app uses Vite for development/production builds and Vitest for the existing React Testing Library cases. Node 24.x is used locally and on Vercel.

- `npm ci`: install the pinned dependency tree.
- `npm start`: development server on localhost:3000; `npm run dev` uses Vite's default port.
- `npm test`: run all existing UI cases once; `npm run test:watch` watches changes.
- `npm run build`: create the production `build/` directory.
- `npm run preview`: serve that production build locally.
- `npm audit`: check the full installed tree, including development/test tools.

The existing public environment variables remain `REACT_APP_API_BASE`, `REACT_APP_API_URL`, and `REACT_APP_ENABLE_LIVE_CHECKOUT`. Only those three are defined in the client build; server credentials must never be added. Checkout stays disabled unless separately authorized on both client and server. This maintenance change does not enable it.

`tools/dev-proxy.cjs` retains the local `/api` route allowlist and fixed Render destination. It runs only in the development server. Production still calls the configured API directly. The public SPA routes in `vercel.json` and output directory remain compatible with existing card and return links.

Toolchain migration (2026-12-10): removed react-scripts and its legacy webpack/Jest dependency tree. Component/test extensions changed from .js to .jsx without changing their content. CSS, fonts, images, video assets, React versions and app behavior were retained. Existing Jest-style mocks use Vitest's equivalent API in setupTests.
