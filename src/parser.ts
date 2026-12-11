export const THINKING_OPEN_TAG = "<think>";
export const THINKING_CLOSE_TAG = "</think>";

export interface ParsedElement {
  id: string;
  type?: string;
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  text?: string;
  containerId?: string | null;
  boundElements?: Array<{ type: string; id: string }> | null;
  points?: Array<[number, number]>;
  strokeColor?: string;
  backgroundColor?: string;
  fillStyle?: string;
  strokeWidth?: number;
  strokeStyle?: string;
  roughness?: number;
  opacity?: number;
  fontSize?: number;
  fontFamily?: number;
  textAlign?: string;
  verticalAlign?: string;
  roundness?: { type: number; value?: number } | null;
  startArrowhead?: string | null;
  endArrowhead?: string | null;
  [key: string]: unknown;
}

export interface ParsedThinkingContent {
  thinking: string;
  main: string;
  isThinking: boolean;
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function parseThinkingContent(content: string): ParsedThinkingContent {
  const isThinking =
    content.includes(THINKING_OPEN_TAG) && !content.includes(THINKING_CLOSE_TAG);

  let thinking = "";
  const completeRegex = new RegExp(
    `${escapeRegExp(THINKING_OPEN_TAG)}([\\s\\S]*?)${escapeRegExp(THINKING_CLOSE_TAG)}`,
    "g",
  );
  let match: RegExpExecArray | null;
  while ((match = completeRegex.exec(content)) !== null) {
    thinking += match[1];
  }

  if (isThinking) {
    const lastOpen = content.lastIndexOf(THINKING_OPEN_TAG);
    thinking += content.slice(lastOpen + THINKING_OPEN_TAG.length);
  }

  let main = content.replace(
    new RegExp(
      `${escapeRegExp(THINKING_OPEN_TAG)}[\\s\\S]*?${escapeRegExp(THINKING_CLOSE_TAG)}`,
      "g",
    ),
    "",
  );
  if (isThinking) {
    const lastOpen = content.lastIndexOf(THINKING_OPEN_TAG);
    main = content.slice(0, lastOpen);
  }

  return {
    thinking: thinking.trim(),
    main: main.trim(),
    isThinking,
  };
}

function extractJsonObjects(text: string): { json: string; endIndex: number }[] {
  const results: { json: string; endIndex: number }[] = [];
  let i = 0;

  while (i < text.length) {
    const startIndex = text.indexOf("{", i);
    if (startIndex === -1) break;

    let depth = 0;
    let inString = false;
    let escape = false;
    let endIndex = -1;

    for (let j = startIndex; j < text.length; j++) {
      const char = text[j];

      if (escape) {
        escape = false;
        continue;
      }

      if (char === "\\" && inString) {
        escape = true;
        continue;
      }

      if (char === '"') {
        inString = !inString;
        continue;
      }

      if (inString) continue;

      if (char === "{") {
        depth++;
      } else if (char === "}") {
        depth--;
        if (depth === 0) {
          endIndex = j + 1;
          break;
        }
      }
    }

    if (endIndex > startIndex) {
      results.push({
        json: text.slice(startIndex, endIndex),
        endIndex,
      });
      i = endIndex;
    } else {
      break;
    }
  }

  return results;
}

function safeParseElement(json: string): ParsedElement | null {
  try {
    const value = JSON.parse(json) as unknown;
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const el = value as ParsedElement;
      if (typeof el.id === "string" && el.id.trim().length > 0) {
        return el;
      }
    }
    return null;
  } catch {
    return null;
  }
}

function keepPartialTagTail(text: string, tag: string): string {
  const max = Math.min(tag.length - 1, text.length);
  for (let n = max; n > 0; n--) {
    if (tag.startsWith(text.slice(text.length - n))) return text.slice(text.length - n);
  }
  return "";
}

function compactMainTail(text: string): string {
  const brace = text.indexOf("{");
  if (brace !== -1) return text.slice(brace);
  return keepPartialTagTail(text, THINKING_OPEN_TAG);
}

/**
 * Stateful O(n) streaming parser for LLM-generated Excalidraw element JSON.
 * Automatically ignores `<think>...</think>` blocks and buffers incomplete objects across chunks.
 */
export class ExcalidrawStreamParser {
  private buffer = "";
  private inThinking = false;

  push(chunk: string): ParsedElement[] {
    if (!chunk) return [];
    this.buffer += chunk;

    const elements: ParsedElement[] = [];

    for (;;) {
      if (this.inThinking) {
        const close = this.buffer.indexOf(THINKING_CLOSE_TAG);
        if (close === -1) {
          this.buffer = keepPartialTagTail(this.buffer, THINKING_CLOSE_TAG);
          break;
        }
        this.buffer = this.buffer.slice(close + THINKING_CLOSE_TAG.length);
        this.inThinking = false;
        continue;
      }

      const open = this.buffer.indexOf(THINKING_OPEN_TAG);
      const main = open === -1 ? this.buffer : this.buffer.slice(0, open);

      let consumed = 0;
      for (const { json, endIndex } of extractJsonObjects(main)) {
        const element = safeParseElement(json);
        if (element) elements.push(element);
        consumed = endIndex;
      }

      if (open !== -1) {
        this.buffer = this.buffer.slice(open + THINKING_OPEN_TAG.length);
        this.inThinking = true;
        continue;
      }

      this.buffer = compactMainTail(this.buffer.slice(consumed));
      break;
    }

    return elements;
  }
}

/**
 * Parse Excalidraw elements from any of:
 * 1. An existing `.excalidraw` JSON document (`{ type: "excalidraw", elements: [...] }`)
 * 2. A JSON array of element objects (`[ { id, type, ... }, ... ]`)
 * 3. Raw LLM output (JSON lines, fenced code blocks, prose with embedded JSON, `<think>` tags)
 */
export function parseExcalidrawInput(raw: string): ParsedElement[] {
  const trimmed = raw.trim();
  if (!trimmed) return [];

  // 1. Try direct JSON parse first (.excalidraw doc or JSON array)
  try {
    const parsed = JSON.parse(trimmed) as unknown;
    if (Array.isArray(parsed)) {
      return parsed.filter(
        (item): item is ParsedElement =>
          Boolean(item && typeof item === "object" && typeof (item as ParsedElement).id === "string"),
      );
    }
    if (parsed && typeof parsed === "object") {
      const doc = parsed as { elements?: unknown; id?: unknown };
      if (Array.isArray(doc.elements)) {
        return doc.elements.filter(
          (item): item is ParsedElement =>
            Boolean(item && typeof item === "object" && typeof (item as ParsedElement).id === "string"),
        );
      }
      if (typeof doc.id === "string") {
        return [doc as ParsedElement];
      }
    }
  } catch {
    // Fall through to streaming extractor
  }

  // 2. Fallback: extract objects from mixed / NDJSON / <think> text
  const { main } = parseThinkingContent(trimmed);
  const elements: ParsedElement[] = [];
  for (const { json } of extractJsonObjects(main)) {
    const el = safeParseElement(json);
    if (el) elements.push(el);
  }
  return elements;
}
