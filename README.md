# logrthm.ai

The studio site for logrthm.ai. React Router 8 (framework mode, static prerender), React 19, Vite 8, Tailwind 4, TypeScript. Deployed by Netlify from `main`.

```bash
npm install
npm run dev        # http://localhost:5173
npm run check      # typecheck + lint + build
npm run preview    # serve build/client on :4173
npm run test:e2e   # Playwright screenshots at 390 / 768 / 1440 / 1920 (uses installed Edge)

# behaviour checks screenshots can't show (focus, scroll, form, redirects, loader):
node scripts/serve-static.mjs 4174 &   # after npm run build
node scripts/dev/behaviour-checks.mjs http://localhost:4174
```

The Ask form posts to Netlify Forms (form `ask`). `netlify/functions/submission-created.mjs` emails each verified request to info@logrthm.ai through [Resend](https://resend.com); it needs `RESEND_API_KEY` in Netlify's environment variables and logrthm.ai verified in Resend. Every request also stays in Netlify → Forms.

Docs: [DESIGN.md](DESIGN.md) (the design system: tokens, type, spacing, motion, the component kit) and [brand/README.md](brand/README.md) (logo files and sampled colors).
