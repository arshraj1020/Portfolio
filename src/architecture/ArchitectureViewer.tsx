import { useEffect, useMemo, useRef, useState } from 'react';
import { FiX } from 'react-icons/fi';
import { useReducedMotion } from 'framer-motion';
import {
  fetchArchitecture,
  findConnectingEdge,
  findEdge,
  getArchitectureProjectIds,
  resolveNodes,
  resolveViewNodes,
  useResource,
  type ArchitectureNode,
  type ArchitectureStatus,
} from '../api';
import { ErrorState, Loading } from '../components/DataState';
import './architecture.css';

interface Props {
  /** Which project to open on. Falls back to the first available. */
  projectId?: string;
  onClose: () => void;
}

const statusLabel: Record<ArchitectureStatus, string> = {
  implemented: 'Implemented',
  planned: 'Planned',
};

/**
 * Interactive architecture viewer.
 *
 * Entirely data-driven — there is no branch anywhere in this file on a
 * particular project. A view is a list of layers; layers render as rows and
 * the connectors between them are looked up from the edge list. Adding a
 * project means adding data.
 *
 * Layout choice: a layered top-to-bottom flow rather than free-positioned
 * boxes with computed SVG paths. Connector geometry that depends on measured
 * element positions is fragile across breakpoints and font loading, and a
 * layered flow collapses to mobile by construction.
 */
