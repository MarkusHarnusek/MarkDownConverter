import type { Size } from "./text-size.ts";

/*
 * Automatic layout for the diagrams that connect boxes. It places the boxes in layers, so that the
 * edges point one way, in the usual steps:
 *
 *  1. Turn around the edges that close a circle, until none is left.
 *  2. Give each node a layer, below all nodes that point to it.
 *  3. Split edges over several layers with waypoints. A label is a waypoint with a size of its own.
 *  4. Order the nodes in each layer so that few edges cross.
 *  5. Move the nodes sideways, close to what they are connected to.
 *
 * It works from top to bottom. For `right`, width and height, and x and y, change places.
 */

export interface Position {
	x: number;
	y: number;
}

export type Direction = "down" | "right";

export interface LayoutNode extends Size {
	/** The size of what is drawn, when the node also needs room around it. */
	drawn?: Size;
}

/** An edge between two nodes, by their index. They must be different nodes. */
export interface LayoutEdge {
	from: number;
	to: number;
	/** The room its label needs, or null. */
	label: Size | null;
}

export interface LayoutOptions {
	direction: Direction;
	/** Between nodes next to each other. */
	nodeGap: number;
	/** Between one layer and the next. */
	layerGap: number;
	/** Where the nodes of a layer line up: at their middle, or on the side they are reached from. */
	align?: "center" | "start";
	/** Gives every edge a place of its own on the side of a node, for marks and texts at its ends. */
	hasOwnPorts?: boolean;
}

export interface EdgePath {
	/** From the edge of one node to that of the other. It enters and leaves each layer straight. */
	points: Position[];
	/** The middle of the label. */
	label: Position | null;
}

export interface Layout extends Size {
	/** The middle of each node. */
	nodes: Position[];
	edges: EdgePath[];
}

/** A node, or a waypoint of an edge. */
interface Vertex extends Size {
	layer: number;
	x: number;
	/** Of what is drawn: edges meet it there. */
	drawnWidth: number;
	isWaypoint: boolean;
	above: number[];
	below: number[];
	/** Neighbors it should be exactly above or below of. */
	aligned: Set<number>;
}

/** An edge that points down, with its waypoints. */
interface Chain {
	vertices: number[];
	isReversed: boolean;
	labelIndex: number | null;
}

const ORDER_SWEEPS = 12;
const POSITION_SWEEPS = 60;
/** How much more an aligned neighbor counts than another one. */
const ALIGNED_WEIGHT = 40;
/** Between two edges that pass a layer next to each other. */
const WAYPOINT_GAP = 18;
/** How far edges that go back up are from the middle of a node, and how far apart its own ports are. */
const RETURN_OFFSET = 22;
const PORT_GAP = 42;

export function layoutGraph(sizes: readonly LayoutNode[], edges: readonly LayoutEdge[], options: LayoutOptions): Layout {
	const isDown = options.direction === "down";
	const turn = (size: Size): Size => (isDown ? size : { width: size.height, height: size.width });

	const { layers, reversed, step } = assignLayers(sizes.length, edges);
	const vertices = sizes.map((size, i): Vertex => ({
		...turn(size),
		drawnWidth: turn(size.drawn ?? size).width,
		layer: layers[i] ?? 0,
		x: 0,
		isWaypoint: false,
		above: [],
		below: [],
		aligned: new Set(),
	}));
	const chains = edges.map((edge, i) => addChain(vertices, edge, reversed.has(i), turn));
	alignChains(vertices, chains);
	const rows = orderLayers(vertices);
	placeInLayers(vertices, rows, options.nodeGap);

	// With labels, each step between nodes has a layer for them in between, and half the gap on each side.
	const gap = options.layerGap / step;
	const heights = rows.map((row) => Math.max(0, ...row.map((index) => vertices[index]?.height ?? 0)));
	const tops: number[] = [];
	let height = 0;
	for (const rowHeight of heights) {
		tops.push(height);
		height += rowHeight + gap;
	}
	height -= gap;

	const getCenter = ({ x, layer, height: own }: Vertex): Position => {
		const top = tops[layer] ?? 0;
		return { x, y: options.align === "start" ? top + own / 2 : top + (heights[layer] ?? 0) / 2 };
	};
	const toOutput = ({ x, y }: Position): Position => (isDown ? { x, y } : { x: y, y: x });
	const ports = getPorts(vertices, chains, options.hasOwnPorts ?? false);

	const paths = chains.map(({ vertices: indexes, isReversed, labelIndex }, chainIndex): EdgePath => {
		const points = indexes.flatMap((index, i): Position[] => {
			const vertex = vertices[index];
			if (!vertex) return [];
			const { x, y } = getCenter(vertex);
			if (i === 0) return [{ x: x + (ports.leaving[chainIndex] ?? 0), y: y + vertex.height / 2 }];
			if (i === indexes.length - 1) return [{ x: x + (ports.arriving[chainIndex] ?? 0), y: y - vertex.height / 2 }];
			const top = tops[vertex.layer] ?? 0;
			return [{ x, y: top }, { x, y: top + (heights[vertex.layer] ?? 0) }];
		});
		if (isReversed) points.reverse();
		const labelVertex = labelIndex === null ? undefined : vertices[labelIndex];
		return { points: points.map(toOutput), label: labelVertex ? toOutput(getCenter(labelVertex)) : null };
	});

	const width = Math.max(0, ...vertices.map((vertex) => vertex.x + vertex.width / 2));
	return {
		...(isDown ? { width, height } : { width: height, height: width }),
		nodes: vertices.slice(0, sizes.length).map((vertex) => toOutput(getCenter(vertex))),
		edges: paths,
	};
}

