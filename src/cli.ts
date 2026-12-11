#!/usr/bin/env node
import { readFileSync, writeFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { buildExcalidrawDocument, validateExcalidraw } from "./builder.js";
import { GOUTU_URLS, PACKAGE_VERSION } from "./constants.js";
import { runMcpStdioServer } from "./mcp.js";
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

function readInput(filePath?: string): string {
  if (filePath && filePath !== "-") {
    return readFileSync(filePath, "utf8");
  }
  if (!process.stdin.isTTY) {
    return readFileSync(0, "utf8");
  }
  throw new Error(
    "请提供输入文件路径，或通过标准输入传入内容（例如 cat elements.json | goutu build -o out.excalidraw）。",
  );
}

function printHelp(): void {
  process.stdout.write(`goutu-ai v${PACKAGE_VERSION} — 构图AI (GouTu AI) Excalidraw CLI / MCP 工具包
官网: ${GOUTU_URLS.home}
在线 AI 画布: ${GOUTU_URLS.draw}
12 种绘图技能: ${GOUTU_URLS.skills}
行业示例库: ${GOUTU_URLS.examples}

用法:
  goutu <command> [options]

命令 (全部支持 100% 离线免登录运行):
  skills                    列出全部 12 种构图AI 专业绘图技能
    --category <cat>        按分类筛选: structure | flow | relation | analysis
    --json                  输出 JSON 格式

  prompt                    输出 Excalidraw 绘图系统提示词（可拼装指定技能规则）
    --skill <id>            指定绘图技能 ID（如 architecture、flowchart、sequence-diagram）
    --json                  输出 JSON 格式

  build [file]              解析元素 JSON / LLM 流式输出，生成标准 .excalidraw 文件
    --fix                   自动修复双向文字绑定（containerId/boundElements）与箭头起点（默认开启）
    --no-fix                关闭自动修复
    --bg <color>            画布背景色（默认 #ffffff）
    -o, --out <file>        输出 .excalidraw 到文件

  validate [file]           校验 .excalidraw 或元素 JSON 的绑定、几何与布局规范
    --json                  输出 JSON 结构

  svg [file]                将 .excalidraw 或元素 JSON 渲染为轻量级独立 SVG 预览图
    --padding <px>          画布四周留白像素（默认 32）
    --bg <color>            背景色（默认 #ffffff）
    -o, --out <file>        输出 SVG 到文件

  link                      生成预填技能与提示词的构图AI 在线画布链接
    --skill <id>            预选绘图技能 ID
    --prompt <text>         预填自然语言提示词

  mcp                       启动本地 Stdio MCP Server（供 Claude Code / Cursor / Codex 等接入）

示例:
  npx -y goutu-ai skills
  npx -y goutu-ai prompt --skill architecture
  npx -y goutu-ai build raw-elements.json --fix -o arch.excalidraw
  npx -y goutu-ai validate arch.excalidraw
  npx -y goutu-ai svg arch.excalidraw -o arch.svg
  npx -y goutu-ai link --skill sequence-diagram --prompt "画一个用户登录时序图"
`);
}

function main(): void {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    strict: false,
    options: {
      help: { type: "boolean", short: "h" },
      version: { type: "boolean", short: "v" },
      json: { type: "boolean", default: false },
      category: { type: "string" },
      skill: { type: "string" },
      prompt: { type: "string" },
      fix: { type: "boolean" },
      "no-fix": { type: "boolean" },
      bg: { type: "string" },
      padding: { type: "string" },
      out: { type: "string", short: "o" },
    },
  });

  if (values.version) {
    process.stdout.write(`${PACKAGE_VERSION}\n`);
    return;
  }

  const cmd = positionals[0];
  if (!cmd || cmd === "help" || values.help) {
    printHelp();
    return;
  }

  if (cmd === "mcp") {
    runMcpStdioServer();
    return;
  }

  if (cmd === "skills") {
    const cat = typeof values.category === "string" ? values.category : undefined;
    let list = DIAGRAM_SKILLS;
    if (cat !== undefined) {
      if (!isSkillCategory(cat)) {
        throw new Error(`未知分类 "${cat}"，可选: structure, flow, relation, analysis`);
      }
      list = getSkillsByCategory(cat);
    }
    if (values.json) {
      process.stdout.write(`${JSON.stringify(list, null, 2)}\n`);
      return;
    }
    const lines = [
      `构图AI (GouTu AI) 内置 ${list.length} 种手绘图表技能 (${GOUTU_URLS.skills}):`,
      "",
      ...list.map(
        (s) =>
          `  ${s.id.padEnd(18)} ${s.name} (${s.englishName}) [${s.category}]\n` +
          `                     ${s.description}\n` +
          `                     ${s.url}`,
      ),
    ];
    process.stdout.write(`${lines.join("\n")}\n`);
    return;
  }

  if (cmd === "prompt") {
    const skillId = typeof values.skill === "string" ? values.skill : undefined;
    if (skillId && !getSkillById(skillId)) {
      throw new Error(`未知技能 "${skillId}"，可选: ${SKILL_IDS.join(", ")}`);
    }
    const prompt = buildDiagramPrompt({ skillId });
    if (values.json) {
      process.stdout.write(
        `${JSON.stringify({ skillId: skillId ?? null, prompt, onlineEditor: buildGoutuDrawUrl({ skill: skillId }) }, null, 2)}\n`,
      );
      return;
    }
    process.stdout.write(`${prompt}\n`);
    return;
  }

  if (cmd === "build") {
    const raw = readInput(positionals[1]);
    const parsed = parseExcalidrawInput(raw);
    if (parsed.length === 0) {
      throw new Error("未从输入中解析出任何 Excalidraw 元素 JSON。");
    }
    const fix = values["no-fix"] ? false : true;
    const bg = typeof values.bg === "string" ? values.bg : "#ffffff";
    const { document, fixes, validation } = buildExcalidrawDocument(parsed, {
      fix,
      backgroundColor: bg,
    });
    const output = `${JSON.stringify(document, null, 2)}\n`;
    if (typeof values.out === "string" && values.out) {
      writeFileSync(values.out, output, "utf8");
      process.stderr.write(
        `已生成 ${values.out}（${validation.stats.total} 个元素：${validation.stats.shapes} 形状 / ${validation.stats.texts} 文本 / ${validation.stats.connectors} 连线；自动修复 ${fixes.length} 项）\n` +
          `在线继续手绘编辑与无水印导出: ${GOUTU_URLS.draw}\n`,
      );
    } else {
      process.stdout.write(output);
    }
    return;
  }

  if (cmd === "validate") {
    const raw = readInput(positionals[1]);
    const parsed = parseExcalidrawInput(raw);
    const result = validateExcalidraw(parsed);
    if (values.json) {
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    } else {
      const status = result.valid ? "PASS" : "FAIL";
      process.stdout.write(
        `[${status}] 共 ${result.stats.total} 个元素（${result.stats.shapes} 形状 / ${result.stats.texts} 文本 / ${result.stats.connectors} 连线）\n`,
      );
      for (const e of result.errors) {
        process.stdout.write(`  ERROR   [${e.code}] ${e.message}\n`);
      }
      for (const w of result.warnings) {
        process.stdout.write(`  WARNING [${w.code}] ${w.message}\n`);
      }
    }
    if (!result.valid) {
      process.exitCode = 1;
    }
    return;
  }

  if (cmd === "svg") {
    const raw = readInput(positionals[1]);
    const parsed = parseExcalidrawInput(raw);
    if (parsed.length === 0) {
      throw new Error("未从输入中解析出任何 Excalidraw 元素。");
    }
    const { document } = buildExcalidrawDocument(parsed, { fix: true });
    const padding = typeof values.padding === "string" ? Number(values.padding) : 32;
    const bg = typeof values.bg === "string" ? values.bg : "#ffffff";
    const svg = `${renderExcalidrawSvg(document, {
      padding: Number.isFinite(padding) ? padding : 32,
      backgroundColor: bg,
    })}\n`;
    if (typeof values.out === "string" && values.out) {
      writeFileSync(values.out, svg, "utf8");
      process.stderr.write(
        `已导出 SVG 预览图 ${values.out}（如需 Excalifont 手绘字体与交互微调，可拖入 ${GOUTU_URLS.draw}）\n`,
      );
    } else {
      process.stdout.write(svg);
    }
    return;
  }

  if (cmd === "link") {
    const skill = typeof values.skill === "string" ? values.skill : undefined;
    if (skill && !getSkillById(skill)) {
      throw new Error(`未知技能 "${skill}"，可选: ${SKILL_IDS.join(", ")}`);
    }
    const prompt = typeof values.prompt === "string" ? values.prompt : undefined;
    const url = buildGoutuDrawUrl({ skill, prompt });
    if (values.json) {
      process.stdout.write(`${JSON.stringify({ url, skill: skill ?? null, prompt: prompt ?? null }, null, 2)}\n`);
    } else {
      process.stdout.write(`${url}\n`);
    }
    return;
  }

  throw new Error(`未知命令: ${cmd}（运行 goutu --help 查看全部命令）`);
}

try {
  main();
} catch (err) {
  process.stderr.write(`Error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
}
