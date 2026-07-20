import { useRef } from 'react';
import type { ActiveConnection, NodeDef } from '../../types';
import type { NodeColor } from '../../hooks/useAnimationSequence';
import { LAYERS, NODES } from '../../data/questions';
import { Node } from './Node';
import { ConnectionCanvas } from './ConnectionCanvas';
import './pipeline.css';

/** Icon shown beside each layer's header text (assets in public/icons/). */
const LAYER_ICONS: Record<number, { src: string; alt: string }> = {
  1: { src: 'icons/layer1-echo.png', alt: 'aivy echo' },
  2: { src: 'icons/layer2-phone.svg', alt: 'companion phone' },
  3: { src: 'icons/layer3-server.svg', alt: 'server' },
};

function LayerHeader({ number, name, layer }: { number: string; name: string; layer: number }) {
  const icon = LAYER_ICONS[layer];
  return (
    <div className="layer-column__header">
      <div className="layer-column__titles">
        <span className="layer-column__number">{number}</span>
        <span className="layer-column__name">{name}</span>
      </div>
      {icon && <img className={`layer-column__icon layer-column__icon--l${layer}`} src={icon.src} alt={icon.alt} />}
    </div>
  );
}

interface LayerColumnProps {
  layerNumber: string;
  layerName: string;
  layer: number;
  nodes: NodeDef[];
  activeNodes: Map<string, NodeColor>;
  widthPercent: number;
  showBorder: boolean;
}

/**
 * Layer 2 hub layout: ROUTER sits alone on the left, vertically aligned with
 * the corridor gap between VLM (top) and RAG (bottom) on the right. The
 * corridor is what lets router→cloud lines (Q6's direct hop) pass between the
 * two engine boxes; keep the hub gap in pipeline.css ≥ 48px.
 */
function HubColumn({ nodes, activeNodes }: { nodes: NodeDef[]; activeNodes: Map<string, NodeColor> }) {
  const router = nodes.find((n) => n.id === 'comp-router')!;
  const vlm = nodes.find((n) => n.id === 'comp-vlm')!;
  const rag = nodes.find((n) => n.id === 'comp-rag')!;
  return (
    <div className="layer-column__nodes layer2-hub">
      <div className="layer2-hub__left">
        <Node def={router} activeColor={activeNodes.get(router.id)} />
      </div>
      <div className="layer2-hub__right">
        <Node def={vlm} activeColor={activeNodes.get(vlm.id)} />
        <Node def={rag} activeColor={activeNodes.get(rag.id)} />
      </div>
    </div>
  );
}

function LayerColumn({ layerNumber, layerName, layer, nodes, activeNodes, widthPercent, showBorder }: LayerColumnProps) {
  return (
    <div
      className={`layer-column layer-column--l${layer} ${showBorder ? 'layer-column--bordered' : ''}`}
      style={{ width: `${widthPercent}%` }}
    >
      <LayerHeader number={layerNumber} name={layerName} layer={layer} />
      {layer === 2 ? (
        <HubColumn nodes={nodes} activeNodes={activeNodes} />
      ) : (
        <div className="layer-column__nodes">
          {nodes.map((n) => (
            <Node key={n.id} def={n} activeColor={activeNodes.get(n.id)} />
          ))}
        </div>
      )}
    </div>
  );
}

interface Props {
  activeNodes: Map<string, NodeColor>;
  activeConnections: ActiveConnection[];
}

export function PipelineView({ activeNodes, activeConnections }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);

  return (
    <div className="pipeline" ref={containerRef}>
      {LAYERS.map((layer, i) => (
        <LayerColumn
          key={layer.layer}
          layerNumber={layer.number}
          layerName={layer.name}
          layer={layer.layer}
          nodes={NODES.filter((n) => n.layer === layer.layer)}
          activeNodes={activeNodes}
          widthPercent={layer.widthPercent}
          showBorder={i > 0}
        />
      ))}
      <ConnectionCanvas containerRef={containerRef} activeConnections={activeConnections} />
    </div>
  );
}
