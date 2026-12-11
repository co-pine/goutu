import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  buildDiagramPrompt,
  buildExcalidrawDocument,
  buildGoutuDrawUrl,
  DIAGRAM_SKILLS,
  ExcalidrawStreamParser,
  handleMcpRequest,
  parseExcalidrawInput,
  renderExcalidrawSvg,
  validateExcalidraw,
} from "../dist/index.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const CLI_PATH = resolve(__dirname, "../dist/cli.js");

test("DIAGRAM_SKILLS contains all 12 curated skills with draw.lzkz.top URLs", () => {
  assert.equal(DIAGRAM_SKILLS.length, 12);
  for (const skill of DIAGRAM_SKILLS) {
    assert.ok(skill.url.startsWith("https://draw.lzkz.top/skills/"));
    assert.ok(skill.promptAddon.length > 20);
  }
});

test("buildDiagramPrompt combines system prompt with skill addon and canvas context", () => {
  const prompt = buildDiagramPrompt({
    skillId: "architecture",
    canvasElements: [{ id: "gw", type: "rectangle", text: "API Gateway", x: 100, y: 80, width: 160, height: 70 }],
  });
  assert.ok(prompt.includes("Excalidraw"));
  assert.ok(prompt.includes("架构图"));
  assert.ok(prompt.includes("API Gateway"));
});

test("ExcalidrawStreamParser ignores <think> blocks and parses chunked JSON", () => {
  const parser = new ExcalidrawStreamParser();
  const chunks = [
    '<think>{"id":"ignore-me","type":"rectangle","x":0,"y":0}',
    '</think>\n{"id":"b1","type":"rect',
    'angle","x":100,"y":100,"width":150,"height":70}\n{"id":"t1","type":"text","x":120,"y":120,"width":100,"height":25,"text":"Hello","containerId":"b1"}',
  ];
  const out = chunks.flatMap((c) => parser.push(c));
  assert.equal(out.length, 2);
  assert.equal(out[0].id, "b1");
  assert.equal(out[1].id, "t1");
});

test("buildExcalidrawDocument auto-repairs missing boundElements and non-zero arrow origin", () => {
  const raw = `
    {"id":"box-1","type":"rectangle","x":100,"y":100,"width":160,"height":70,"backgroundColor":"#a5d8ff"}
    {"id":"txt-1","type":"text","x":120,"y":122,"width":120,"height":25,"text":"Gateway","containerId":"box-1"}
    {"id":"arr-1","type":"arrow","x":260,"y":135,"width":0,"height":0,"points":[[10,0],[110,0]]}
  `;
  const parsed = parseExcalidrawInput(raw);
  const preCheck = validateExcalidraw(parsed);
  assert.equal(preCheck.valid, false);
  assert.ok(preCheck.errors.some((e) => e.code === "MISSING_BOUND_TEXT_REF"));
  assert.ok(preCheck.errors.some((e) => e.code === "NON_ZERO_ORIGIN_POINT"));

  const { document, fixes, validation } = buildExcalidrawDocument(parsed, { fix: true, seedBase: 42 });
  assert.equal(validation.valid, true);
  assert.equal(document.type, "excalidraw");
  assert.equal(document.version, 2);
  assert.equal(document.source, "https://draw.lzkz.top");
  assert.ok(fixes.length >= 2);
  const box = document.elements.find((e) => e.id === "box-1");
  assert.deepEqual(box?.boundElements, [{ type: "text", id: "txt-1" }]);
  const arr = document.elements.find((e) => e.id === "arr-1");
  assert.deepEqual(arr?.points, [[0, 0], [100, 0]]);
  assert.equal(arr?.x, 270);
  assert.equal(arr?.width, 100);
});

test("validateExcalidraw warns on 5+ shapes collapsed into a single straight line", () => {
  const linear = Array.from({ length: 5 }, (_, i) => ({
    id: `n-${i}`,
    type: "rectangle",
    x: i * 200,
    y: 100,
    width: 140,
    height: 70,
  }));
  const res = validateExcalidraw(linear);
  assert.equal(res.valid, true);
  assert.ok(res.warnings.some((w) => w.code === "STRAIGHT_LINE_LAYOUT"));
});

test("renderExcalidrawSvg produces valid standalone SVG with shapes, arrows, and text", () => {
  const { document } = buildExcalidrawDocument([
    { id: "a", type: "rectangle", x: 40, y: 40, width: 140, height: 70, backgroundColor: "#a5d8ff" },
    { id: "at", type: "text", x: 50, y: 60, width: 120, height: 25, text: "Client & Web", containerId: "a" },
    { id: "arr", type: "arrow", x: 180, y: 75, width: 80, height: 0, points: [[0, 0], [80, 0]], endArrowhead: "arrow" },
    { id: "b", type: "ellipse", x: 260, y: 40, width: 120, height: 70, backgroundColor: "#b2f2bb" },
  ]);
  const svg = renderExcalidrawSvg(document);
  assert.ok(svg.includes("<svg "));
  assert.ok(svg.includes("https://draw.lzkz.top"));
  assert.ok(svg.includes("Client &amp; Web"));
  assert.ok(svg.includes("<marker id="));
  assert.ok(svg.includes("<ellipse "));
});

test("MCP stdio handler responds to initialize, tools/list, and tools/call offline", async () => {
  const init = await handleMcpRequest({ jsonrpc: "2.0", id: 1, method: "initialize" });
  assert.equal(init.result.serverInfo.name, "goutu-ai");

  const list = await handleMcpRequest({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  const tools = list.result.tools;
  assert.equal(tools.length, 6);

  const call = await handleMcpRequest({
    jsonrpc: "2.0",
    id: 3,
    method: "tools/call",
    params: { name: "get_goutu_draw_url", arguments: { skill: "architecture", prompt: "微服务架构" } },
  });
  const text = call.result.content[0].text;
  assert.ok(text.includes("https://draw.lzkz.top/draw?skill=architecture"));
});

test("CLI commands skills, prompt, build, validate, svg, and link work end-to-end", () => {
  const skillsOut = execFileSync(process.execPath, [CLI_PATH, "skills", "--json"], { encoding: "utf8" });
  assert.equal(JSON.parse(skillsOut).length, 12);

  const linkOut = execFileSync(
    process.execPath,
    [CLI_PATH, "link", "--skill", "flowchart", "--prompt", "注册登录流程"],
    { encoding: "utf8" },
  ).trim();
  assert.equal(linkOut, buildGoutuDrawUrl({ skill: "flowchart", prompt: "注册登录流程" }));

  const sampleInput = JSON.stringify([
    { id: "s1", type: "rectangle", x: 80, y: 80, width: 150, height: 70, backgroundColor: "#a5d8ff" },
    { id: "t1", type: "text", x: 100, y: 100, width: 110, height: 25, text: "Start", containerId: "s1" },
  ]);
  const built = execFileSync(process.execPath, [CLI_PATH, "build"], {
    input: sampleInput,
    encoding: "utf8",
  });
  const doc = JSON.parse(built);
  assert.equal(doc.type, "excalidraw");
  assert.equal(doc.elements[0].boundElements[0].id, "t1");

  const validateOut = execFileSync(process.execPath, [CLI_PATH, "validate", "--json"], {
    input: built,
    encoding: "utf8",
  });
  assert.equal(JSON.parse(validateOut).valid, true);

  const svgOut = execFileSync(process.execPath, [CLI_PATH, "svg"], {
    input: built,
    encoding: "utf8",
  });
  assert.ok(svgOut.includes("<svg "));
});
