import { GOUTU_URLS } from "./constants.js";

export type SkillCategory = "structure" | "flow" | "relation" | "analysis";

export interface DiagramSkill {
  id: string;
  name: string;
  englishName: string;
  category: SkillCategory;
  description: string;
  promptAddon: string;
  examplePrompts: string[];
  industries: string[];
  url: string;
}

export const SKILL_CATEGORIES: { id: SkillCategory; label: string; englishLabel: string }[] = [
  { id: "structure", label: "结构", englishLabel: "Structure" },
  { id: "flow", label: "流程", englishLabel: "Flow" },
  { id: "relation", label: "关系", englishLabel: "Relation" },
  { id: "analysis", label: "分析", englishLabel: "Analysis" },
];

export const DIAGRAM_SKILLS: DiagramSkill[] = [
  {
    id: "mindmap",
    name: "思维导图",
    englishName: "Mindmap",
    category: "structure",
    description: "以中心主题向外发散，适合头脑风暴、知识整理、主题拆解",
    promptAddon: `你正在绘制思维导图。中心主题用 ellipse 居中，4~6 个主分支放射状展开（不同色系）。
每主分支再延伸 2~3 个子节点；分支长度按层级递减，整体视觉均衡对称。
节点间用曲线或折线连接，主分支用粗线条，子分支用细线条。`,
    examplePrompts: [
      "画一个关于「项目管理」的思维导图",
      "画「前端技术栈」思维导图，包含框架、构建工具、状态管理、CSS方案等分支",
    ],
    industries: ["通用", "教育", "知识管理"],
    url: `${GOUTU_URLS.skills}/mindmap`,
  },
  {
    id: "flowchart",
    name: "流程图",
    englishName: "Flowchart",
    category: "flow",
    description: "表达线性或分支流程，适合业务流程、操作步骤、决策路径",
    promptAddon: `你正在绘制流程图。椭圆表开始/结束，矩形表步骤，菱形表判断分支。
布局：≤4步可自上而下或左到右；≥5步优先蛇形折返（第1行→，第2行←，第3行→）或按阶段用 dashed 分组框分区。
有分支时菱形向左右展开并标注条件；连接用折线 arrow，禁止所有节点排成单一直线。`,
    examplePrompts: [
      "画一个用户注册登录流程图",
      "画一个电商订单处理流程，从下单到发货完成",
    ],
    industries: ["通用", "互联网", "金融"],
    url: `${GOUTU_URLS.skills}/flowchart`,
  },
  {
    id: "sequence-diagram",
    name: "时序图",
    englishName: "Sequence Diagram",
    category: "flow",
    description: "展示多个参与者之间的交互顺序，适合系统调用链、通信协议",
    promptAddon: `你正在绘制时序图。参与者顶部横排，每人一条向下虚线（line, strokeStyle:"dashed"）作生命线。
消息用水平 arrow 按时间从上到下排列；关键消息旁用 text 标注；异步/返回用 strokeStyle:"dashed" 箭头区分。`,
    examplePrompts: [
      "画一个用户登录的时序图，涉及浏览器、服务端、数据库",
      "画微信支付的时序图，涉及用户、商户、微信支付平台",
    ],
    industries: ["通用", "互联网"],
    url: `${GOUTU_URLS.skills}/sequence-diagram`,
  },
  {
    id: "state-machine",
    name: "状态机图",
    englishName: "State Machine",
    category: "flow",
    description: "描述对象在不同状态间的流转，适合订单状态、任务生命周期",
    promptAddon: `绘制状态机图。圆角 rectangle 表状态，ellipse 表初始/终态。
多状态时用 2 行蛇形或环形布局（非单排直线）；arrow 旁 text 标注触发事件；终态/异常态用不同色系区分。`,
    examplePrompts: [
      "画一个订单状态机：待支付、已支付、发货中、已完成、已取消",
      "画一个任务状态流转图：待办、进行中、已完成、已归档",
    ],
    industries: ["通用", "电商"],
    url: `${GOUTU_URLS.skills}/state-machine`,
  },
  {
    id: "architecture",
    name: "架构图",
    englishName: "System Architecture",
    category: "structure",
    description: "展示系统分层与组件关系，适合技术架构、应用架构、部署架构",
    promptAddon: `你正在绘制架构图。自上而下分层，每层用浅色大 rectangle 分组框包裹并标注层名。
同层组件横向或 2~3 列网格排列（禁止全部排成一行）；折线 arrow 表示调用/数据流，关键链路旁 text 标注协议或动作。
不同层使用不同底色区分（如接入层蓝色系、业务层绿色系、数据层橙色系）。`,
    examplePrompts: [
      "画一个 Web 应用的三层架构图：前端、后端、数据库",
      "画一个微服务系统架构，包含网关、业务服务、基础设施",
    ],
    industries: ["通用", "互联网"],
    url: `${GOUTU_URLS.skills}/architecture`,
  },
  {
    id: "topology",
    name: "拓扑图",
    englishName: "Network Topology",
    category: "relation",
    description: "展示节点之间的网络连接关系，适合网络拓扑、服务拓扑、集群部署",
    promptAddon: `绘制拓扑图。核心节点居中或居上，周围节点按逻辑分组围绕分布。
同组节点用 dashed 分组框聚类；节点间用折线 arrow 连接并标注关系/协议。
避免节点全部排成单一直线，优先使用网格或放射状布局。`,
    examplePrompts: [
      "画一个 K8s 集群拓扑：Master节点、Worker节点、Pod、Service",
      "画一个公司网络拓扑：路由器、交换机、服务器、终端设备",
    ],
    industries: ["通用", "DevOps"],
    url: `${GOUTU_URLS.skills}/topology`,
  },
  {
    id: "er-diagram",
    name: "ER 图",
    englishName: "ER Diagram",
    category: "relation",
    description: "实体关系图，适合数据库建模、领域模型设计",
    promptAddon: `绘制 ER 图。矩形表示实体（标注实体名和关键属性），连线标注关系类型（1:1, 1:N, N:M）。
实体按业务域分组，相关实体就近放置；多实体时使用网格布局，避免连线交叉。
主键用下划线或粗体标注，外键用虚线连接到对应实体。`,
    examplePrompts: [
      "画一个电商系统ER图：用户、订单、商品、分类",
      "画一个博客系统ER图：用户、文章、评论、标签",
    ],
    industries: ["通用", "互联网"],
    url: `${GOUTU_URLS.skills}/er-diagram`,
  },
  {
    id: "data-flow",
    name: "数据流图",
    englishName: "Data Flow Diagram",
    category: "flow",
    description: "展示数据在系统间的流转路径，适合ETL、数据管道、信息流",
    promptAddon: `绘制数据流图。按阶段分区（如 采集→处理→存储→消费），每阶段用分组框包裹。
阶段内节点网格排列；折线 arrow 表示数据流向，旁注数据格式/协议；外部系统用 ellipse 区分。
数据转换节点用菱形或圆形标注。`,
    examplePrompts: [
      "画一个日志收集数据流：应用 → Kafka → Flink → ES → Kibana",
      "画一个用户行为数据流：埋点SDK → 数据采集 → 清洗 → 数仓 → BI报表",
    ],
    industries: ["通用", "大数据"],
    url: `${GOUTU_URLS.skills}/data-flow`,
  },
  {
    id: "org-chart",
    name: "组织结构图",
    englishName: "Org Chart",
    category: "structure",
    description: "树形层级结构，适合组织架构、目录结构、分类体系",
    promptAddon: `绘制组织结构图。树形自上而下，同层节点横向均匀分布（多分支时 2 行折返，非单排直线）。
矩形表节点，连线表层级关系；高层节点略大或深色，基层节点统一尺寸。
同级别节点保持对齐，层间距一致。`,
    examplePrompts: [
      "画一个公司组织架构图：CEO下设技术、产品、运营三个部门",
      "画一个项目目录结构图：src下分components、pages、utils等",
    ],
    industries: ["通用", "管理"],
    url: `${GOUTU_URLS.skills}/org-chart`,
  },
  {
    id: "timeline",
    name: "时间线",
    englishName: "Timeline",
    category: "flow",
    description: "按时间顺序排列事件，适合项目计划、版本迭代、历史回顾",
    promptAddon: `绘制时间线。横向或纵向一条主轴线，事件节点沿轴线均匀分布。
事件卡片交替排列在轴线两侧（避免全部同侧）；每个节点标注时间和事件描述。
用不同颜色区分阶段或类别；起止点用特殊标记（圆点或箭头）。`,
    examplePrompts: [
      "画一个项目开发时间线：需求分析→设计→开发→测试→上线",
      "画一个产品版本迭代时间线：v1.0 到 v3.0 的里程碑",
    ],
    industries: ["通用", "项目管理"],
    url: `${GOUTU_URLS.skills}/timeline`,
  },
  {
    id: "comparison",
    name: "对比图",
    englishName: "Comparison Chart",
    category: "analysis",
    description: "并列对比两个或多个方案，适合技术选型、方案比较、优劣分析",
    promptAddon: `绘制对比图。并列 2~4 列，每列一个方案，顶部标注方案名称。
每列内纵向排列对比维度卡片（特性、优点、缺点等），同维度卡片水平对齐。
用颜色区分优势（绿色系）和劣势（红色系）；可用分组框包裹每列。`,
    examplePrompts: [
      "画 React vs Vue vs Angular 的对比图",
      "画 MySQL vs PostgreSQL 的技术选型对比图",
    ],
    industries: ["通用", "技术"],
    url: `${GOUTU_URLS.skills}/comparison`,
  },
  {
    id: "quadrant",
    name: "象限图",
    englishName: "Quadrant Matrix",
    category: "analysis",
    description: "二维矩阵分类，适合优先级排序、SWOT分析、技术评估",
    promptAddon: `绘制象限图。画两条交叉的轴线将画布分为四个象限，轴线端点标注维度名。
每个象限用浅色背景区分并标注象限含义；项目用小矩形或圆形散布在对应象限内。
象限标签清晰，整体对称美观。`,
    examplePrompts: [
      "画一个任务优先级象限图：紧急/重要 四象限",
      "画一个技术选型象限图：横轴学习成本、纵轴生态成熟度",
    ],
    industries: ["通用", "管理", "产品"],
    url: `${GOUTU_URLS.skills}/quadrant`,
  },
];

export const SKILL_IDS = DIAGRAM_SKILLS.map((s) => s.id);

export function getSkillById(id: string): DiagramSkill | undefined {
  return DIAGRAM_SKILLS.find((s) => s.id === id);
}

export function getSkillsByCategory(category: SkillCategory): DiagramSkill[] {
  return DIAGRAM_SKILLS.filter((s) => s.category === category);
}

export function isSkillCategory(value: string): value is SkillCategory {
  return SKILL_CATEGORIES.some((c) => c.id === value);
}

export function buildGoutuDrawUrl(options: { skill?: string; prompt?: string; example?: string } = {}): string {
  const url = new URL(GOUTU_URLS.draw);
  if (options.skill) url.searchParams.set("skill", options.skill);
  if (options.prompt) url.searchParams.set("prompt", options.prompt);
  if (options.example) url.searchParams.set("example", options.example);
  return url.toString();
}
