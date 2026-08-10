import type { EngineeringEntry } from '../api/types';

/**
 * Engineering journal — seed data.
 *
 * Every entry below is a real problem from THIS repository, recorded when it
 * was fixed. Nothing here is reconstructed, embellished, or invented for
 * narrative effect. If an entry cannot be traced to an actual commit or an
 * actual measurement, it does not belong in this file.
 *
 * `summary` is a one-line distillation of the fields beneath it, added when
 * the Engineering Log UI was built. It restates; it never adds a claim.
 */
export const engineeringEntries: EngineeringEntry[] = [
  {
    id: 'r3f-inline-style-override',
    title: 'The 3D scene rendered nothing, and the CSS was correct',
    category: 'Frontend',
    date: '2026-08-09',
    summary:
      'A library\'s inline styles silently outrank the stylesheet, collapsing the canvas to zero height.',
    problem:
      'The particle field — the centrepiece of the site — never appeared. No console error, no failed request, no WebGL warning. The canvas element existed in the DOM with the right id, and the stylesheet rule targeting it was valid.',
    context:
      'global.css styled the canvas with `#scene-canvas { position: fixed; inset: 0 }` so it would sit behind all content. React Three Fiber renders its own wrapper element around the canvas rather than exposing it directly.',
    investigation:
      'Inspecting the built element showed the rule was being applied but losing. Reading R3F 8.17\'s source (`react-three-fiber.esm.js`, the CanvasImpl return) showed it renders `<div style={{ position: "relative", width: "100%", height: "100%", ...style }} {...props}>`. The `id` prop lands on that div — and so does an INLINE style, which beats any stylesheet selector without `!important`. The element was therefore `position: relative` at `height: 100%` of an auto-height body, which resolves to zero.',
    decision:
      'Pass the layout through the Canvas `style` prop, which R3F spreads AFTER its own defaults, so it wins legitimately. Keep an `!important` rule in CSS as a defensive fallback, with a comment explaining why it is there.',
    tradeoffs:
      'Splitting styling between a CSS file and a style prop is inconsistent with the rest of the codebase, which keeps CSS in CSS. Accepted, because the alternative is an `!important` arms race against a third-party library. The comment is what makes it maintainable.',
    result:
      'The scene renders. The deeper lesson is that a third-party component\'s inline styles are part of its API surface, and specificity debugging should start by reading what the library actually emits.',
  },
  {
    id: 'stacking-context-trapped-modal',
    title: 'A z-index of 60 losing to a z-index of 40',
    category: 'Frontend',
    date: '2026-08-09',
    summary:
      'A parent\'s z-index created a stacking context that capped every z-index inside it.',
    problem:
      'The project case-study modal rendered at `z-index: 60` and the scroll progress rail at `z-index: 40`, yet the rail drew on top of the modal overlay.',
    context:
      '`#content` carries `position: relative; z-index: 2` so page content layers above the fixed 3D canvas. The modal was rendered inside a chapter, therefore inside `#content`. The rail is a sibling of `#content` at the document root.',
    investigation:
      'z-index only orders siblings within the same stacking context. `#content` having a z-index creates one, so the modal\'s 60 was competing inside that context — the whole of `#content` sits at 2 relative to the rail\'s 40. The modal could have used `z-index: 9999` and still lost.',
    decision:
      'Render the overlay through `createPortal` into `document.body`, escaping `#content` entirely, and raise it to 120. Added a test asserting the dialog is a descendant of `body` and NOT of the section, so a future refactor cannot quietly re-nest it.',
    tradeoffs:
      'Portals make the React tree and the DOM tree diverge, which can surprise people reading the component. Mitigated with a comment at the portal site and an explicit regression test.',
    result:
      'The overlay layers correctly. This became the template for every future overlay in the app, documented in the architecture notes as a protected pattern.',
  },
  {
    id: 'modulo-zero-nan-particles',
    title: 'One division by zero silently voided 6,500 particles',
    category: 'Frontend',
    date: '2026-08-09',
    summary:
      '`i % 0` is NaN rather than an error, and GPUs discard NaN geometry without a word.',
    problem:
      'A latent failure mode in the text-sampling code: if the glyph sampler found no opaque pixels, every particle position became NaN and the entire field vanished, with no error.',
    context:
      '`sampleText()` renders "ARSH RAJ" to an offscreen 2D canvas, reads the pixels, collects the opaque ones as 3D targets, then resamples that list to exactly N points using `pts[(i % total) * 3]`.',
    investigation:
      'When `total` is 0, `i % 0` is NaN in JavaScript rather than an error. NaN indices produce `undefined`, which becomes NaN in the Float32Array, which propagates through the vertex shader to every gl_Position. GPUs discard NaN geometry silently, so the symptom is an empty screen with a clean console. Reachable whenever canvas readback is blocked or a font renders zero-width glyphs.',
    decision:
      'Guard the zero case explicitly and fall back to a generated ring of points, so the scene degrades to something visible rather than nothing.',
    tradeoffs:
      'The fallback shows a shape that is not the name. Judged clearly better than a blank hero section, and it makes the failure visible during development instead of silent.',
    result:
      'Verified with a jsdom harness that stubs the canvas to return an empty buffer: zero non-finite values in the output. The general lesson is that NaN propagation through a GPU pipeline produces no diagnostics at all, so the guard has to be on the CPU side.',
  },
  {
    id: 'buffergeometry-vram-leak',
    title: 'Every resize across the mobile breakpoint leaked GPU memory',
    category: 'Performance',
    date: '2026-08-09',
    summary:
      'GPU buffers live outside the JavaScript heap, so garbage collection never freed them.',
    problem:
      'The particle BufferGeometry was rebuilt whenever the viewport crossed 720px, but the previous geometry was never disposed, leaking its GPU buffers each time.',
    context:
      'Particle count halves on narrow viewports, so `mobile` is derived from the R3F viewport size and feeds a `useMemo` that constructs the geometry and its four attribute buffers.',
    investigation:
      'three.js allocates WebGL buffers outside the JavaScript heap. Garbage collecting the JS object does not release them — `.dispose()` must be called explicitly. Dragging a desktop window across the breakpoint repeatedly, or rotating a tablet, allocates a fresh set every time.',
    decision:
      'Add `useEffect(() => () => geometry.dispose(), [geometry])`, which disposes both on rebuild and on unmount, keyed to the geometry identity itself rather than to the inputs that produced it.',
    tradeoffs:
      'None of consequence. Keying the effect on `geometry` rather than on `[N, mobile]` means the cleanup cannot drift out of sync with what actually got created.',
    result:
      'Geometry rebuilds no longer accumulate GPU memory. Resource ownership for anything WebGL has to be explicit; React\'s memory model stops at the JS heap.',
  },
  {
    id: 'manualchunks-dead-dependencies',
    title: 'Naming a package in manualChunks bundled code nothing imported',
    category: 'Performance',
    date: '2026-08-09',
    summary:
      'Naming a package in the build config is itself an instruction to bundle it.',
    problem:
      '`@react-three/drei` and `gsap` were both listed in the Vite `manualChunks` config and both appeared in the production build, despite zero imports anywhere in `src/`.',
    context:
      'manualChunks existed to split three.js, R3F, and the animation libraries into separate cacheable chunks.',
    investigation:
      '`grep -rn "gsap\\|drei" src/` returned nothing. Rollup treats a package named in manualChunks as a graph entry point, so listing it is itself an instruction to include it — regardless of whether application code reaches it. Tree-shaking cannot help, because nothing marked it as unreachable.',
    decision:
      'Remove both from manualChunks and from package.json. Chunk configuration now lists only packages the app genuinely imports.',
    tradeoffs:
      'The chunking config must now be kept in step with real imports, which is a small maintenance obligation. Worth it — the previous state shipped a large unused payload to every visitor.',
    result:
      'Both packages left the bundle. Build configuration can add weight as easily as source code can, and it is not visible in an import graph audit.',
  },
  {
    id: 'tsconfig-composite-noemit',
    title: 'A project-references misconfiguration broke every build',
    category: 'Architecture',
    date: '2026-08-09',
    summary:
      'Two contradictory compiler options that only the production build ever noticed.',
    problem:
      '`npm run build` failed at the type-check step with TS6310: "Referenced project may not disable emit". No source file was at fault, and the dev server worked fine.',
    context:
      'The project uses TypeScript project references — a root `tsconfig.json` referencing `tsconfig.node.json` for the Vite config — and `build` runs `tsc -b && vite build`.',
    investigation:
      '`tsconfig.node.json` had both `composite: true` and `noEmit: true`. Composite projects must emit declaration files so dependent projects can consume them, so the pair is contradictory. `vite dev` never runs `tsc -b`, which is why the failure only appeared at build and deploy time.',
    decision:
      'Replace `noEmit` with `emitDeclarationOnly`, and direct both the declarations and the build info into `node_modules/.tmp/` so no artefacts land in the repository root.',
    tradeoffs:
      'Generated files inside node_modules are unusual, but they are correctly transient and keep the working tree clean without extra gitignore rules.',
    result:
      'Build restored. It also showed that the dev server and the production build exercise genuinely different toolchains, so "works in dev" is not evidence the build is healthy — which is why the full build now runs before every push.',
  },
  {
    id: 'observer-per-cell-heatmap',
    title: '364 IntersectionObservers for one decorative grid',
    category: 'Performance',
    date: '2026-08-09',
    summary:
      'A per-element convenience API, used in a loop, allocated 364 observers for one grid.',
    problem:
      'The contribution heatmap gave each of its 364 cells an individual framer-motion `whileInView`, creating 364 IntersectionObserver instances for a single decorative element.',
    context:
      'The grid is 52 weeks by 7 days, and each cell animated in with a staggered delay computed from its coordinates.',
    investigation:
      'Every `whileInView` allocates its own observer. The visual goal was only a staggered reveal, which framer-motion already supports through parent-driven variants — one observer on the container, propagated to children.',
    decision:
      'Move to `variants` with `staggerChildren` on the container and on each column, so the entire grid needs a single observer while producing the same cascade.',
    tradeoffs:
      'Variants are slightly less obvious to read than a per-element prop. Documented in a comment, and the constraint is now recorded in the architecture notes so a later phase does not regress it.',
    result:
      '364 observers reduced to 1, identical visual result. Convenience APIs applied per-element in a loop are worth costing out before they reach production.',
  },
];
