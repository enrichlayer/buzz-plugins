// An issue's relations drawn as a graph: a relation's label from either end, and the graph's layout. Nothing calls
// these yet, so the build leaves them out of plugin.js, as it leaves them out of the hand-written file's build.

/** One issue in the graph. */
export interface GraphNode {
  id: string;
  identifier: string;
}
/** A relation in the graph, from its source to its target. */
export interface GraphEdge {
  sourceId: string;
  targetId: string;
}
/** Where each node goes, the nodes' size and the graph's size. */
export interface GraphLayout {
  positions: Map<string, { x: number; y: number }>;
  nodeWidth: number;
  nodeHeight: number;
  width: number;
  height: number;
}

// A stored Linear relation has one source and target. Its label changes with the reader’s viewpoint.
export function relationLabel(type: string, outgoing = true): string {
  switch (type) {
    case "parent": return outgoing ? "Parent of" : "Child of";
    case "blocks": return outgoing ? "Blocks" : "Blocked by";
    case "duplicate": return outgoing ? "Duplicates" : "Duplicated by";
    case "related": return "Related to";
    case "similar": return "Similar to";
    default: return outgoing ? `Outgoing · ${type}` : `Incoming · ${type}`;
  }
}

export function graphLayout(nodes: readonly GraphNode[], edges: readonly GraphEdge[], rootId: string, viewport: { width: number }): GraphLayout {
  const minWidth = 184, maxWidth = 280, height = 72, gapX = 58, gapY = 14, pad = 18;
  const neighbors = new Map(nodes.map((node): [string, { id: string; direction: number }[]] => [node.id, []]));
  for (const { sourceId, targetId } of edges) {
    // Both are in the map (the test above): ?. only tells TypeScript so.
    if (!neighbors.has(sourceId) || !neighbors.has(targetId)) continue;
    neighbors.get(sourceId)?.push({ id: targetId, direction: 1 });
    neighbors.get(targetId)?.push({ id: sourceId, direction: -1 });
  }
  const columns = new Map([[rootId, 0]]);
  const queue = [rootId];
  for (const id of queue) {
    // Every queued id has its column (set before it is queued): ?? 0 only tells TypeScript so.
    const col = columns.get(id) ?? 0;
    for (const neighbor of neighbors.get(id) ?? []) {
      if (columns.has(neighbor.id)) continue;
      columns.set(neighbor.id, col + (Math.sign(col) || neighbor.direction));
      queue.push(neighbor.id);
    }
  }
  const groups = new Map<number, GraphNode[]>();
  for (const node of nodes) {
    const col = columns.get(node.id) ?? 1;
    if (!groups.has(col)) groups.set(col, []);
    groups.get(col)?.push(node);
  }
  // Spend spare width on the tallest layer first. Its cards retain their distance
  // from the root, but a busy neighborhood can wrap into adjacent columns.
  const layers = [...groups.keys()].sort((a, b) => a - b).map((key) => ({
    nodes: (groups.get(key) ?? []).sort((a, b) => a.identifier.localeCompare(b.identifier, undefined, { numeric: true })),
    columns: 1,
  }));
  // Reserve space at the right for an edge connecting nodes in the same column.
  const edgeRoom = 48;
  const available = Math.max(0, viewport.width - 2 * pad - edgeRoom);
  const capacity = Math.floor((available + gapX) / (minWidth + gapX));
  let columnCount = layers.length;
  while (columnCount < capacity) {
    const tallest = layers.reduce((a, b) => a.nodes.length / a.columns >= b.nodes.length / b.columns ? a : b);
    if (tallest.nodes.length / tallest.columns <= 4) break;
    tallest.columns++;
    columnCount++;
  }
  const width = Math.max(minWidth, Math.min(maxWidth, Math.floor((available - gapX * (columnCount - 1)) / columnCount)));
  const maxRows = Math.max(...layers.map((layer) => Math.ceil(layer.nodes.length / layer.columns)));
  const positions = new Map<string, { x: number; y: number }>();
  let firstColumn = 0;
  for (const layer of layers) {
    const rows = Math.ceil(layer.nodes.length / layer.columns);
    layer.nodes.forEach((node, index) => {
      const column = Math.floor(index / rows);
      const rowsInColumn = Math.min(rows, layer.nodes.length - column * rows);
      positions.set(node.id, {
        x: pad + (firstColumn + column) * (width + gapX),
        y: pad + (index % rows + (maxRows - rowsInColumn) / 2) * (height + gapY),
      });
    });
    firstColumn += layer.columns;
  }
  return { positions, nodeWidth: width, nodeHeight: height,
    width: 2 * pad + columnCount * width + (columnCount - 1) * gapX + edgeRoom,
    height: 2 * pad + maxRows * height + (maxRows - 1) * gapY };
}
