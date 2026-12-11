import { GOUTU_URLS } from "./constants.js";
import type { ParsedElement } from "./parser.js";

export interface ExcalidrawBoundElement {
  type: string;
  id: string;
}

export interface ExcalidrawElement extends ParsedElement {
  id: string;
  type: string;
  x: number;
  y: number;
  width: number;
  height: number;
  angle: number;
  strokeColor: string;
  backgroundColor: string;
  fillStyle: string;
  strokeWidth: number;
  strokeStyle: string;
  roughness: number;
  opacity: number;
  seed: number;
  version: number;
  versionNonce: number;
  isDeleted: boolean;
  groupIds: string[];
  boundElements: ExcalidrawBoundElement[] | null;
  updated: number;
  link: string | null;
  locked: boolean;
}

export interface ExcalidrawDocument {
  type: "excalidraw";
  version: 2;
  source: string;
  elements: ExcalidrawElement[];
  appState: {
    gridSize: number | null;
    viewBackgroundColor: string;
  };
  files: Record<string, unknown>;
}

export interface ValidationIssue {
  severity: "error" | "warning";
  code: string;
  elementId?: string;
  message: string;
}

export interface ValidationResult {
  valid: boolean;
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  stats: {
    total: number;
    shapes: number;
    texts: number;
    connectors: number;
  };
}

export interface BuildDocumentOptions {
  /** Auto-repair missing bidirectional text bindings and arrow geometry (default: true). */
  fix?: boolean;
  /** Canvas background color in appState (default: "#ffffff"). */
  backgroundColor?: string;
  /** Deterministic seed base for reproducible outputs (useful in tests/snapshots). */
  seedBase?: number;
}

const VALID_TYPES = new Set([
  "rectangle",
  "ellipse",
  "diamond",
  "text",
  "arrow",
  "line",
  "freedraw",
  "frame",
  "image",
]);

const SHAPE_TYPES = new Set(["rectangle", "ellipse", "diamond"]);
const CONNECTOR_TYPES = new Set(["arrow", "line"]);

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) % 2147483647;
}

function isFiniteNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

/**
 * Merge partial element updates by id (if the same ID appears later without `type`, merge into existing).
 */
export function mergeElementUpdates(elements: ParsedElement[]): ParsedElement[] {
  const byId = new Map<string, ParsedElement>();
  const order: string[] = [];
  for (const el of elements) {
    const existing = byId.get(el.id);
    if (existing) {
      byId.set(el.id, { ...existing, ...el });
    } else {
      byId.set(el.id, { ...el });
      order.push(el.id);
    }
  }
  return order.map((id) => byId.get(id)!);
}

/**
 * Fill all required Excalidraw v2 fields with sensible defaults.
 */
