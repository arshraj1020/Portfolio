package com.arshraj.portfolio.content;

import com.arshraj.portfolio.dto.EngineeringEntryDto;
import java.util.List;

/**
 * The engineering log, as versioned constants.
 *
 * This is NOT in PostgreSQL, and that is a decision rather than an omission.
 * The log is append-only prose written alongside the commit that fixed the
 * bug, it is read as a whole and never queried, and putting it in a table
 * would mean a schema migration for every new entry. Source control already
 * gives it history, review and rollback.
 *
 * When an author-facing editor exists, this moves. Until then a table would be
 * ceremony.
 */
public final class EngineeringContent {

  private EngineeringContent() {}

  private static final List<EngineeringEntryDto> ENTRIES = List.of(
      new EngineeringEntryDto(
          "r3f-inline-style-override",
          "The 3D scene rendered nothing, and the CSS was correct",
          "Frontend",
          "2026-08-09",
          "A library's inline styles silently outrank the stylesheet, collapsing the canvas to zero height.",
          "The particle field — the centrepiece of the site — never appeared. No console error, no failed request, no WebGL warning.",
          "global.css positioned the canvas as fixed and full-bleed. React Three Fiber renders its own wrapper element around the canvas rather than exposing it directly.",
          "R3F renders a div with an INLINE style of position:relative and height:100%, then spreads user props onto it. An inline style beats any stylesheet selector without !important, so the element was relative at 100% of an auto-height body — which resolves to zero.",
          "Pass the layout through the Canvas style prop, which R3F spreads after its own defaults, and keep an !important rule as a documented fallback.",
          "Splitting styling between a CSS file and a style prop is inconsistent with the rest of the codebase. Accepted, because the alternative is an !important arms race against a third-party library.",
          "The scene renders. A third-party component's inline styles are part of its API surface, and specificity debugging should start by reading what the library actually emits."),

      new EngineeringEntryDto(
          "stacking-context-trapped-modal",
          "A z-index of 60 losing to a z-index of 40",
          "Frontend",
          "2026-08-09",
          "A parent's z-index created a stacking context that capped every z-index inside it.",
          "The case-study modal rendered at z-index 60 and the progress rail at 40, yet the rail drew on top of the modal.",
          "#content carries position:relative and z-index:2 so page content layers above the fixed 3D canvas. The modal was rendered inside it; the rail is a sibling at the document root.",
          "z-index only orders siblings within the same stacking context. #content having a z-index creates one, so the modal was competing inside a context that itself sits at 2. It could have used 9999 and still lost.",
          "Render the overlay through createPortal into document.body, escaping #content entirely, with a test asserting the dialog is a child of body and not of the section.",
          "Portals make the React tree and the DOM tree diverge, which can surprise a reader. Mitigated with a comment at the portal site and an explicit regression test.",
          "The overlay layers correctly, and this became the template for every later overlay in the app."),

      new EngineeringEntryDto(
          "modulo-zero-nan-particles",
          "One division by zero silently voided 6,500 particles",
          "Frontend",
          "2026-08-09",
          "i % 0 is NaN rather than an error, and GPUs discard NaN geometry without a word.",
          "A latent failure: if the glyph sampler found no opaque pixels, every particle position became NaN and the field vanished with no error.",
          "sampleText renders text to an offscreen canvas, collects opaque pixels as 3D targets, then resamples that list to exactly N points using an index modulo the total.",
          "When the total is 0, i % 0 is NaN in JavaScript rather than an error. NaN indices yield undefined, which becomes NaN in the Float32Array and propagates to every gl_Position. GPUs discard NaN geometry silently, so the symptom is a blank screen with a clean console.",
          "Guard the zero case explicitly and fall back to a generated ring, so the scene degrades to something visible rather than nothing.",
          "The fallback shows a shape that is not the name. Better than a blank hero, and it makes the failure visible in development instead of silent.",
          "Verified with a harness that stubs the canvas to return an empty buffer: zero non-finite values. NaN through a GPU pipeline produces no diagnostics, so the guard has to be on the CPU side."),

      new EngineeringEntryDto(
          "buffergeometry-vram-leak",
          "Every resize across the mobile breakpoint leaked GPU memory",
          "Performance",
          "2026-08-09",
          "GPU buffers live outside the JavaScript heap, so garbage collection never freed them.",
          "The particle geometry was rebuilt whenever the viewport crossed 720px, but the previous geometry was never disposed.",
          "Particle count halves on narrow viewports, so the breakpoint feeds a memo that constructs the geometry and its four attribute buffers.",
          "three.js allocates WebGL buffers outside the JS heap. Collecting the JS object does not release them; dispose() must be called. Dragging a window across the breakpoint allocates a fresh set every time.",
          "Dispose in an effect cleanup keyed to the geometry identity itself, so it runs on both rebuild and unmount and cannot drift from what was created.",
          "None of consequence.",
          "Rebuilds no longer accumulate GPU memory. Resource ownership for anything WebGL has to be explicit; React's memory model stops at the JS heap."),

      new EngineeringEntryDto(
          "manualchunks-dead-dependencies",
          "Naming a package in manualChunks bundled code nothing imported",
          "Performance",
          "2026-08-09",
          "Naming a package in the build config is itself an instruction to bundle it.",
          "Two packages appeared in the production build despite zero imports anywhere in the source.",
          "The bundler config split heavy vendor code into separate cacheable chunks by naming packages explicitly.",
          "Rollup treats a package named in manualChunks as a graph entry point, so listing it is an instruction to include it regardless of whether application code reaches it. Tree-shaking cannot help, because nothing marked it unreachable.",
          "Remove both from the chunk config and from the manifest, leaving only packages the application genuinely imports.",
          "The chunk configuration must now be kept in step with real imports.",
          "Both packages left the bundle. Build configuration can add weight as easily as source code, and it is invisible to an import-graph audit."),

      new EngineeringEntryDto(
          "tsconfig-composite-noemit",
          "A project-references misconfiguration broke every build",
          "Architecture",
          "2026-08-09",
          "Two contradictory compiler options that only the production build ever noticed.",
          "The build failed at type-check with TS6310. No source file was at fault, and the dev server worked fine.",
          "The project uses TypeScript project references, and the build script runs a full project build before bundling.",
          "The referenced config set both composite and noEmit. Composite projects must emit declarations so dependents can consume them, so the pair is contradictory. The dev server never runs the project build, which is why it only appeared at deploy time.",
          "Replace noEmit with emitDeclarationOnly and direct the output and build info into a temporary directory outside the repository root.",
          "Generated files inside node_modules are unusual, but correctly transient.",
          "Build restored. The dev server and the production build exercise different toolchains, so 'works in dev' is not evidence the build is healthy."),

      new EngineeringEntryDto(
          "observer-per-cell-heatmap",
          "364 IntersectionObservers for one decorative grid",
          "Performance",
          "2026-08-09",
          "A per-element convenience API, used in a loop, allocated 364 observers for one grid.",
          "A 52-by-7 contribution grid gave each of its 364 cells an individual viewport animation.",
          "The visual goal was only a staggered reveal as the grid scrolled into view.",
          "Every per-element viewport animation allocates its own IntersectionObserver. The animation library already supports parent-driven variants, which needs one observer for the whole container.",
          "Move to container-level variants with staggered children, producing the same cascade from a single observer.",
          "Variants read less obviously than a per-element prop. Documented in a comment and recorded in the architecture notes.",
          "364 observers reduced to 1, identical visual result. Convenience APIs applied per-element in a loop are worth costing out before they reach production."));

  public static List<EngineeringEntryDto> all() {
    return ENTRIES;
  }
}