/* === Layers === */

function assignLayers(count: number, edges: readonly LayoutEdge[]): { layers: number[]; reversed: Set<number>; step: number } {
	const outgoing = Array.from({ length: count }, (): number[] => []);
	const hasIncoming = new Set<number>();
	edges.forEach(({ from, to }, i) => {
		outgoing[from]?.push(i);
		hasIncoming.add(to);
	});

	// An edge to a node whose visit has not ended closes a circle.
	const reversed = new Set<number>();
	const state = new Map<number, "open" | "done">();
	const finished: number[] = [];
	const visit = (node: number): void => {
		state.set(node, "open");
		for (const i of outgoing[node] ?? []) {
			const target = edges[i]?.to ?? 0;
			if (state.get(target) === "open") reversed.add(i);
			else if (!state.has(target)) visit(target);
		}
		state.set(node, "done");
		finished.push(node);
	};
	const nodes = Array.from({ length: count }, (_, i) => i);
	for (const node of [...nodes.filter((i) => !hasIncoming.has(i)), ...nodes]) if (!state.has(node)) visit(node);

	const downward = edges.map(({ from, to }, i) => (reversed.has(i) ? { from: to, to: from } : { from, to }));
	const step = edges.some(({ label }) => label) ? 2 : 1;
	const layers = nodes.map(() => 0);
	for (const node of [...finished].reverse()) {
		for (const { from, to } of downward) if (from === node) layers[to] = Math.max(layers[to] ?? 0, (layers[node] ?? 0) + step);
	}
	// A node that nothing points to moves down, next to what it points to.
	for (const node of finished) {
		const targets = downward.filter(({ from }) => from === node).map(({ to }) => layers[to] ?? 0);
		if (targets.length > 0 && !downward.some(({ to }) => to === node)) layers[node] = Math.min(...targets) - step;
	}
	return { layers, reversed, step };
}

/** Connects the vertices of an edge, with a waypoint in each layer between them. */
function addChain(vertices: Vertex[], { from, to, label }: LayoutEdge, isReversed: boolean, turn: (size: Size) => Size): Chain {
	const [top, bottom] = isReversed ? [to, from] : [from, to];
	const first = vertices[top]?.layer ?? 0;
	const last = vertices[bottom]?.layer ?? 0;
	// An odd layer, where there are only labels and waypoints.
	const labelLayer = label ? first + 1 + 2 * Math.floor((last - first - 1) / 4) : -1;
	const chain: Chain = { vertices: [top], isReversed, labelIndex: null };
	for (let layer = first + 1; layer < last; layer++) {
		const isLabel = layer === labelLayer;
		const size = isLabel && label ? turn(label) : { width: 0, height: 0 };
		if (isLabel) chain.labelIndex = vertices.length;
		chain.vertices.push(vertices.length);
		vertices.push({ ...size, drawnWidth: size.width, layer, x: 0, isWaypoint: true, above: [], below: [], aligned: new Set() });
	}
	chain.vertices.push(bottom);
	chain.vertices.forEach((index, i) => {
		const next = chain.vertices[i + 1];
		if (next === undefined) return;
		vertices[index]?.below.push(next);
		vertices[next]?.above.push(index);
	});
	return chain;
}

