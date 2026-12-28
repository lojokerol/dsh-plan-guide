# 计划引导（@local/dsh-plan-guide）

面向 DeepSeek Harness 的插件（Host 规则 + 轻量客户端设置页）。它通过系统提示引导计划模式的质量，不改变任何预设配置，也不改变工具权限。

![计划引导功能预览：从提问、规划到执行确认](docs/preview.svg)

## 功能

- **计划模式多提问**：对需求、范围、优先级、验收标准、技术取舍等存在多种合理解释时，先用 `ask_user_question` 问用户，不编造假设；提交前做未决问题自检。
- **计划开头固定「一句话 + 待办清单」**：每份计划最前面先写标题，再用一句话说明「这个计划要做什么」，紧跟一个 `- [ ]` 勾选框待办清单；每项一行、动词开头、约 20 字以内，按需 3–7 条，清晰简短直观。清单条目就是获批后 Timeline 树里的子任务，一一对应。
- **正文仍按任务动态展开**：待办清单之后的正文不套固定模板、不设固定章节数量或固定顺序，根据任务性质、复杂度和读者自行组织。用简体中文、说人话，让读者一眼看懂要做什么、怎么做、如何判断做完，以及还有哪些不确定或风险；不硬凑空章节。
- **规划期间用 Timeline 预览步骤**：每轮规划或修订新建一棵树，任务保持 `pending`；旧树未完成项标为 `retired`；不执行任务、不创建 goal。
- **获批后执行**：先 `get_goal()`，没有目标再 `create_goal`，已有则沿用；`create_goal` 失败时说明原因并继续执行，提示用户可发消息后补登记；沿用最新规划树推进任务；全部验收后 `update_goal` 标记完成。
- **全预设生效**：常驻规则不依赖预设配置，对当前及以后新增的预设都生效；但只在计划模式及其获批后的执行阶段触发。
- **设置页可查看与修改**：在“插件 → 计划引导 → 设置”里可直接查看、编辑四段引导文案（常驻规则、计划模式规则、激活状态提示、未激活状态提示），按“行为规则 / 状态提示”分组为可折叠卡片；支持总开关、保存、单字段恢复默认与全部恢复默认；修改保存后立即生效，无需重启插件。
- **统一的视觉语言**：插件图标、16:9 功能预览图与设置页共用同一套深蓝紫渐变与青色高光；设置页的深色状态卡适配明暗主题，自定义样式全部限定在 `.dsh-pg` 作用域内并随组件卸载移除。

## 详细说明

> 以下中文与英文详细说明即原插件详情页（概述）的正文。概述页现在只展示一张功能预览图，详细文字统一保留在这里。

### 中文

#### 这个插件做什么

计划引导让 DSH 的计划模式更“会问、会写、会跟踪”：

1. **多提问**：遇到需求、范围、优先级、验收标准、交互方式或技术取舍上的不确定点，先用 `ask_user_question` 向用户提具体问题；能只读查清的先查清，带着选项和取舍来问，不编造假设。提交计划前再做一次未决问题自检。
2. **开头先给一句话说明与待办清单，正文再按任务展开**：每份计划最前面固定三样、顺序不变——一级标题、以「这个计划要做什么：」开头的一句话说明、以及「待办项」勾选框清单（`- [ ] 动词开头的短句`，每项一行、约 20 字以内，按需 3–7 条）。清单条目与 Timeline 树里的子任务一一对应，措辞尽量一致、顺序相同。清单之后的正文不套固定模板、不设固定章节数量或顺序，根据任务性质、复杂度和读者自行决定怎么组织：简单的任务可以很短，复杂的任务再把关键细节展开。用简体中文、说人话，让读者一眼看懂要做什么、怎么做、如何判断做完或做好，以及还有哪些不确定或风险；可自由使用标题、分段、列表、表格或图示帮助理解，不硬凑空章节，也不堆术语和套话。
3. **规划期间用 Timeline 预览步骤**：每轮规划或每次修订新建一棵 Timeline 树，任务都保持 `pending`，只用来预览建议步骤，不执行；旧树未完成的任务标为 `retired`。
4. **只用 `exit_plan_mode` 提交审批**：计划必须通过审批工具提交；用户口头同意或说“开始执行”不算批准。被退回则继续提问、修订并重新提交。
5. **获批后登记 Goal 并推进任务**：批准后先 `get_goal()`，没有目标再 `create_goal`，已有同一目标则沿用；`create_goal` 失败时说明原因、继续按计划执行并提示用户可发消息后补登记；沿用最新规划树，用 `timeline_pull` 推进任务，全部验收后再用 `update_goal` 标记完成。

