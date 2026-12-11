import { Chess } from 'chess.js';

// A repertoire tree node: { san, by: 'w'|'b', w?: number, children: Node[] }.
// The root has san === null. `w` is the rough share of an opponent move (default 10).

export const DEFAULT_WEIGHT = 10;

export function emptyRoot() {
  return { san: null, by: null, children: [] };
}

/** Parse "e4 e5@45 Nf3" into [{san:'e4'}, {san:'e5', w:45}, ...]. */
export function parseLine(text) {
  return text.trim().split(/\s+/).filter(Boolean).map((tok) => {
    const m = tok.match(/^(.+?)@(\d+(?:\.\d+)?)$/);
    return m ? { san: m[1], w: Number(m[2]) } : { san: tok };
  });
}

/** Add one line (array of {san, w?}) to the tree. Returns the tree. Throws on illegal moves. */
export function addLine(root, moves) {
  const chess = new Chess();
  let node = root;
  for (const mv of moves) {
    const by = chess.turn();
    let res;
    try {
      res = chess.move(mv.san);
    } catch {
      throw new Error(`Vigane käik ${mv.san} pärast ${chess.history().join(' ') || 'algseisu'}`);
    }
    const san = res.san;
    let child = node.children.find((c) => c.san === san);
    if (!child) {
      child = { san, by, children: [] };
      node.children.push(child);
    }
    if (mv.w != null) child.w = mv.w;
    node = child;
  }
  return root;
}

export function buildTree(lines) {
  const root = emptyRoot();
  for (const l of lines) addLine(root, typeof l === 'string' ? parseLine(l) : l);
  return root;
}

/** All root-to-leaf lines as arrays of SAN strings, heavier opponent branches first. */
export function allLines(root) {
  const out = [];
  const walk = (node, path) => {
    if (!node.children.length) {
      if (path.length) out.push(path);
      return;
    }
    const kids = [...node.children].sort((a, b) => (b.w ?? DEFAULT_WEIGHT) - (a.w ?? DEFAULT_WEIGHT));
    for (const c of kids) walk(c, [...path, c.san]);
  };
  walk(root, []);
  return out;
}

export function nodeAt(root, path) {
  let node = root;
  for (const san of path) {
    node = node.children.find((c) => c.san === san);
    if (!node) return null;
  }
  return node;
}

/** Card key for the user move that ends `pathIncl`. */
export function cardKey(repId, pathIncl) {
  return `${repId}|${pathIncl.join(' ')}`;
}

/** Card keys along a line: every move made by `color`. */
export function lineCardKeys(repId, color, line) {
  const keys = [];
  line.forEach((san, i) => {
    const by = i % 2 === 0 ? 'w' : 'b';
    if (by === color) keys.push(cardKey(repId, line.slice(0, i + 1)));
  });
  return keys;
}

/** All card keys in a repertoire (unique). */
export function allCardKeys(rep) {
  const set = new Set();
  for (const line of allLines(rep.tree)) for (const k of lineCardKeys(rep.id, rep.color, line)) set.add(k);
  return [...set];
}

/** Positions where the repertoire side has more than one move (should not happen). */
export function conflicts(rep) {
  const out = [];
  const walk = (node, path) => {
    const own = node.children.filter((c) => c.by === rep.color);
    if (own.length > 1) out.push({ path, moves: own.map((c) => c.san) });
    for (const c of node.children) walk(c, [...path, c.san]);
  };
  walk(rep.tree, []);
  return out;
}

/**
 * Merge a played line into the tree. If the repertoire side already has a different move at
 * some position, that move's branch is replaced (the caller asks the user first).
 * Returns { tree, replaced: [{path, old, new}] }.
 */
export function mergeLine(rep, sans) {
  const tree = structuredClone(rep.tree);
  const replaced = [];
  let node = tree;
  sans.forEach((san, i) => {
    const by = i % 2 === 0 ? 'w' : 'b';
    let child = node.children.find((c) => c.san === san);
    if (!child) {
      if (by === rep.color) {
        const other = node.children.filter((c) => c.by === rep.color);
        if (other.length) {
          replaced.push({ path: sans.slice(0, i), old: other.map((o) => o.san), new: san });
          node.children = node.children.filter((c) => c.by !== rep.color);
        }
      }
      child = { san, by, children: [] };
      if (by !== rep.color) child.w = DEFAULT_WEIGHT;
      node.children.push(child);
    }
    node = child;
  });
  return { tree, replaced };
}

/** Remove a line: delete from the deepest point where it branches off. */
export function removeLine(rep, line) {
  const tree = structuredClone(rep.tree);
  let cutParent = tree;
  let cutSan = line[0];
  let node = tree;
  for (let i = 0; i < line.length; i++) {
    if (node.children.length > 1) {
      cutParent = node;
      cutSan = line[i];
    }
    node = node.children.find((c) => c.san === line[i]);
    if (!node) return tree;
  }
  cutParent.children = cutParent.children.filter((c) => c.san !== cutSan);
  return tree;
}

/** Weighted opponent choice among children of a node (rng in [0,1)). */
export function weightedPick(children, rng = Math.random) {
  if (!children.length) return null;
  const total = children.reduce((s, c) => s + (c.w ?? DEFAULT_WEIGHT), 0);
  let r = rng() * total;
  for (const c of children) {
    r -= c.w ?? DEFAULT_WEIGHT;
    if (r < 0) return c;
  }
  return children[children.length - 1];
}

/** Play SAN moves from the start; returns a chess.js instance. */
export function playLine(sans) {
  const chess = new Chess();
  for (const s of sans) chess.move(s);
  return chess;
}