/** Edges that are the only one between two steps are straight, and so are the waypoints of long ones. */
function alignChains(vertices: readonly Vertex[], chains: readonly Chain[]): void {
	const forward = chains.filter(({ isReversed }) => !isReversed);
	const align = (a: number | undefined, b: number | undefined): void => {
		if (a === undefined || b === undefined) return;
		vertices[a]?.aligned.add(b);
		vertices[b]?.aligned.add(a);
	};
	for (const chain of chains) {
		const { vertices: indexes, isReversed } = chain;
		for (let i = 1; i < indexes.length - 2; i++) align(indexes[i], indexes[i + 1]);
		const isOnly =
			forward.filter((other) => other.vertices[0] === indexes[0]).length === 1 &&
			forward.filter((other) => other.vertices.at(-1) === indexes.at(-1)).length === 1;
		if (isReversed || !isOnly) continue;
		align(indexes[0], indexes[1]);
		align(indexes.at(-2), indexes.at(-1));
	}
}

/* === Order === */

/** The vertices of each layer, from left to right. */
function orderLayers(vertices: readonly Vertex[]): number[][] {
	const rows = Array.from({ length: Math.max(-1, ...vertices.map(({ layer }) => layer)) + 1 }, (): number[] => []);
	const seen = new Set<number>();
	const visit = (index: number): void => {
		const vertex = vertices[index];
		if (!vertex || seen.has(index)) return;
		seen.add(index);
		rows[vertex.layer]?.push(index);
		vertex.below.forEach(visit);
	};
	vertices.forEach((vertex, i) => {
		if (vertex.above.length === 0) visit(i);
	});

	let best = rows.map((row) => [...row]);
	let fewest = countCrossings(vertices, rows);
	for (let sweep = 0; sweep < ORDER_SWEEPS && fewest > 0; sweep++) {
		const isDownward = sweep % 2 === 0;
		for (const row of isDownward ? rows.slice(1) : rows.slice(0, -1).reverse()) {
			const positions = getPositions(rows);
			const averages = new Map(
				row.map((index, i) => {
					const vertex = vertices[index];
					const neighbors = (isDownward ? vertex?.above : vertex?.below) ?? [];
					return [index, neighbors.length > 0 ? getAverage(neighbors.map((other) => positions.get(other) ?? 0)) : i];
				}),
			);
			row.sort((a, b) => (averages.get(a) ?? 0) - (averages.get(b) ?? 0));
		}
		const crossings = countCrossings(vertices, rows);
		if (crossings < fewest) {
			fewest = crossings;
			best = rows.map((row) => [...row]);
		}
	}
	return best;
}

function getPositions(rows: readonly (readonly number[])[]): Map<number, number> {
	return new Map(rows.flatMap((row) => row.map((index, i): [number, number] => [index, i])));
}

function countCrossings(vertices: readonly Vertex[], rows: readonly (readonly number[])[]): number {
	const positions = getPositions(rows);
	let crossings = 0;
	for (const row of rows) {
		const targets = row.map((index) => (vertices[index]?.below ?? []).map((other) => positions.get(other) ?? 0));
		targets.forEach((left, i) => {
			for (const right of targets.slice(i + 1)) for (const a of left) for (const b of right) if (a > b) crossings++;
		});
	}
	return crossings;
}

/* === Position in a layer === */

/** Moves each vertex towards the average of its neighbors, again and again, as far as its layer has room. */
function placeInLayers(vertices: readonly Vertex[], rows: readonly (readonly number[])[], nodeGap: number): void {
	const getRow = (row: readonly number[]) => row.flatMap((index) => vertices[index] ?? []);
	const place = (row: readonly Vertex[], wanted: readonly number[]): void => {
		const positions = spread(row, wanted, nodeGap);
		row.forEach((vertex, i) => {
			vertex.x = positions[i] ?? 0;
		});
	};
	for (const row of rows) place(getRow(row), row.map(() => 0));

	for (let sweep = 0; sweep < POSITION_SWEEPS; sweep++) {
		// The last sweeps look both ways, so that nodes end up between what is above and below.
		const isLast = sweep >= POSITION_SWEEPS - 6;
		const isDownward = sweep % 2 === 0;
		for (const row of isDownward ? rows : [...rows].reverse()) {
			const line = getRow(row);
			const wanted = line.map((vertex) => {
				const neighbors = isLast ? [...vertex.above, ...vertex.below] : isDownward ? vertex.above : vertex.below;
				if (neighbors.length === 0) return vertex.x;
				const pulls = neighbors.map((index) => ({ x: vertices[index]?.x ?? 0, weight: vertex.aligned.has(index) ? ALIGNED_WEIGHT : 1 }));
				return pulls.reduce((sum, { x, weight }) => sum + x * weight, 0) / pulls.reduce((sum, { weight }) => sum + weight, 0);
			});
			place(line, wanted);
		}
	}
	// Where there is no room below, what is above moves instead.
	for (const row of rows) snap(vertices, getRow(row), "above", nodeGap);
	for (const row of [...rows].reverse()) snap(vertices, getRow(row), "below", nodeGap);
	const left = Math.min(...vertices.map(({ x, width }) => x - width / 2));
	for (const vertex of vertices) vertex.x -= left;
}