#### 设置页

在“插件 → 计划引导 → 设置”中可以查看并修改四段引导文案：常驻规则、计划模式规则、激活状态提示、未激活状态提示。它们分成“行为规则”和“状态提示”两组，卡片可展开编辑、折叠预览，有未保存修改的字段会自动保持展开并高亮。也可以关闭总开关（关闭后不注入常驻规则，也不改写计划模式提示）。保存后立即生效，无需重启插件；每个字段支持“恢复默认”，也可“全部恢复默认”。

#### 适用范围

- 适用于所有会话预设，包括以后新增的预设；不需要逐个改预设配置。
- 只在当前会话处于计划模式，以及该计划获批后的执行阶段触发。非计划模式会话不要求创建 goal 或 Timeline。

#### 工作原理

- 注册一个全局常驻系统提示段 `plan-guide:always`，说明计划模式要求与获批后的执行规则。
- 监听系统提示组装过程：计划模式激活时，把 DSH 原本的英文 `plan:policy` 与 `plan:status` 替换为简体中文规则与状态；退出计划模式后撤下计划专用规则，避免旧规则残留。
- 五段配置均为实时（volatile）字段：在设置页保存后立即作用于后续系统提示的组装。
- 不改工具权限、不改审批逻辑、不改预设配置。

#### 局限与注意事项

- 本插件通过提示词引导行为，不是硬性的权限拦截；是否遵守取决于模型。
- Timeline 与 Goal 指引依赖对应工具可用；不可用时模型应说明情况。
- 检测依赖 DSH 计划模式的状态文案；DSH 升级若修改文案，插件可能需要适配。
- 若其他插件完全接管系统提示，可能绕过本插件。

### English

#### What this plugin does

Plan Guide makes DSH Plan mode ask better, write consistently, and track the work:

1. **Ask first**: when requirements, scope, priorities, acceptance criteria, interactions, or technical trade-offs have more than one reasonable reading, ask the user specific questions with `ask_user_question`; investigate read-only first and bring options and trade-offs instead of inventing assumptions. Do a final open-questions check before submitting.
2. **A fixed opening (one-line summary + todo checklist), then a task-shaped body**: every plan opens with the same three things in order — an H1 title, a one-sentence summary beginning with "这个计划要做什么：", and a "待办项" checkbox checklist (`- [ ]` + a verb-first phrase, one per line, about 20 characters or fewer, 3–7 items as needed). Checklist items map one-to-one to the subtasks of the Timeline tree, with matching wording and order. After the checklist, the body has no fixed template, chapter count, or chapter order: decide the structure from the task's nature, complexity, and reader — a simple task can be short, while a complex one expands the key details. Written in Simplified Chinese and in plain language so readers can quickly see what will be done, how, how completion or success is judged, and what remains uncertain or risky. Headings, paragraphs, lists, tables, or diagrams are all fine; do not pad empty sections or pile on jargon and boilerplate.
3. **Timeline preview while planning**: every planning round or revision starts a new Timeline tree whose tasks stay `pending` as a preview of suggested steps; unfinished tasks of older trees are retired.
4. **Submit only via `exit_plan_mode`**: verbal agreement or "start" is not approval. If the plan is sent back, keep asking, revise, and resubmit.
5. **After approval**: call `get_goal()` first, then `create_goal` when no goal exists (otherwise reuse it); if `create_goal` is rejected, explain the concrete reason, continue with the approved plan, and tell the user they can send a message to register the goal later. Continue the latest Timeline tree, advance with `timeline_pull`, and mark the goal complete after verification.

#### Settings page