export default function ArchitectureViewer({ projectId, onClose }: Props) {
  // There is no "list architectures" endpoint, so the set of documented
  // projects comes from the manifest in both modes; only the document itself
  // is fetched.
  const availableIds = getArchitectureProjectIds();
  const [activeProjectId, setActiveProjectId] = useState(
    () => projectId ?? availableIds[0]
  );

  const { state, reload } = useResource(
    (signal) => fetchArchitecture(activeProjectId, signal),
    [activeProjectId]
  );
  const project = state.status === 'success' ? state.data : null;

  const [viewId, setViewId] = useState<string | undefined>(undefined);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const panelRef = useRef<HTMLDivElement>(null);
  const lastNodeRef = useRef<HTMLButtonElement | null>(null);
  const reduce = useReducedMotion();

  const view = project?.views.find((v) => v.id === viewId) ?? project?.views[0];

  const layers = useMemo(
    () => (project && view ? resolveViewNodes(project, view) : []),
    [project, view]
  );
  const asideNodes = useMemo(
    () => (project && view?.aside ? resolveNodes(project, view.aside.nodeIds) : []),
    [project, view]
  );

  const selected = selectedId
    ? project?.nodes.find((n) => n.id === selectedId) ?? null
    : null;

  // Move focus into the detail panel when a node is chosen, so the explanation
  // is reachable without hunting for it.
  useEffect(() => {
    if (selected) panelRef.current?.focus();
  }, [selected]);

  const closePanel = () => {
    setSelectedId(null);
    lastNodeRef.current?.focus();
  };

  const selectNode = (node: ArchitectureNode, el: HTMLButtonElement) => {
    lastNodeRef.current = el;
    setSelectedId((current) => (current === node.id ? null : node.id));
  };

  if (!project || !view) {
    return (
      <div className="arc">
        <header className="arc__bar">
          <div>
            <p className="eyebrow">Architecture</p>
            <h2 className="arc__title">{activeProjectId}</h2>
          </div>
          <button type="button" className="arc__close" onClick={onClose} aria-label="Close architecture viewer">
            <FiX />
          </button>
        </header>
        {state.status === 'error' ? (
          <ErrorState label="the architecture" error={state.error} onRetry={reload} />
        ) : (
          <Loading label="architecture" />
        )}
      </div>
    );
  }

  const renderNode = (node: ArchitectureNode) => (
    <button
      key={node.id}
      type="button"
      className={`arc-node arc-node--${node.kind} is-${node.status}`}
      aria-pressed={selectedId === node.id}
      aria-describedby={`arc-status-${node.id}`}
      onClick={(e) => selectNode(node, e.currentTarget)}
    >
      <span className="arc-node__label">{node.label}</span>
      {node.technology && node.technology.length > 0 && (
        <span className="arc-node__tech coord">{node.technology.slice(0, 3).join(' · ')}</span>
      )}
      <span id={`arc-status-${node.id}`} className={`arc-badge arc-badge--${node.status}`}>
        {statusLabel[node.status]}
      </span>
    </button>
  );

  const connector = (label: string | undefined, status: ArchitectureStatus, key: string) => (
    <div className={`arc-link is-${status}`} key={key} aria-hidden>
      <svg viewBox="0 0 12 44" preserveAspectRatio="none" className="arc-link__line">
        <line
          x1="6"
          y1="0"
          x2="6"
          y2="34"
          strokeDasharray={status === 'planned' ? '3 4' : undefined}
        />
        <polyline points="2,30 6,36 10,30" />
      </svg>
      {label && <span className="arc-link__label coord">{label}</span>}
    </div>
  );

  return (
    // Escape closes the detail panel first and stops there; only when nothing
    // is selected does it bubble to the Overlay and close the whole viewer.
    <div
      className="arc"
      onKeyDown={(e) => {
        if (e.key === 'Escape' && selectedId) {
          e.stopPropagation();
          closePanel();
        }
      }}
    >
      <header className="arc__bar">
        <div>
          <p className="eyebrow">Architecture</p>
          <h2 className="arc__title">{project.title}</h2>
          <p className="coord arc__status">{project.status}</p>
        </div>
        <button type="button" className="arc__close" onClick={onClose} aria-label="Close architecture viewer">
          <FiX />
        </button>
      </header>

      <p className="arc__summary">{project.summary}</p>

      {availableIds.length > 1 && (
        <div className="arc__selector" role="group" aria-label="Choose a project">
          {availableIds.map((id) => (
            <button
              key={id}
              type="button"
              className="arc__chip"
              aria-pressed={id === activeProjectId}
              onClick={() => {
                setActiveProjectId(id);
                setViewId(undefined);
                setSelectedId(null);
              }}
            >
              {id}
            </button>
          ))}
        </div>
      )}

      <div className="arc__views" role="tablist" aria-label="Architecture views">
        {project.views.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            id={`arc-tab-${v.id}`}
            aria-selected={v.id === view.id}
            aria-controls="arc-diagram"
            className="arc__tab"
            onClick={() => {
              setViewId(v.id);
              setSelectedId(null);
            }}
          >
            {v.name}
          </button>
        ))}
      </div>

      <p className="arc__viewsummary">{view.summary}</p>

      <div className="arc__body">
        <div
          className={`arc__diagram ${reduce ? 'is-still' : ''}`}
          id="arc-diagram"
          role="tabpanel"
          aria-labelledby={`arc-tab-${view.id}`}
        >
          {layers.map((layer, i) => {
            const next = layers[i + 1];
            const edge = next ? findConnectingEdge(project, layer, next) : undefined;
            const showAside = view.aside && layer.some((n) => n.id === view.aside!.from);

            return (
              <div className="arc__layerwrap" key={layer.map((n) => n.id).join('-') || i}>
                <div className="arc__layer">{layer.map(renderNode)}</div>

                {showAside && asideNodes.length > 0 && (
                  <div className="arc__aside">
                    <span className="arc__asidelabel coord" aria-hidden>
                      attached
                    </span>
                    <div className="arc__asidenodes">
                      {asideNodes.map((node) => {
                        const e = findEdge(project, view.aside!.from, node.id);
                        return (
                          <div className="arc__asideitem" key={node.id}>
                            <span className={`arc__asideline is-${e?.status ?? 'implemented'}`} aria-hidden />
                            {renderNode(node)}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {next && connector(edge?.label, edge?.status ?? 'implemented', `link-${i}`)}
              </div>
            );
          })}
        </div>

        <aside
          className={`arc__panel ${selected ? 'is-open' : ''}`}
          aria-label="Component detail"
          tabIndex={-1}
          ref={panelRef}
        >
          {selected ? (
            <>
              <div className="arc__panelhead">
                <div>
                  <h3 className="arc__panelname">{selected.label}</h3>
                  <span className={`arc-badge arc-badge--${selected.status}`}>
                    {statusLabel[selected.status]}
                  </span>
                </div>
                <button
                  type="button"
                  className="arc__panelclose"
                  onClick={closePanel}
                  aria-label="Close component detail"
                >
                  <FiX />
                </button>
              </div>

              <h4 className="arc__panellabel">Responsibility</h4>
              <p className="arc__paneltext">{selected.responsibility}</p>

              {selected.technology && selected.technology.length > 0 && (
                <>
                  <h4 className="arc__panellabel">Technology</h4>
                  <div className="arc__chips">
                    {selected.technology.map((t) => (
                      <span key={t} className="chip">
                        {t}
                      </span>
                    ))}
                  </div>
                </>
              )}

              {selected.module && (
                <>
                  <h4 className="arc__panellabel">Module</h4>
                  <p className="arc__panelmodule">{selected.module}</p>
                </>
              )}

              <h4 className="arc__panellabel">How it works</h4>
              <p className="arc__paneltext">{selected.detail}</p>
            </>
          ) : (
            <p className="arc__panelempty coord">
              Select a component to see what it does and how it is built.
            </p>
          )}
        </aside>
      </div>

      <footer className="arc__foot">
        <span className="coord">
          Source — {project.source}
          {project.sourceUrl && (
            <>
              {' · '}
              <a href={project.sourceUrl} target="_blank" rel="noreferrer" className="arc__src">
                repository
              </a>
            </>
          )}
        </span>
      </footer>
    </div>
  );
}