export function normalizeElement(
  raw: ParsedElement,
  index = 0,
  seedBase?: number,
): ExcalidrawElement {
  const type = raw.type ?? "rectangle";
  const deterministicHash = hashString(`${raw.id}:${index}`);
  const seed = isFiniteNum(raw.seed)
    ? raw.seed
    : seedBase !== undefined
      ? seedBase + index * 17
      : (deterministicHash % 999999) + 1;
  const versionNonce = isFiniteNum(raw.versionNonce)
    ? raw.versionNonce
    : seedBase !== undefined
      ? seedBase * 13 + index * 31
      : (deterministicHash * 7) % 2147483647;

  const base: ExcalidrawElement = {
    ...raw,
    id: raw.id,
    type,
    x: isFiniteNum(raw.x) ? raw.x : 0,
    y: isFiniteNum(raw.y) ? raw.y : 0,
    width: isFiniteNum(raw.width) ? raw.width : type === "arrow" || type === "line" ? 100 : 140,
    height: isFiniteNum(raw.height) ? raw.height : type === "arrow" || type === "line" ? 0 : 70,
    angle: isFiniteNum(raw.angle) ? raw.angle : 0,
    strokeColor: typeof raw.strokeColor === "string" ? raw.strokeColor : "#1e1e1e",
    backgroundColor: typeof raw.backgroundColor === "string" ? raw.backgroundColor : "transparent",
    fillStyle: typeof raw.fillStyle === "string" ? raw.fillStyle : "solid",
    strokeWidth: isFiniteNum(raw.strokeWidth) ? raw.strokeWidth : 2,
    strokeStyle: typeof raw.strokeStyle === "string" ? raw.strokeStyle : "solid",
    roughness: isFiniteNum(raw.roughness) ? raw.roughness : 1,
    opacity: isFiniteNum(raw.opacity) ? raw.opacity : 100,
    seed,
    version: isFiniteNum(raw.version) ? raw.version : 1,
    versionNonce,
    isDeleted: Boolean(raw.isDeleted ?? false),
    groupIds: Array.isArray(raw.groupIds) ? (raw.groupIds as string[]) : [],
    boundElements: Array.isArray(raw.boundElements)
      ? (raw.boundElements as ExcalidrawBoundElement[])
      : null,
    updated: isFiniteNum(raw.updated) ? raw.updated : Date.now(),
    link: typeof raw.link === "string" ? raw.link : null,
    locked: Boolean(raw.locked ?? false),
  };

  if (type === "text") {
    const text = typeof raw.text === "string" ? raw.text : "";
    const fontSize = isFiniteNum(raw.fontSize) ? raw.fontSize : 20;
    const lineHeight = isFiniteNum(raw.lineHeight) ? raw.lineHeight : 1.25;
    base.text = text;
    base.originalText = typeof raw.originalText === "string" ? raw.originalText : text;
    base.fontSize = fontSize;
    base.fontFamily = isFiniteNum(raw.fontFamily) ? raw.fontFamily : 5;
    base.textAlign = typeof raw.textAlign === "string" ? raw.textAlign : "center";
    base.verticalAlign = typeof raw.verticalAlign === "string" ? raw.verticalAlign : "middle";
    base.baseline = isFiniteNum(raw.baseline) ? raw.baseline : Math.round(fontSize * 0.9);
    base.lineHeight = lineHeight;
    base.containerId = typeof raw.containerId === "string" ? raw.containerId : null;
  } else if (type === "arrow" || type === "line") {
    const pts =
      Array.isArray(raw.points) && raw.points.length >= 2
        ? raw.points
        : ([[0, 0], [base.width, base.height]] as Array<[number, number]>);
    base.points = pts;
    base.lastCommittedPoint = raw.lastCommittedPoint ?? null;
    base.startBinding = raw.startBinding ?? null;
    base.endBinding = raw.endBinding ?? null;
    base.startArrowhead = raw.startArrowhead ?? null;
    base.endArrowhead =
      raw.endArrowhead !== undefined ? raw.endArrowhead : type === "arrow" ? "arrow" : null;
    base.roundness = raw.roundness !== undefined ? raw.roundness : { type: 2 };
  } else {
    base.roundness = raw.roundness !== undefined ? raw.roundness : { type: 3 };
  }

  return base;
}

/**
 * Auto-repair common LLM-generated Excalidraw mistakes:
 * 1. Missing `boundElements` on container when text sets `containerId` (causes invisible text in Excalidraw!)
 * 2. Missing `containerId` on text when container lists `{ type: "text", id }` in `boundElements`
 * 3. Arrow/line `points` not starting at `[0, 0]`, or stale `width`/`height`
 * 4. Missing `originalText` on text elements
 */
