import { createInterface } from "node:readline";
import { buildExcalidrawDocument, validateExcalidraw } from "./builder.js";
import { GOUTU_URLS, PACKAGE_NAME, PACKAGE_VERSION } from "./constants.js";
import { parseExcalidrawInput } from "./parser.js";
import { buildDiagramPrompt } from "./prompt.js";
import {
  buildGoutuDrawUrl,
  DIAGRAM_SKILLS,
  getSkillById,
  getSkillsByCategory,
  isSkillCategory,
  SKILL_IDS,
} from "./skills.js";
import { renderExcalidrawSvg } from "./svg.js";

export interface JsonRpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

interface McpToolDef {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>;
}

const MCP_TOOLS: McpToolDef[] = [
  {
    name: "list_diagram_skills",
    description:
      "List all 12 curated GouTu AI (构图AI) hand-drawn Excalidraw diagram skills (architecture, flowchart, sequence-diagram, er-diagram, mindmap, topology, state-machine, data-flow, org-chart, timeline, comparison, quadrant) with example prompts and live guide links. Works 100% offline.",
    inputSchema: {
      type: "object",
      properties: {
        category: {
          type: "string",
          enum: ["structure", "flow", "relation", "analysis"],
          description: "Optional category filter.",
        },
      },
    },
  },
  {
    name: "get_diagram_prompt",
    description:
      "Assemble the GouTu AI Excalidraw system prompt combined with layout rules for a specific diagram skill. Use before generating raw Excalidraw element JSON.",
    inputSchema: {
      type: "object",
      properties: {
        skillId: {
          type: "string",
          enum: SKILL_IDS,
          description: "Optional diagram skill ID (e.g. architecture, flowchart, sequence-diagram).",
        },
      },
    },
  },
  {
    name: "build_excalidraw_file",
    description:
      "Parse simplified or raw LLM Excalidraw element JSON (JSON array, NDJSON stream, or text with <think> blocks), auto-fill required Excalidraw v2 fields, auto-repair broken bidirectional text/container bindings and arrow points, and output a valid .excalidraw JSON document.",
    inputSchema: {
      type: "object",
      properties: {
        input: {
          type: "string",
          description:
            "Raw Excalidraw elements JSON array, newline-delimited JSON objects, or existing .excalidraw JSON string.",
        },
        fix: {
          type: "boolean",
          description: "Auto-repair missing boundElements/containerId links and arrow origins (default: true).",
        },
        backgroundColor: {
          type: "string",
          description: "Canvas background hex color (default: #ffffff).",
        },
      },
      required: ["input"],
    },
  },
  {
    name: "validate_excalidraw",
    description:
      "Validate an Excalidraw JSON document or element stream for duplicate IDs, missing coordinates, broken bidirectional text bindings (containerId/boundElements), invalid arrow points, and overly linear layouts.",
    inputSchema: {
      type: "object",
      properties: {
        input: {
          type: "string",
          description: "Excalidraw JSON file content, JSON array, or raw element stream.",
        },
      },
      required: ["input"],
    },
  },
  {
    name: "render_excalidraw_svg",
    description:
      "Render an Excalidraw JSON document or raw element stream into a lightweight standalone SVG preview (zero dependencies, works offline). For Excalifont hand-drawn rendering and interactive editing, open in https://draw.lzkz.top/draw.",
    inputSchema: {
      type: "object",
      properties: {
        input: {
          type: "string",
          description: "Excalidraw JSON document or element list.",
        },
        padding: {
          type: "number",
          description: "Padding around diagram in px (default: 32).",
        },
        backgroundColor: {
          type: "string",
          description: "SVG background color (default: #ffffff).",
        },
      },
      required: ["input"],
    },
  },
  {
    name: "get_goutu_draw_url",
    description:
      "Generate a pre-filled GouTu AI (构图AI) online editor URL (https://draw.lzkz.top/draw) with optional skill and prompt query parameters for interactive editing and watermark-free PNG/SVG export.",
    inputSchema: {
      type: "object",
      properties: {
        skill: {
          type: "string",
          enum: SKILL_IDS,
          description: "Diagram skill ID to pre-select.",
        },
        prompt: {
          type: "string",
          description: "Natural-language diagram prompt to pre-fill.",
        },
      },
    },
  },
];

function toolSuccess(data: unknown) {
  return {
    content: [
      {
        type: "text",
        text: typeof data === "string" ? data : JSON.stringify(data, null, 2),
      },
    ],
  };
}

function toolError(message: string) {
  return {
    isError: true,
    content: [{ type: "text", text: message }],
  };
}

