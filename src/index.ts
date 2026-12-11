export {
  buildExcalidrawDocument,
  mergeElementUpdates,
  normalizeElement,
  repairElements,
  validateExcalidraw,
  type BuildDocumentOptions,
  type ExcalidrawBoundElement,
  type ExcalidrawDocument,
  type ExcalidrawElement,
  type ValidationIssue,
  type ValidationResult,
} from "./builder.js";
export { GOUTU_URLS, PACKAGE_NAME, PACKAGE_VERSION } from "./constants.js";
export { handleMcpRequest, runMcpStdioServer, type JsonRpcRequest } from "./mcp.js";
export {
  ExcalidrawStreamParser,
  parseExcalidrawInput,
  parseThinkingContent,
  THINKING_CLOSE_TAG,
  THINKING_OPEN_TAG,
  type ParsedElement,
  type ParsedThinkingContent,
} from "./parser.js";
export {
  buildDiagramPrompt,
  EXCALIDRAW_SYSTEM_PROMPT,
  type BuildDiagramPromptOptions,
  type ElementSummary,
} from "./prompt.js";
export {
  buildGoutuDrawUrl,
  DIAGRAM_SKILLS,
  getSkillById,
  getSkillsByCategory,
  isSkillCategory,
  SKILL_CATEGORIES,
  SKILL_IDS,
  type DiagramSkill,
  type SkillCategory,
} from "./skills.js";
export { renderExcalidrawSvg, type RenderSvgOptions } from "./svg.js";