export function repairElements(elements: ExcalidrawElement[]): {
  elements: ExcalidrawElement[];
  fixes: string[];
} {
  const cloned = elements.map((el) => ({
    ...el,
    boundElements: el.boundElements ? el.boundElements.map((b) => ({ ...b })) : null,
    points: el.points ? el.points.map(([px, py]) => [px, py] as [number, number]) : undefined,
  }));
  const byId = new Map<string, ExcalidrawElement>();
  for (const el of cloned) byId.set(el.id, el);

  const fixes: string[] = [];

  // Pass 1: text.containerId -> ensure container.boundElements has { type: "text", id }
  for (const el of cloned) {
    if (el.type === "text" && typeof el.containerId === "string" && el.containerId) {
      const container = byId.get(el.containerId);
      if (!container) {
        el.containerId = null;
        fixes.push(`Cleared dangling containerId on text "${el.id}" (container not found)`);
        continue;
      }
      const list = container.boundElements ?? [];
      if (!list.some((b) => b.type === "text" && b.id === el.id)) {
        list.push({ type: "text", id: el.id });
        container.boundElements = list;
        fixes.push(`Added missing boundElements text reference "${el.id}" on "${container.id}"`);
      }
      // Ensure centered text alignment inside container
      if (!el.textAlign) el.textAlign = "center";
      if (!el.verticalAlign) el.verticalAlign = "middle";
    }
  }

  // Pass 2: container.boundElements -> ensure referenced text sets containerId and remove missing refs
  for (const el of cloned) {
    if (!Array.isArray(el.boundElements) || el.boundElements.length === 0) continue;
    const validRefs: ExcalidrawBoundElement[] = [];
    for (const ref of el.boundElements) {
      const target = byId.get(ref.id);
      if (!target) {
        fixes.push(`Removed dangling boundElements reference "${ref.id}" from "${el.id}"`);
        continue;
      }
      validRefs.push(ref);
      if (ref.type === "text" && target.type === "text" && target.containerId !== el.id) {
        target.containerId = el.id;
        fixes.push(`Set missing containerId="${el.id}" on bound text "${target.id}"`);
      }
    }
    el.boundElements = validRefs.length > 0 ? validRefs : null;
  }

  // Pass 3: normalize arrow/line points to start at [0, 0] and sync width/height
  for (const el of cloned) {
    if (!CONNECTOR_TYPES.has(el.type) || !Array.isArray(el.points) || el.points.length < 2) {
      continue;
    }
    const [ox, oy] = el.points[0];
    if (ox !== 0 || oy !== 0) {
      el.x += ox;
      el.y += oy;
      el.points = el.points.map(([px, py]) => [px - ox, py - oy] as [number, number]);
      fixes.push(`Normalized points origin to [0, 0] on connector "${el.id}"`);
    }
    let minX = 0;
    let maxX = 0;
    let minY = 0;
    let maxY = 0;
    for (const [px, py] of el.points) {
      if (px < minX) minX = px;
      if (px > maxX) maxX = px;
      if (py < minY) minY = py;
      if (py > maxY) maxY = py;
    }
    const w = Math.round((maxX - minX) * 100) / 100;
    const h = Math.round((maxY - minY) * 100) / 100;
    if (Math.abs(el.width - w) > 1 || Math.abs(el.height - h) > 1) {
      el.width = w;
      el.height = h;
      fixes.push(`Synced bounding width/height (${w}x${h}) from points on "${el.id}"`);
    }
  }

  return { elements: cloned, fixes };
}

/**
 * Validate Excalidraw elements for schema errors, broken bindings, and poor linear layouts.
 */
