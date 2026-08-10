/**
 * Architecture viewer — domain contract.
 *
 * Deliberately generic: the renderer consumes this model and nothing else, so
 * adding a second project is a data change with no component change. Nothing
 * in these types, and nothing in the viewer, may branch on a project id.
 *
 * `status` is load-bearing rather than cosmetic. A portfolio that draws
 * planned infrastructure the same way as shipped infrastructure is claiming
 * work that does not exist, so every node and every edge must declare which
 * it is.
 */

export type ArchitectureStatus = 'implemented' | 'planned';

/** Drives the node's accent only. Add kinds freely; the renderer degrades. */
export type ArchitectureNodeKind =
  | 'client'
  | 'edge'
  | 'service'
  | 'security'
  | 'data'
  | 'observability'
  | 'external';

export interface ArchitectureNode {
  id: string;
  label: string;
  kind: ArchitectureNodeKind;
  status: ArchitectureStatus;
  /** Concrete technologies. Omit rather than guess. */
  technology?: string[];
  /** One line: what this component is responsible for. */
  responsibility: string;
  /** Real class, package, or path in the project. Omit if not verified. */
  module?: string;
  /** The longer explanation shown in the detail panel. */
  detail: string;
}

export interface ArchitectureEdge {
  id: string;
  from: string;
  to: string;
  label?: string;
  status: ArchitectureStatus;
}

export interface ArchitectureView {
  id: string;
  name: string;
  summary: string;
  /**
   * Rows of node ids, rendered top to bottom. A row holding several ids fans
   * out horizontally on wide viewports and stacks on narrow ones.
   */
  layers: string[][];
  /**
   * Optional side-channel band: nodes hanging off one node in the primary
   * path rather than sitting in the main flow (metrics, planned services).
   * Rendered immediately after the layer containing `from`.
   */
  aside?: {
    from: string;
    nodeIds: string[];
  };
}

export interface ArchitectureProject {
  projectId: string;
  title: string;
  /** Short project status line, e.g. "Release candidate". */
  status: string;
  summary: string;
  /** Where these facts came from, shown in the viewer so claims are checkable. */
  source: string;
  sourceUrl?: string;
  nodes: ArchitectureNode[];
  edges: ArchitectureEdge[];
  views: ArchitectureView[];
}
