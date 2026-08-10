/**
 * Lightweight manifest of which projects have architecture data.
 *
 * This exists purely to keep the architecture DATA out of the initial bundle.
 * `Projects` needs to know whether to render an "Explore architecture" button
 * before anything is lazily loaded — and calling into the full accessor to
 * answer that question pulls `data/architecture.ts` (several KB of prose) onto
 * the critical path for every visitor, including those who never open a
 * project.
 *
 * The list is duplicated, so it can drift. `architecture.test.tsx` asserts the
 * manifest and the data agree in both directions, which turns drift into a
 * failing test rather than a missing button.
 */
export const ARCHITECTURE_PROJECT_IDS = ['vakilconnect'] as const;

export type ArchitectureProjectId = (typeof ARCHITECTURE_PROJECT_IDS)[number];

/** True when a project has architecture data worth opening a viewer for. */
export function hasArchitecture(projectId: string | undefined): boolean {
  return (
    projectId !== undefined &&
    (ARCHITECTURE_PROJECT_IDS as readonly string[]).includes(projectId)
  );
}