export function validateExcalidraw(elements: ParsedElement[]): ValidationResult {
  const errors: ValidationIssue[] = [];
  const warnings: ValidationIssue[] = [];

  const stats = {
    total: elements.length,
    shapes: 0,
    texts: 0,
    connectors: 0,
  };

  if (elements.length === 0) {
    errors.push({
      severity: "error",
      code: "EMPTY_DIAGRAM",
      message: "No Excalidraw elements found in input.",
    });
    return { valid: false, errors, warnings, stats };
  }

  const byId = new Map<string, ParsedElement>();
  for (const el of elements) {
    if (!el.id || typeof el.id !== "string") {
      errors.push({
        severity: "error",
        code: "MISSING_ID",
        message: "Element is missing a valid string id.",
      });
      continue;
    }
    if (byId.has(el.id)) {
      errors.push({
        severity: "error",
        code: "DUPLICATE_ID",
        elementId: el.id,
        message: `Duplicate element id "${el.id}".`,
      });
    }
    byId.set(el.id, el);

    if (!el.type || !VALID_TYPES.has(el.type)) {
      errors.push({
        severity: "error",
        code: "INVALID_TYPE",
        elementId: el.id,
        message: `Unsupported or missing element type "${String(el.type)}".`,
      });
    } else {
      if (SHAPE_TYPES.has(el.type)) stats.shapes++;
      else if (el.type === "text") stats.texts++;
      else if (CONNECTOR_TYPES.has(el.type)) stats.connectors++;
    }

    if (!isFiniteNum(el.x) || !isFiniteNum(el.y)) {
      errors.push({
        severity: "error",
        code: "MISSING_COORDINATES",
        elementId: el.id,
        message: `Element "${el.id}" must have numeric x and y coordinates.`,
      });
    }

    if (!isFiniteNum(el.width) || !isFiniteNum(el.height)) {
      warnings.push({
        severity: "warning",
        code: "MISSING_DIMENSIONS",
        elementId: el.id,
        message: `Element "${el.id}" is missing numeric width or height.`,
      });
    }

    if (el.type === "text" && (typeof el.text !== "string" || el.text.length === 0)) {
      warnings.push({
        severity: "warning",
        code: "EMPTY_TEXT",
        elementId: el.id,
        message: `Text element "${el.id}" has empty text content.`,
      });
    }

    if (el.type && CONNECTOR_TYPES.has(el.type)) {
      if (!Array.isArray(el.points) || el.points.length < 2) {
        errors.push({
          severity: "error",
          code: "INVALID_ARROW_POINTS",
          elementId: el.id,
          message: `Connector "${el.id}" must define points with at least 2 coordinate pairs.`,
        });
      } else {
        const [p0x, p0y] = el.points[0];
        if (p0x !== 0 || p0y !== 0) {
          errors.push({
            severity: "error",
            code: "NON_ZERO_ORIGIN_POINT",
            elementId: el.id,
            message: `Connector "${el.id}" points[0] must be [0, 0] (got [${p0x}, ${p0y}]). Run with --fix to normalize.`,
          });
        }
      }
    }
  }

  // Bidirectional binding checks
  for (const el of elements) {
    if (el.type === "text" && typeof el.containerId === "string" && el.containerId) {
      const container = byId.get(el.containerId);
      if (!container) {
        errors.push({
          severity: "error",
          code: "DANGLING_CONTAINER_ID",
          elementId: el.id,
          message: `Text "${el.id}" references missing containerId "${el.containerId}".`,
        });
      } else {
        const hasBackRef =
          Array.isArray(container.boundElements) &&
          container.boundElements.some((b) => b.type === "text" && b.id === el.id);
        if (!hasBackRef) {
          errors.push({
            severity: "error",
            code: "MISSING_BOUND_TEXT_REF",
            elementId: el.id,
            message: `Text "${el.id}" sets containerId="${el.containerId}", but container lacks boundElements:[{"type":"text","id":"${el.id}"}] (text will disappear in Excalidraw). Run with --fix.`,
          });
        }
      }
    }

    if (Array.isArray(el.boundElements)) {
      for (const ref of el.boundElements) {
        const target = byId.get(ref.id);
        if (!target) {
          errors.push({
            severity: "error",
            code: "DANGLING_BOUND_ELEMENT",
            elementId: el.id,
            message: `Element "${el.id}" boundElements references missing element "${ref.id}".`,
          });
        } else if (ref.type === "text" && target.type === "text" && target.containerId !== el.id) {
          errors.push({
            severity: "error",
            code: "MISSING_CONTAINER_ID",
            elementId: target.id,
            message: `Shape "${el.id}" binds text "${target.id}", but text does not set containerId="${el.id}". Run with --fix.`,
          });
        }
      }
    }
  }

  // Layout quality heuristic: warn when 5+ non-group shapes collapse into a single straight row/column
  const coreShapes = elements.filter(
    (el) =>
      el.type &&
      SHAPE_TYPES.has(el.type) &&
      el.strokeStyle !== "dashed" &&
      isFiniteNum(el.x) &&
      isFiniteNum(el.y),
  );
  if (coreShapes.length >= 5) {
    const ys = coreShapes.map((s) => s.y as number);
    const xs = coreShapes.map((s) => s.x as number);
    const ySpread = Math.max(...ys) - Math.min(...ys);
    const xSpread = Math.max(...xs) - Math.min(...xs);
    if (ySpread <= 30 || xSpread <= 30) {
      warnings.push({
        severity: "warning",
        code: "STRAIGHT_LINE_LAYOUT",
        message: `${coreShapes.length} shapes are aligned in a single straight line. Consider snake foldback, layered bands, or a 2–3 column grid (see ${GOUTU_URLS.skills}).`,
      });
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    warnings,
    stats,
  };
}

/**
 * Build a complete, ready-to-open `.excalidraw` v2 JSON document from simplified or raw elements.
 */
export function buildExcalidrawDocument(
  rawElements: ParsedElement[],
  options: BuildDocumentOptions = {},
): {
  document: ExcalidrawDocument;
  fixes: string[];
  validation: ValidationResult;
} {
  const merged = mergeElementUpdates(rawElements);
  const normalized = merged.map((el, i) => normalizeElement(el, i, options.seedBase));
  const shouldFix = options.fix !== false;
  const { elements, fixes } = shouldFix
    ? repairElements(normalized)
    : { elements: normalized, fixes: [] };

  const validation = validateExcalidraw(elements);

  const document: ExcalidrawDocument = {
    type: "excalidraw",
    version: 2,
    source: GOUTU_URLS.home,
    elements,
    appState: {
      gridSize: null,
      viewBackgroundColor: options.backgroundColor ?? "#ffffff",
    },
    files: {},
  };

  return { document, fixes, validation };
}
