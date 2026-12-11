# goutu-ai (构图AI Excalidraw CLI · Stdio MCP Server · Toolkit)

[![npm version](https://img.shields.io/npm/v/goutu-ai?style=flat-square&color=1971C2)](https://www.npmjs.com/package/goutu-ai)
[![Website](https://img.shields.io/badge/Website-draw.lzkz.top-2F9E44?style=flat-square)](https://draw.lzkz.top)
[![Online Editor](https://img.shields.io/badge/Online_Editor-GouTu_AI-6741D9?style=flat-square)](https://draw.lzkz.top/draw)
[![Agent Skills](https://img.shields.io/badge/Agent_Skills-co--pine%2Fgoutu--skills-F08C00?style=flat-square)](https://github.com/co-pine/goutu-skills)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg?style=flat-square)](LICENSE)

Zero-dependency CLI, stdio MCP server, and TypeScript toolkit for **[GouTu AI (构图AI)](https://draw.lzkz.top)** — build, validate, auto-repair, and preview hand-drawn **Excalidraw** technical diagrams (`.excalidraw` & `.svg`) across **12 curated diagram skills**, 100% offline with zero login required.

> **构图AI 官方命令行、本地 Stdio MCP Server 与 Excalidraw 工具库**。零运行时依赖，免登录即可离线使用：内置 12 套专业手绘图表技能提示词、LLM 流式 JSON 解析器（自动过滤 `<think>` 块）、双向文字绑定自动修复（`--fix`）、结构校验与轻量 SVG 预览导出；生成的 `.excalidraw` 文件可直接拖入 [构图AI 在线画布](https://draw.lzkz.top/draw) 继续手绘微调并无水印导出 PNG / SVG。

---

## Features (核心能力)

- **12 Curated Diagram Skills (`goutu skills` / `goutu prompt`)**: Built-in layout rules for `architecture`, `flowchart`, `sequence-diagram`, `mindmap`, `er-diagram`, `topology`, `state-machine`, `data-flow`, `org-chart`, `timeline`, `comparison`, and `quadrant`. Explore visual guides at [https://draw.lzkz.top/skills](https://draw.lzkz.top/skills).
- **LLM Stream Parser & `.excalidraw` Builder (`goutu build`)**: Converts raw LLM outputs (JSON lines, mixed prose, `<think>...</think>` reasoning blocks, or simplified element arrays) into valid Excalidraw v2 `.excalidraw` files with all required schema fields populated.
- **Auto-Repair & Linter (`goutu build --fix` / `goutu validate`)**: Automatically detects and fixes the #1 LLM Excalidraw bug — broken bidirectional `containerId` ↔ `boundElements` text bindings that make labels invisible — plus non-zero arrow origins (`points[0] !== [0, 0]`), stale connector dimensions, duplicate IDs, and monotonous single-line layouts.
- **Zero-Dependency SVG Preview (`goutu svg`)**: Quickly render `.excalidraw` files into standalone `.svg` previews for Markdown docs or CI checks.
- **Stdio MCP Server (`npx -y goutu-ai mcp`)**: Plug straight into Claude Code, Cursor, Codex, Windsurf, OpenClaw, Antigravity, or Claude Desktop with zero API keys or login.

---

## Quick Start (CLI)

Run directly via `npx` (zero runtime dependencies, Node >= 18):

```bash
# 1. List all 12 built-in diagram skills
npx -y goutu-ai skills

# 2. Get the Excalidraw system prompt + layout rules for a diagram type
npx -y goutu-ai prompt --skill architecture

# 3. Build & auto-repair raw element JSON into a valid .excalidraw file
npx -y goutu-ai build raw-elements.json --fix -o docs/architecture.excalidraw

# 4. Validate an existing .excalidraw file
npx -y goutu-ai validate docs/architecture.excalidraw

# 5. Export a lightweight standalone SVG preview
npx -y goutu-ai svg docs/architecture.excalidraw -o docs/architecture.svg

# 6. Generate a pre-filled online editor link for GouTu AI
npx -y goutu-ai link --skill sequence-diagram --prompt "画一个用户登录时序图"
```

Or install globally:

```bash
npm install -g goutu-ai
```

---

## Local Stdio MCP Server

Add `goutu-ai` to your MCP client (`claude_desktop_config.json`, Cursor MCP settings, Codex, etc.):

```json
{
  "mcpServers": {
    "goutu-ai": {
      "command": "npx",
      "args": ["-y", "goutu-ai", "mcp"]
    }
  }
}
```

### Exposed MCP Tools (All 100% Offline)

| Tool | Description |
| --- | --- |
| `list_diagram_skills` | List all 12 diagram skills (optionally filtered by category: `structure`, `flow`, `relation`, `analysis`). |
| `get_diagram_prompt` | Assemble the Excalidraw system prompt + layout rules for a specific skill. |
| `build_excalidraw_file` | Parse raw element JSON/streams, auto-fill Excalidraw v2 fields, and auto-repair bindings into a `.excalidraw` document. |
| `validate_excalidraw` | Check for duplicate IDs, broken text/container bindings, invalid arrow points, and straight-line layout issues. |
| `render_excalidraw_svg` | Render `.excalidraw` elements into a standalone SVG preview. |
| `get_goutu_draw_url` | Build a pre-filled `https://draw.lzkz.top/draw?skill=...&prompt=...` link for interactive editing. |

---

## TypeScript / Node.js SDK

```ts
import {
  buildDiagramPrompt,
  buildExcalidrawDocument,
  ExcalidrawStreamParser,
  renderExcalidrawSvg,
  validateExcalidraw,
} from "goutu-ai";

// 1. Assemble system prompt for an architecture diagram
const systemPrompt = buildDiagramPrompt({ skillId: "architecture" });

// 2. Incrementally parse streaming LLM output (ignores <think> blocks)
const parser = new ExcalidrawStreamParser();
const elements = parser.push(llmOutputChunk);

// 3. Build & auto-repair a valid .excalidraw v2 document
const { document, fixes, validation } = buildExcalidrawDocument(elements, { fix: true });

// 4. Optional standalone SVG preview
const svg = renderExcalidrawSvg(document);
```

---

## Agent Skills (Claude Code / Cursor / Codex / OpenClaw)

Install the companion Agent Skills pack (`goutu-excalidraw-diagram`, `goutu-architecture-diagram`, `goutu-flowchart-sequence`) in one command:

```bash
npx skills add co-pine/goutu-skills
```

Repository: [https://github.com/co-pine/goutu-skills](https://github.com/co-pine/goutu-skills)

---

## Links (构图AI 官方资源)

- **Official Website (构图AI 官网)**: [https://draw.lzkz.top](https://draw.lzkz.top)
- **Online AI Diagram Editor (在线画布)**: [https://draw.lzkz.top/draw](https://draw.lzkz.top/draw)
- **12 Diagram Skills (绘图技能库)**: [https://draw.lzkz.top/skills](https://draw.lzkz.top/skills)
- **Examples Gallery (行业示例模板)**: [https://draw.lzkz.top/examples](https://draw.lzkz.top/examples)
- **Technical Guides (技术图指南)**: [https://draw.lzkz.top/guides](https://draw.lzkz.top/guides)
- **Tool Comparisons (工具对比)**: [https://draw.lzkz.top/compare](https://draw.lzkz.top/compare)
- **Open-Source Web Editor (`ai-excalidraw`)**: [https://github.com/co-pine/ai-excalidraw](https://github.com/co-pine/ai-excalidraw)

## License

MIT — see [LICENSE](LICENSE).