/** Moves the vertices of a layer exactly in line with the ones they are aligned with, where there is room. */
function snap(vertices: readonly Vertex[], row: readonly Vertex[], side: "above" | "below", nodeGap: number): void {
	row.forEach((vertex, i) => {
		const target = vertex[side].find((index) => vertex.aligned.has(index));
		const x = target === undefined ? undefined : vertices[target]?.x;
		if (x === undefined) return;
		const [previous, next] = [row[i - 1], row[i + 1]];
		if (previous && x - previous.x < getDistance(previous, vertex, nodeGap)) return;
		if (next && next.x - x < getDistance(vertex, next, nodeGap)) return;
		vertex.x = x;
	});
}

/** How far the middles of two neighbors must be apart. */
function getDistance(a: Vertex, b: Vertex, nodeGap: number): number {
	return (a.width + b.width) / 2 + (a.isWaypoint || b.isWaypoint ? WAYPOINT_GAP : nodeGap);
}

/**
 * The positions closest to the wanted ones that keep the order and the gaps. Neighbors that would
 * overlap form a group, which goes to the average of what its members want. Nodes count more than
 * edges that pass by.
 */
function spread(row: readonly Vertex[], wanted: readonly number[], nodeGap: number): number[] {
	const offsets: number[] = [];
	row.forEach((vertex, i) => {
		const previous = row[i - 1];
		offsets.push(previous ? (offsets[i - 1] ?? 0) + getDistance(previous, vertex, nodeGap) : 0);
	});

	const groups: { sum: number; weight: number; count: number }[] = [];
	const average = (group: { sum: number; weight: number } | undefined) => (group ? group.sum / group.weight : -Infinity);
	row.forEach((vertex, i) => {
		const weight = vertex.isWaypoint ? 1 : 4;
		let group = { sum: ((wanted[i] ?? 0) - (offsets[i] ?? 0)) * weight, weight, count: 1 };
		while (average(groups.at(-1)) > average(group)) {
			const previous = groups.pop() ?? { sum: 0, weight: 0, count: 0 };
			group = { sum: previous.sum + group.sum, weight: previous.weight + group.weight, count: previous.count + group.count };
		}
		groups.push(group);
	});
	return groups.flatMap((group) => Array.from({ length: group.count }, () => average(group))).map((start, i) => start + (offsets[i] ?? 0));
}

/* === Ports === */

/**
 * Where the edges meet a node, from its middle. All edges on one side meet in its middle, but where
 * some lead on and others go back up, those have a place next to it. With `hasOwnPorts`, each edge has one.
 */
function getPorts(vertices: readonly Vertex[], chains: readonly Chain[], hasOwnPorts: boolean): { leaving: number[]; arriving: number[] } {
	const getSide = (nodeAt: 0 | -1, nextAt: 1 | -2): number[] =>
		chains.map((chain) => {
			const index = chain.vertices.at(nodeAt);
			const node = vertices[index ?? 0];
			const others = chains.filter(({ vertices: other }) => other.at(nodeAt) === index);
			if (node && hasOwnPorts) {
				const getTarget = (other: Chain) => vertices[other.vertices.at(nextAt) ?? 0]?.x ?? 0;
				const position = [...others].sort((a, b) => getTarget(a) - getTarget(b)).indexOf(chain);
				return (position - (others.length - 1) / 2) * Math.min(PORT_GAP, node.drawnWidth / (others.length + 1));
			}
			const kinds = [false, true].map((isReversed) =>
				others.filter((other) => other.isReversed === isReversed).map((other) => vertices[other.vertices.at(nextAt) ?? 0]?.x ?? 0),
			);
			const [forward = [], backward = []] = kinds;
			if (!node || !chain.isReversed || forward.length === 0) return 0;
			const offset = Math.min(RETURN_OFFSET, node.drawnWidth / 3);
			return getAverage(forward) <= getAverage(backward) ? offset : -offset;
		});
	return { leaving: getSide(0, 1), arriving: getSide(-1, -2) };
}

function getAverage(values: readonly number[]): number {
	return values.reduce((sum, value) => sum + value, 0) / values.length;
}
