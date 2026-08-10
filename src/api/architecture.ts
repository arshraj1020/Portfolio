import { architectureProjects } from '../data/architecture';
import type {
  ArchitectureEdge,
  ArchitectureNode,
  ArchitectureProject,
  ArchitectureView,
} from './architecture-types';

/**
 * Architecture access. Same seam as everything else: the viewer imports from
 * `../api` and never from `../data/architecture`.
 */

export function getArchitectureProjects(): ArchitectureProject[] {
  return architectureProjects;
}

export function getArchitecture(projectId: string): ArchitectureProject | undefined {
  return architectureProjects.find((p) => p.projectId === projectId);
}

export function getArchitectureView(
  projectId: string,
  viewId: string
): ArchitectureView | undefined {
  return getArchitecture(projectId)?.views.find((v) => v.id === viewId);
}

/** Resolve a view's node ids to nodes, preserving layer structure. */
export function resolveViewNodes(
  project: ArchitectureProject,
  view: ArchitectureView
): ArchitectureNode[][] {
  const byId = new Map(project.nodes.map((n) => [n.id, n]));
  return view.layers.map((layer) =>
    layer.map((id) => byId.get(id)).filter((n): n is ArchitectureNode => n !== undefined)
  );
}

export function resolveNodes(
  project: ArchitectureProject,
  ids: string[]
): ArchitectureNode[] {
  const byId = new Map(project.nodes.map((n) => [n.id, n]));
  return ids.map((id) => byId.get(id)).filter((n): n is ArchitectureNode => n !== undefined);
}

/**
 * The edge joining two adjacent layers, if exactly one exists. Used to label
 * a connector; ambiguous joins are drawn without a label rather than guessing.
 */
export function findConnectingEdge(
  project: ArchitectureProject,
  fromLayer: ArchitectureNode[],
  toLayer: ArchitectureNode[]
): ArchitectureEdge | undefined {
  const fromIds = new Set(fromLayer.map((n) => n.id));
  const toIds = new Set(toLayer.map((n) => n.id));
  const matches = project.edges.filter((e) => fromIds.has(e.from) && toIds.has(e.to));
  return matches.length === 1 ? matches[0] : undefined;
}

export function findEdge(
  project: ArchitectureProject,
  from: string,
  to: string
): ArchitectureEdge | undefined {
  return project.edges.find((e) => e.from === from && e.to === to);
}