Under Plugins → Plan Guide → Settings you can view and edit four guidance texts: always-on rules, Plan mode rules, active status notice, and inactive status notice. They are grouped into "Behavior rules" and "Status notices"; each card can be expanded to edit or collapsed for a preview, and fields with unsaved edits stay expanded and highlighted automatically. You can also turn off the master switch (when off, no always-on rules are injected and Plan mode prompts are left untouched). Saved changes take effect immediately without restarting the plugin; each field can be restored to its default, and all fields can be restored at once.

#### Scope

- Applies to every preset, including presets added later, without editing preset configurations.
- Only triggers in Plan mode and the execution phase of an approved plan.

#### How it works

- Registers a global always-on system prompt section `plan-guide:always`.
- Hooks prompt assembly: while Plan mode is active it replaces the English `plan:policy` / `plan:status` sections with Simplified Chinese rules and status; after leaving Plan mode the plan-only rules are withdrawn.
- All five configuration fields are volatile: changes saved on the settings page immediately affect subsequent system prompt assembly.
- Does not change tool permissions, approvals, or preset configuration.

#### Limitations

- This is prompt-level guidance, not a hard permission boundary; compliance depends on the model.
- Goal and Timeline guidance rely on those tools being available.
- Detection depends on DSH Plan mode's status text and section names, which may change in future DSH versions.
- Another plugin that fully replaces the system prompt may bypass this plugin.

## 实现方式

- `ctx.systemPrompt.section` 注册全局常驻段 `plan-guide:always`（order 510）。
- `system-prompt/assemble` waterfall 拦截组装结果：当 `plan:status` 原文表明计划模式激活时，把 `plan:policy` 与 `plan:status` 替换为中文规则与状态；退出计划模式后撤下 `plan:policy`（置空），状态改为中文未激活文案。
- 不改预设配置、不覆盖工具、不引入第三方依赖。
- Host 通过 `Config` 暴露 `enabled`、`alwaysRules`、`planPolicy`、`activeStatus`、`inactiveStatus` 五个 volatile 字段，并调用 `settings.configure({ auto: false })` 声明使用自绘设置页；客户端在插件详情的“设置”页注册 `plugins.bundle.config` 插槽，通过 `configForms` 读写这些字段。

## 局限

- 本插件是提示词层面的引导，不是硬性权限拦截。模型若不遵循，插件不会阻止其调用工具；如需强制约束，需要另外扩展工具审批或沙箱策略。
- 依赖 DSH 系统提示中 `plan:policy` / `plan:status` 段的名称与英文状态原文用于检测；DSH 升级若更改这些文案，需要同步适配。
- 若其他插件通过 `complete` 段落完全接管系统提示，或覆盖同名段落，可能绕过本插件；本插件已使用 `prepend` 注册 waterfall 监听，尽量最后改写。
- 仅在 `@deepseek-ai/dsh-timeline` 与 `@deepseek-ai/dsh-tool-goal` 可用时，Timeline 与 Goal 相关指引才能真正执行；否则模型会说明不可用。

## 文件

- `index.js`：插件入口（注册常驻段与 waterfall）。
- `client.js`：插件详情“设置”页的配置编辑面板（深色科技视觉，自定义样式限定在 `.dsh-pg` 作用域）。
- `guidance.js`：全部中文提示文案。
- `cordis.patch.yml`：bundle 插入一个 Host 行 `plan-guide`。
- `icon.svg`：插件图标（36×36 透明底矢量，蓝到青的向上计划路径）。
- `locale/zh.json`、`locale/en.json`：插件清单展示文案。
- `docs/preview.svg`：16:9 无文字功能预览图（提问 → 规划 → 确认），自包含纯矢量。
- `docs/DETAIL.zh.md`、`docs/DETAIL.en.md`：插件详情页概述，各自只有一行图片引用。
- `test/plugin.test.js`：针对提示段注册与 waterfall 替换逻辑的单元测试。
- `test/artwork.test.js`：校验图标与预览图的尺寸、无文字、自包含与体积，以及概述单图、样式作用域和版本清单约定。

## 校验

```powershell
node --check index.js
node --check client.js
node --check guidance.js
node --test
```

`npm test` 等价于 `node --test`，会同时运行提示段逻辑测试与图形资源约定测试。

## 安装

通过 DSH 插件管理的 bundle 安装入口选择本项目目录，或让 `plugin_manager` 使用 `install_bundle`，目标为本目录 `@local/dsh-plan-guide`。