export async function handleMcpRequest(req: JsonRpcRequest): Promise<Record<string, unknown> | null> {
  const id = req.id ?? null;
  const method = req.method ?? "";

  if (method === "notifications/initialized" || method === "notifications/cancelled") {
    return null;
  }

  if (method === "initialize") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2025-03-26",
        capabilities: { tools: {} },
        serverInfo: {
          name: PACKAGE_NAME,
          version: PACKAGE_VERSION,
        },
      },
    };
  }

  if (method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }

  if (method === "tools/list") {
    return {
      jsonrpc: "2.0",
      id,
      result: { tools: MCP_TOOLS },
    };
  }

  if (method === "tools/call") {
    const params = req.params ?? {};
    const name = typeof params.name === "string" ? params.name : "";
    const args = (params.arguments as Record<string, unknown> | undefined) ?? {};

    try {
      if (name === "list_diagram_skills") {
        const category = typeof args.category === "string" ? args.category : undefined;
        let skills = DIAGRAM_SKILLS;
        if (category !== undefined) {
          if (!isSkillCategory(category)) {
            return {
              jsonrpc: "2.0",
              id,
              result: toolError(`Unknown category "${category}". Use structure, flow, relation, or analysis.`),
            };
          }
          skills = getSkillsByCategory(category);
        }
        return {
          jsonrpc: "2.0",
          id,
          result: toolSuccess({
            count: skills.length,
            onlineEditor: GOUTU_URLS.draw,
            skills: skills.map((s) => ({
              id: s.id,
              name: s.name,
              englishName: s.englishName,
              category: s.category,
              description: s.description,
              examplePrompts: s.examplePrompts,
              url: s.url,
            })),
          }),
        };
      }

      if (name === "get_diagram_prompt") {
        const skillId = typeof args.skillId === "string" ? args.skillId : undefined;
        if (skillId && !getSkillById(skillId)) {
          return {
            jsonrpc: "2.0",
            id,
            result: toolError(`Unknown skillId "${skillId}". Available: ${SKILL_IDS.join(", ")}`),
          };
        }
        const prompt = buildDiagramPrompt({ skillId });
        return {
          jsonrpc: "2.0",
          id,
          result: toolSuccess({
            skillId: skillId ?? null,
            prompt,
            onlineEditor: buildGoutuDrawUrl({ skill: skillId }),
          }),
        };
      }

      if (name === "build_excalidraw_file") {
        const raw = typeof args.input === "string" ? args.input : "";
        const fix = args.fix !== false;
        const backgroundColor =
          typeof args.backgroundColor === "string" ? args.backgroundColor : "#ffffff";
        const parsed = parseExcalidrawInput(raw);
        if (parsed.length === 0) {
          return {
            jsonrpc: "2.0",
            id,
            result: toolError("No valid Excalidraw element JSON objects found in input."),
          };
        }
        const { document, fixes, validation } = buildExcalidrawDocument(parsed, {
          fix,
          backgroundColor,
        });
        return {
          jsonrpc: "2.0",
          id,
          result: toolSuccess({
            valid: validation.valid,
            stats: validation.stats,
            fixes,
            errors: validation.errors,
            warnings: validation.warnings,
            onlineEditor: GOUTU_URLS.draw,
            excalidraw: document,
          }),
        };
      }

      if (name === "validate_excalidraw") {
        const raw = typeof args.input === "string" ? args.input : "";
        const parsed = parseExcalidrawInput(raw);
        const result = validateExcalidraw(parsed);
        return {
          jsonrpc: "2.0",
          id,
          result: toolSuccess({
            ...result,
            docsUrl: GOUTU_URLS.skills,
          }),
        };
      }

      if (name === "render_excalidraw_svg") {
        const raw = typeof args.input === "string" ? args.input : "";
        const parsed = parseExcalidrawInput(raw);
        if (parsed.length === 0) {
          return {
            jsonrpc: "2.0",
            id,
            result: toolError("No valid Excalidraw elements found in input."),
          };
        }
        const { document } = buildExcalidrawDocument(parsed, { fix: true });
        const svg = renderExcalidrawSvg(document, {
          padding: typeof args.padding === "number" ? args.padding : 32,
          backgroundColor:
            typeof args.backgroundColor === "string" ? args.backgroundColor : "#ffffff",
        });
        return {
          jsonrpc: "2.0",
          id,
          result: toolSuccess(svg),
        };
      }

      if (name === "get_goutu_draw_url") {
        const skill = typeof args.skill === "string" ? args.skill : undefined;
        const prompt = typeof args.prompt === "string" ? args.prompt : undefined;
        return {
          jsonrpc: "2.0",
          id,
          result: toolSuccess({
            url: buildGoutuDrawUrl({ skill, prompt }),
            website: GOUTU_URLS.home,
            examples: GOUTU_URLS.examples,
            guides: GOUTU_URLS.guides,
          }),
        };
      }

      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32601, message: `Unknown tool: ${name}` },
      };
    } catch (err) {
      return {
        jsonrpc: "2.0",
        id,
        result: toolError(err instanceof Error ? err.message : String(err)),
      };
    }
  }

  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: ${method}` },
  };
}

export function runMcpStdioServer(): void {
  const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
  rl.on("line", async (line) => {
    const trimmed = line.trim();
    if (!trimmed) return;
    let req: JsonRpcRequest;
    try {
      req = JSON.parse(trimmed) as JsonRpcRequest;
    } catch {
      process.stdout.write(
        `${JSON.stringify({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } })}\n`,
      );
      return;
    }
    const res = await handleMcpRequest(req);
    if (res) {
      process.stdout.write(`${JSON.stringify(res)}\n`);
    }
  });
}
