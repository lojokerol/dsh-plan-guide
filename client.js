/**
 * 计划引导客户端：在插件详情的「设置」页提供引导文案的查看与编辑面板。
 *
 * 面板通过 DSH 的 configForms 服务读取/写入 Host 端 volatile 配置字段，
 * 保存后立即影响后续系统提示的组装。此文件不依赖构建工具，由 DSH 直接加载。
 *
 * 0.6.0 起采用「深色科技 · 渐变高光」视觉：顶部深色状态卡、渐变开关、
 * 分组折叠卡片、聚焦光晕编辑器与吸底操作栏。所有自定义样式都限定在
 * `.dsh-pg` 作用域内，并随组件卸载一并移除。
 */
window.__ModuleLoader__.load({
  id: '@local/dsh-plan-guide',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useState, useEffect, useRef } = React

    const NS = 'planGuide'
    // settings.describe() 以条目 options.id（行 id）为命名空间，而不是 include: 前缀的入口 id。
    const ENTRY_ID = 'plan-guide'
    const PACKAGE_NAME = '@local/dsh-plan-guide'

    const TEXT_FIELDS = [
      { name: 'alwaysRules', labelKey: 'fieldAlwaysLabel', hintKey: 'fieldAlwaysHint', minRows: 8, maxRows: 22 },
      { name: 'planPolicy', labelKey: 'fieldPolicyLabel', hintKey: 'fieldPolicyHint', minRows: 10, maxRows: 26 },
      { name: 'activeStatus', labelKey: 'fieldActiveStatusLabel', hintKey: 'fieldActiveStatusHint', minRows: 2, maxRows: 6 },
      { name: 'inactiveStatus', labelKey: 'fieldInactiveStatusLabel', hintKey: 'fieldInactiveStatusHint', minRows: 2, maxRows: 6 },
    ]
    const FIELD_NAMES = ['enabled', ...TEXT_FIELDS.map(field => field.name)]
    const GROUPS = [
      { key: 'groupRules', fields: TEXT_FIELDS.slice(0, 2) },
      { key: 'groupStatus', fields: TEXT_FIELDS.slice(2) },
    ]

    const ZH = {
      title: '计划引导设置',
      intro: '在这里查看并调整计划模式的行为规则、计划写法和状态提示。保存后立即生效，无需重启插件。',
      eyebrow: 'PLAN GUIDE',
      groupRules: '行为规则',
      groupStatus: '状态提示',
      expand: '展开编辑',
      collapse: '收起',
      fieldDirty: '此字段有未保存的修改',
      empty: '暂无内容',
      enabledLabel: '启用计划引导',
      enabledHint: '关闭后不注入常驻规则，也不改写计划模式提示；下方文案会保留，重新启用即可恢复。',
      enabledOn: '已启用',
      enabledOff: '已停用',
      disabledNote: '计划引导当前已停用：不会向任何会话注入或替换提示词。',
      loading: '正在读取配置…',
      loadingHint: '若长时间没有内容，请确认「计划引导」插件已启用，然后重新打开此页面。',
      unavailable: '配置服务未就绪，暂时无法读取或修改。请确认 DSH 设置服务正常后重试。',
      readonly: '当前配置由更高层管理，无法在这里修改。',
      fieldAlwaysLabel: '常驻规则（所有预设通用）',
      fieldAlwaysHint: '所有预设共享；只在计划模式及计划获批后的执行阶段生效。',
      fieldPolicyLabel: '计划模式规则（进入计划模式后生效）',
      fieldPolicyHint: '计划模式下的完整规则：多提问，计划开头先给一句话说明与简短待办清单，正文按任务自由展开，以及 Timeline 用法。',
      fieldActiveStatusLabel: '计划模式激活状态提示',
      fieldActiveStatusHint: '进入计划模式时显示给模型的状态提示，用来引导它遵循上面的计划模式规则。',
      fieldInactiveStatusLabel: '计划模式未激活状态提示',
      fieldInactiveStatusHint: '退出计划模式或尚未获批时显示；获批后的常驻规则仍会生效。',
      customized: '已自定义',
      reset: '恢复默认',
      resetAll: '全部恢复默认',
      save: '保存更改',
      saving: '正在保存…',
      saved: '已保存并立即生效。',
      saveRefused: '保存失败：宿主拒绝了这次修改，配置未更新。',
      saveFailed: '保存失败：',
      resetDone: '已恢复默认值。',
      resetRefused: '恢复默认失败：宿主拒绝了这次修改。',
      resetFailed: '恢复默认失败：',
      resetAllDone: '全部字段已恢复默认值。',
      resetAllRefused: '恢复默认失败：宿主拒绝了这次修改。',
      unsaved: '有未保存的修改',
      noChanges: '没有未保存的修改',
      chars: '字符',
    }

    const EN = {
      title: 'Plan Guide Settings',
      intro: 'View and adjust the Plan mode rules, plan-writing guidance, and status notices. Changes take effect immediately after saving, with no plugin restart.',
      eyebrow: 'PLAN GUIDE',
      groupRules: 'Behavior rules',
      groupStatus: 'Status notices',
      expand: 'Expand to edit',
      collapse: 'Collapse',
      fieldDirty: 'Unsaved edits in this field',
      empty: 'No content yet',
      enabledLabel: 'Enable Plan Guide',
      enabledHint: 'When off, no always-on rules are injected and Plan mode prompts are left untouched. The text below is kept for re-enabling.',
      enabledOn: 'Enabled',
      enabledOff: 'Disabled',
      disabledNote: 'Plan Guide is disabled: no prompts are injected or replaced in any session.',
      loading: 'Loading configuration…',
      loadingHint: 'If this persists, confirm the Plan Guide plugin is enabled and reopen this page.',
      unavailable: 'The configuration service is not ready. Confirm that DSH settings are working and try again.',
      readonly: 'This configuration is managed by a higher layer and cannot be edited here.',
      fieldAlwaysLabel: 'Always-on rules (all presets)',
      fieldAlwaysHint: 'Shared by all presets; applies only in Plan mode and while executing an approved plan.',
      fieldPolicyLabel: 'Plan mode rules (applied once Plan mode starts)',
      fieldPolicyHint: 'The full rules for Plan mode: asking questions, opening with a one-line summary and a short todo checklist, a task-shaped body, and how to use Timeline.',
      fieldActiveStatusLabel: 'Active Plan mode notice',
      fieldActiveStatusHint: 'Shown to the model when Plan mode starts, directing it to follow the Plan mode rules above.',
      fieldInactiveStatusLabel: 'Inactive Plan mode notice',
      fieldInactiveStatusHint: 'Shown after leaving Plan mode or before approval; approved-plan always-on rules still apply.',
      customized: 'Customized',
      reset: 'Restore default',
      resetAll: 'Restore all defaults',
      save: 'Save changes',
      saving: 'Saving…',
      saved: 'Saved and effective immediately.',
      saveRefused: 'Save failed: the host refused this change; configuration was not updated.',
      saveFailed: 'Save failed: ',
      resetDone: 'Default restored.',
      resetRefused: 'Restore failed: the host refused this change.',
      resetFailed: 'Restore failed: ',
      resetAllDone: 'All fields restored to defaults.',
      resetAllRefused: 'Restore failed: the host refused this change.',
      unsaved: 'Unsaved changes',
      noChanges: 'No unsaved changes',
      chars: 'chars',
    }

    const STYLE = `
.dsh-pg {
  --pg-text: var(--dsw-alias-label-primary, #e8eaf2);
  --pg-text-2: var(--dsw-alias-label-secondary, rgba(127,127,127,.95));
  --pg-text-3: var(--dsw-alias-label-tertiary, rgba(127,127,127,.75));
  --pg-border: var(--dsw-alias-border-l2, rgba(127,127,127,.35));
  --pg-border-soft: var(--dsw-alias-border-l1, rgba(127,127,127,.22));
  --pg-layer1: var(--dsw-alias-bg-layer-1, rgba(127,127,127,.06));
  --pg-layer2: var(--dsw-alias-bg-layer-2, rgba(127,127,127,.10));
  --pg-accent: var(--dsw-alias-state-business-primary, #4d6bfe);
  --pg-success: var(--dsw-alias-state-success-primary, #2e9e5b);
  --pg-error: var(--dsw-alias-state-error-primary, #d14343);
  --pg-warn: var(--dsw-alias-state-warn-primary, #d9930d);
  --pg-grad: linear-gradient(135deg, #3b82f6 0%, #6366f1 48%, #a855f7 100%);
  --pg-grad-soft: linear-gradient(135deg, rgba(59,130,246,.16), rgba(168,85,247,.14));
  --pg-mono: ui-monospace, SFMono-Regular, Consolas, "Cascadia Mono", monospace;
  position: relative;
  isolation: isolate;
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  padding: 2px 0 8px;
  color: var(--pg-text);
  font-size: 13px;
  line-height: 1.6;
}
.dsh-pg, .dsh-pg *, .dsh-pg *::before, .dsh-pg *::after { box-sizing: border-box; }
.dsh-pg::before {
  content: "";
  position: absolute;
  left: -24px;
  right: -24px;
  top: -36px;
  height: 250px;
  z-index: -1;
  pointer-events: none;
  background:
    radial-gradient(48% 100% at 16% 0%, rgba(59,130,246,.2), transparent 70%),
    radial-gradient(44% 100% at 88% 6%, rgba(168,85,247,.17), transparent 70%);
  filter: blur(10px);
}

/* ---------- hero ---------- */
.dsh-pg-hero {
  position: relative;
  overflow: hidden;
  border-radius: 20px;
  padding: 20px 22px 18px;
  color: #eef2ff;
  background: linear-gradient(135deg, #0a1130 0%, #101a44 46%, #1c1444 100%);
  border: 1px solid rgba(139,157,255,.28);
  box-shadow: 0 24px 48px -28px rgba(37,64,232,.65), inset 0 1px 0 rgba(255,255,255,.09);
}
.dsh-pg-hero::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background:
    radial-gradient(42% 80% at 86% 8%, rgba(34,211,238,.26), transparent 70%),
    radial-gradient(46% 90% at 8% 100%, rgba(99,102,241,.32), transparent 72%);
}
.dsh-pg-hero::after {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(rgba(148,163,255,.075) 1px, transparent 1px),
    linear-gradient(90deg, rgba(148,163,255,.075) 1px, transparent 1px);
  background-size: 26px 26px;
  -webkit-mask-image: radial-gradient(72% 92% at 80% 8%, #000 0%, transparent 74%);
  mask-image: radial-gradient(72% 92% at 80% 8%, #000 0%, transparent 74%);
}
.dsh-pg-orbit {
  position: absolute;
  right: -34px;
  top: -52px;
  width: 184px;
  height: 184px;
  border-radius: 50%;
  border: 1px solid rgba(125,211,252,.16);
  pointer-events: none;
}
.dsh-pg-orbit::after {
  content: "";
  position: absolute;
  inset: 26px;
  border-radius: 50%;
  border: 1px dashed rgba(165,180,252,.16);
}
.dsh-pg-hero-inner { position: relative; z-index: 1; display: flex; flex-direction: column; gap: 14px; }
.dsh-pg-hero-top { display: flex; align-items: flex-start; justify-content: space-between; gap: 14px; flex-wrap: wrap; }
.dsh-pg-brand { display: flex; align-items: center; gap: 13px; min-width: 0; }
.dsh-pg-brand-tile {
  flex-shrink: 0;
  width: 48px;
  height: 48px;
  border-radius: 14px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: linear-gradient(150deg, rgba(59,130,246,.3), rgba(139,92,246,.18));
  border: 1px solid rgba(165,180,252,.35);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.16), 0 10px 24px -12px rgba(59,130,246,.8);
}
.dsh-pg-brand-text { min-width: 0; }
.dsh-pg-eyebrow {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: .18em;
  line-height: 1.5;
  color: #93c5fd;
}
.dsh-pg-eyebrow-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: linear-gradient(135deg, #38bdf8, #a855f7);
  box-shadow: 0 0 8px rgba(56,189,248,.9);
}
.dsh-pg-title { margin: 2px 0 0; font-size: 21px; font-weight: 700; line-height: 1.3; letter-spacing: .01em; color: #f8faff; }
.dsh-pg-status {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 5px 11px 5px 9px;
  border-radius: 999px;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.5;
  white-space: nowrap;
  border: 1px solid transparent;
}
.dsh-pg-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; }
.dsh-pg-status.is-on { color: #a7f3d0; background: rgba(16,185,129,.12); border-color: rgba(52,211,153,.32); }
.dsh-pg-status.is-on .dsh-pg-dot { background: #34d399; box-shadow: 0 0 8px rgba(52,211,153,.9); }
.dsh-pg-status.is-off { color: #cbd5e1; background: rgba(148,163,184,.12); border-color: rgba(148,163,184,.28); }
.dsh-pg-status.is-off .dsh-pg-dot { background: #94a3b8; }
.dsh-pg-status.is-dirty { color: #fde68a; background: rgba(245,158,11,.12); border-color: rgba(251,191,36,.34); }
.dsh-pg-status.is-dirty .dsh-pg-dot { background: #fbbf24; box-shadow: 0 0 8px rgba(251,191,36,.9); animation: dsh-pg-pulse 1.8s ease-in-out infinite; }
.dsh-pg-intro { margin: 0; max-width: 560px; font-size: 12.5px; line-height: 1.75; color: rgba(219,228,255,.78); }
.dsh-pg-switch-row {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  padding: 11px 12px;
  border-radius: 14px;
  background: rgba(255,255,255,.055);
  border: 1px solid rgba(255,255,255,.1);
}
.dsh-pg-switch {
  position: relative;
  flex-shrink: 0;
  width: 44px;
  height: 24px;
  padding: 0;
  border-radius: 999px;
  border: 1px solid rgba(255,255,255,.18);
  background: rgba(255,255,255,.1);
  cursor: pointer;
  transition: background .2s ease, border-color .2s ease, box-shadow .2s ease;
}
.dsh-pg-switch::after {
  content: "";
  position: absolute;
  top: 2px;
  left: 2px;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 2px 5px rgba(0,0,0,.35);
  transition: transform .2s cubic-bezier(.3,.7,.4,1.2);
}
.dsh-pg-switch.is-on {
  background: linear-gradient(135deg, #3b82f6, #8b5cf6 60%, #22d3ee);
  border-color: rgba(191,219,254,.55);
  box-shadow: 0 0 0 3px rgba(99,102,241,.18), 0 6px 18px -6px rgba(99,102,241,.9);
}
.dsh-pg-switch.is-on::after { transform: translateX(20px); }
.dsh-pg-switch:disabled { opacity: .55; cursor: not-allowed; }
.dsh-pg-switch:focus-visible { outline: 2px solid #93c5fd; outline-offset: 3px; }
.dsh-pg-switch-text { flex: 1 1 180px; min-width: 0; }
.dsh-pg-switch-label { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; font-size: 13px; font-weight: 600; line-height: 1.5; color: #f1f5ff; }
.dsh-pg-switch-hint { margin-top: 2px; font-size: 11.5px; line-height: 1.65; color: rgba(203,213,255,.62); }

/* ---------- shared bits ---------- */
.dsh-pg-ghost {
  flex-shrink: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  margin-top: 1px;
  padding: 5px 9px;
  border-radius: 9px;
  border: 1px solid var(--pg-border);
  background: transparent;
  color: var(--pg-text-2);
  font: inherit;
  font-size: 11.5px;
  font-weight: 500;
  line-height: 1.4;
  white-space: nowrap;
  cursor: pointer;
  transition: color .18s ease, border-color .18s ease, background .18s ease, opacity .18s ease;
}
.dsh-pg-ghost:hover:not(:disabled) { color: var(--pg-text); border-color: var(--pg-accent); background: var(--pg-layer2); }
.dsh-pg-ghost:focus-visible { outline: 2px solid var(--pg-accent); outline-offset: 2px; }
.dsh-pg-ghost:disabled { opacity: .38; cursor: not-allowed; }
.dsh-pg-hero .dsh-pg-ghost { margin-top: 0; color: rgba(226,232,255,.82); border-color: rgba(255,255,255,.18); background: rgba(255,255,255,.04); }
.dsh-pg-hero .dsh-pg-ghost:hover:not(:disabled) { color: #fff; border-color: rgba(165,180,252,.55); background: rgba(255,255,255,.1); }
.dsh-pg-hero .dsh-pg-ghost:focus-visible { outline-color: #93c5fd; }
.dsh-pg-hero .dsh-pg-ghost:disabled { opacity: .35; }
.dsh-pg-badge {
  display: inline-flex;
  align-items: center;
  padding: 1px 7px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1.6;
  white-space: nowrap;
  color: var(--pg-accent);
  background: linear-gradient(135deg, rgba(59,130,246,.16), rgba(168,85,247,.18));
  border: 1px solid rgba(129,140,248,.45);
}
.dsh-pg-hero .dsh-pg-badge { color: #c7d2fe; border-color: rgba(165,180,252,.45); }
.dsh-pg-banner {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 10px 13px;
  border-radius: 12px;
  font-size: 12px;
  line-height: 1.65;
  color: var(--pg-text-2);
  border: 1px solid var(--pg-border-soft);
  background: var(--pg-layer2);
}
.dsh-pg-banner svg { flex-shrink: 0; margin-top: 2px; }
.dsh-pg-banner.is-warn { border-color: rgba(245,158,11,.32); background: linear-gradient(135deg, rgba(245,158,11,.1), rgba(245,158,11,.03)); }
.dsh-pg-banner.is-warn svg { color: var(--pg-warn); }
.dsh-pg-banner.is-info svg { color: var(--pg-accent); }
.dsh-pg-banner-text { min-width: 0; overflow-wrap: anywhere; }

/* ---------- groups & accordion ---------- */
.dsh-pg-group-head { display: flex; align-items: center; gap: 8px; margin: 0 2px 8px; }
.dsh-pg-group-bar { width: 3px; height: 13px; border-radius: 99px; background: var(--pg-grad); box-shadow: 0 0 10px rgba(99,102,241,.6); }
.dsh-pg-group-title { font-size: 12px; font-weight: 600; letter-spacing: .06em; line-height: 1.5; color: var(--pg-text-2); }
.dsh-pg-group-line { flex: 1; height: 1px; margin-left: 4px; background: linear-gradient(90deg, var(--pg-border-soft), transparent); }
.dsh-pg-card {
  overflow: hidden;
  border-radius: 16px;
  border: 1px solid var(--pg-border-soft);
  background: var(--pg-layer1);
  box-shadow: 0 1px 0 rgba(255,255,255,.03), 0 14px 32px -26px rgba(15,23,42,.55);
}
.dsh-pg-item + .dsh-pg-item { border-top: 1px solid var(--pg-border-soft); }
.dsh-pg-item.is-dirty { box-shadow: inset 3px 0 0 0 rgba(245,158,11,.62); }
.dsh-pg-acc-head { display: flex; align-items: flex-start; gap: 6px; padding: 13px 12px 13px 14px; transition: background .18s ease; }
.dsh-pg-acc-head:hover { background: var(--pg-layer2); }
.dsh-pg-acc-toggle {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: flex-start;
  gap: 11px;
  margin: 0;
  padding: 0;
  border: none;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.dsh-pg-acc-toggle:focus-visible { outline: 2px solid var(--pg-accent); outline-offset: 4px; border-radius: 8px; }
.dsh-pg-acc-toggle:disabled { cursor: default; }
.dsh-pg-index {
  flex-shrink: 0;
  width: 28px;
  height: 28px;
  border-radius: 9px;
  display: flex;
  align-items: center;
  justify-content: center;
  font-family: var(--pg-mono);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: .02em;
  color: var(--pg-accent);
  background: var(--pg-grad-soft);
  border: 1px solid rgba(129,140,248,.35);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.08);
}
.dsh-pg-acc-text { flex: 1; min-width: 0; padding-top: 1px; }
.dsh-pg-acc-title { display: flex; align-items: center; gap: 7px; flex-wrap: wrap; font-size: 13.5px; font-weight: 600; line-height: 1.5; color: var(--pg-text); }
.dsh-pg-acc-hint { display: block; margin-top: 3px; font-size: 12px; line-height: 1.65; color: var(--pg-text-2); }
.dsh-pg-preview {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  overflow: hidden;
  margin-top: 6px;
  font-family: var(--pg-mono);
  font-size: 11px;
  line-height: 1.65;
  color: var(--pg-text-3);
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.dsh-pg-dirty-dot { width: 6px; height: 6px; border-radius: 50%; flex-shrink: 0; background: var(--pg-warn); box-shadow: 0 0 0 3px rgba(245,158,11,.16); }
.dsh-pg-acc-count { margin-left: auto; flex-shrink: 0; font-size: 11px; font-weight: 500; line-height: 1.6; color: var(--pg-text-3); font-variant-numeric: tabular-nums; letter-spacing: .02em; white-space: nowrap; }
.dsh-pg-chevron { flex-shrink: 0; display: inline-flex; margin-top: 6px; color: var(--pg-text-3); transition: transform .22s ease, color .18s ease; }
.dsh-pg-chevron.is-open { transform: rotate(180deg); color: var(--pg-accent); }
.dsh-pg-body { padding: 2px 16px 16px 53px; animation: dsh-pg-reveal .22s ease; }
.dsh-pg-textarea {
  display: block;
  width: 100%;
  resize: vertical;
  font-family: var(--pg-mono);
  font-size: 12.5px;
  line-height: 1.7;
  color: var(--pg-text);
  background: var(--pg-layer2);
  border: 1px solid var(--pg-border);
  border-radius: 12px;
  padding: 11px 13px;
  outline: none;
  scrollbar-color: rgba(129,140,248,.45) transparent;
  transition: border-color .18s ease, box-shadow .18s ease;
}
.dsh-pg-textarea:hover:not(:disabled) { border-color: var(--pg-text-3); }
.dsh-pg-textarea:focus { border-color: var(--pg-accent); box-shadow: 0 0 0 3px rgba(99,102,241,.22), 0 8px 24px -18px rgba(99,102,241,.9); }
.dsh-pg-textarea:disabled { opacity: .62; cursor: not-allowed; resize: none; }
.dsh-pg-meta { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 8px; min-height: 17px; font-size: 11.5px; line-height: 1.5; color: var(--pg-text-3); }
.dsh-pg-meta-dirty { display: inline-flex; align-items: center; gap: 6px; font-weight: 500; color: var(--pg-warn); }
.dsh-pg-mini-dot { width: 6px; height: 6px; border-radius: 50%; background: var(--pg-warn); box-shadow: 0 0 0 3px rgba(245,158,11,.16); }
.dsh-pg-count { margin-left: auto; font-variant-numeric: tabular-nums; letter-spacing: .02em; }

/* ---------- notices & footer ---------- */
.dsh-pg-notice {
  display: flex;
  align-items: flex-start;
  gap: 9px;
  padding: 11px 13px;
  border-radius: 12px;
  font-size: 12px;
  line-height: 1.65;
  border: 1px solid transparent;
  animation: dsh-pg-reveal .2s ease;
}
.dsh-pg-notice svg { flex-shrink: 0; margin-top: 2px; }
.dsh-pg-notice-text { min-width: 0; color: var(--pg-text); white-space: pre-wrap; overflow-wrap: anywhere; }
.dsh-pg-notice.is-ok { background: rgba(16,185,129,.09); border-color: rgba(52,211,153,.32); }
.dsh-pg-notice.is-ok svg { color: var(--pg-success); }
.dsh-pg-notice.is-error { background: rgba(239,68,68,.09); border-color: rgba(248,113,113,.36); }
.dsh-pg-notice.is-error svg { color: var(--pg-error); }
.dsh-pg-footer {
  position: sticky;
  bottom: 0;
  z-index: 5;
  display: flex;
  align-items: center;
  gap: 9px;
  flex-wrap: wrap;
  padding: 11px 12px;
  border-radius: 15px;
  border: 1px solid var(--pg-border-soft);
  background: var(--dsw-alias-bg-layer-1, var(--dsw-alias-bg-base, #12141c));
  box-shadow: 0 -10px 28px -20px rgba(0,0,0,.55), inset 0 1px 0 rgba(255,255,255,.05);
  -webkit-backdrop-filter: blur(12px);
  backdrop-filter: blur(12px);
}
.dsh-pg-primary {
  position: relative;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  min-height: 38px;
  padding: 10px 18px;
  border: none;
  border-radius: 11px;
  color: #fff;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: .01em;
  line-height: 1.4;
  background: linear-gradient(135deg, #3b82f6 0%, #6366f1 46%, #a855f7 100%);
  box-shadow: 0 10px 22px -10px rgba(99,102,241,.85), inset 0 1px 0 rgba(255,255,255,.28);
  cursor: pointer;
  transition: transform .16s ease, box-shadow .18s ease, filter .18s ease, opacity .18s ease;
}
.dsh-pg-primary::before {
  content: "";
  position: absolute;
  inset: 0;
  pointer-events: none;
  background: linear-gradient(120deg, transparent 20%, rgba(255,255,255,.28) 50%, transparent 80%);
  transform: translateX(-120%);
  transition: transform .5s ease;
}
.dsh-pg-primary:hover:not(:disabled) { transform: translateY(-1px); filter: brightness(1.07); box-shadow: 0 14px 28px -10px rgba(99,102,241,.95), inset 0 1px 0 rgba(255,255,255,.32); }
.dsh-pg-primary:hover:not(:disabled)::before { transform: translateX(120%); }
.dsh-pg-primary:active:not(:disabled) { transform: translateY(0); }
.dsh-pg-primary:focus-visible { outline: 2px solid #93c5fd; outline-offset: 3px; }
.dsh-pg-primary:disabled { opacity: .46; cursor: not-allowed; box-shadow: none; filter: saturate(.55); }
.dsh-pg-secondary {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 9px 13px;
  border-radius: 11px;
  border: 1px solid var(--pg-border);
  background: transparent;
  color: var(--pg-text-2);
  font: inherit;
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1.4;
  cursor: pointer;
  transition: color .18s ease, border-color .18s ease, background .18s ease, opacity .18s ease;
}
.dsh-pg-secondary:hover:not(:disabled) { color: var(--pg-text); border-color: var(--pg-accent); background: var(--pg-layer2); }
.dsh-pg-secondary:focus-visible { outline: 2px solid var(--pg-accent); outline-offset: 2px; }
.dsh-pg-secondary:disabled { opacity: .4; cursor: not-allowed; }
.dsh-pg-save-state { margin-left: auto; display: inline-flex; align-items: center; gap: 6px; font-size: 11.5px; line-height: 1.5; color: var(--pg-text-3); white-space: nowrap; }
.dsh-pg-save-state.is-dirty { color: var(--pg-warn); font-weight: 500; }
.dsh-pg-save-dot { width: 6px; height: 6px; border-radius: 50%; background: currentColor; opacity: .8; }
.dsh-pg-save-state.is-dirty .dsh-pg-save-dot { box-shadow: 0 0 0 3px rgba(245,158,11,.16); animation: dsh-pg-pulse 1.8s ease-in-out infinite; }
.dsh-pg-spinner { width: 14px; height: 14px; border-radius: 50%; border: 2px solid rgba(255,255,255,.35); border-top-color: #fff; animation: dsh-pg-spin .8s linear infinite; }
.dsh-pg-spinner.is-lg { width: 22px; height: 22px; border-width: 2.5px; border-color: rgba(129,140,248,.25); border-top-color: #818cf8; }

/* ---------- loading / unavailable ---------- */
.dsh-pg-state {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 6px;
  padding: 18px;
  border-radius: 16px;
  border: 1px solid var(--pg-border-soft);
  background: var(--pg-layer1);
}
.dsh-pg-state-row { display: flex; align-items: center; gap: 10px; font-weight: 600; line-height: 1.5; }
.dsh-pg-state-hint { font-size: 12px; line-height: 1.65; color: var(--pg-text-2); }
.dsh-pg-state.is-unavailable svg { color: var(--pg-warn); flex-shrink: 0; }

@keyframes dsh-pg-spin { to { transform: rotate(360deg); } }
@keyframes dsh-pg-reveal { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
@keyframes dsh-pg-pulse { 0%, 100% { opacity: 1; } 50% { opacity: .45; } }

@media (max-width: 560px) {
  .dsh-pg-hero { padding: 18px 16px 16px; border-radius: 18px; }
  .dsh-pg-title { font-size: 19px; }
  .dsh-pg-body { padding: 2px 12px 14px 14px; }
  .dsh-pg-acc-head { padding: 12px 10px 12px 12px; }
  .dsh-pg-acc-toggle { gap: 9px; }
  .dsh-pg-save-state { margin-left: 0; width: 100%; }
}
@media (prefers-reduced-motion: reduce) {
  .dsh-pg *, .dsh-pg *::before, .dsh-pg *::after {
    animation-duration: .001ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: .001ms !important;
  }
}
`

    const GLYPH_PATHS = {
      check: ['M5 12.5l4.2 4.2L19 7.5'],
      checkCircle: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z', 'm8.2 12.2 2.7 2.7 4.9-5.4'],
      alert: ['M12 3.6 2.9 19.4a1.2 1.2 0 0 0 1 1.8h16.2a1.2 1.2 0 0 0 1-1.8L12 3.6Z', 'M12 9.5v4.3', 'M12 17.2h.01'],
      info: ['M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z', 'M12 11v5', 'M12 7.7h.01'],
      lock: ['M6.5 10.5h11a1.5 1.5 0 0 1 1.5 1.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 5 19v-7a1.5 1.5 0 0 1 1.5-1.5Z', 'M8.2 10.5V8a3.8 3.8 0 0 1 7.6 0v2.5'],
      undo: ['M9.5 6.5 4.5 11.5l5 5', 'M5 11.5h9.5a5 5 0 0 1 5 5v1.5'],
      chevron: ['m6 9 6 6 6-6'],
      power: ['M12 3.5v8', 'M7.2 6.4a8 8 0 1 0 9.6 0'],
    }

    function Glyph({ name, size = 16, strokeWidth = 1.8 }) {
      const paths = GLYPH_PATHS[name] || []
      return h('svg', {
        viewBox: '0 0 24 24',
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
      }, paths.map((d, index) => h('path', { key: index, d })))
    }

    /** 与 icon.svg 同一主形象的矢量徽标，供顶部深色状态卡使用。 */
    function BrandMark({ size = 34 }) {
      return h('svg', {
        viewBox: '0 0 36 36',
        width: size,
        height: size,
        fill: 'none',
        'aria-hidden': 'true',
        focusable: 'false',
      },
      h('defs', null,
        h('linearGradient', { id: 'dsh-pg-mark-frame', x1: 6, y1: 6, x2: 30, y2: 31, gradientUnits: 'userSpaceOnUse' },
          h('stop', { stopColor: '#60A5FA' }),
          h('stop', { offset: '.55', stopColor: '#818CF8' }),
          h('stop', { offset: '1', stopColor: '#C4B5FD' }),
        ),
        h('linearGradient', { id: 'dsh-pg-mark-route', x1: 12.4, y1: 25.2, x2: 23.2, y2: 13.8, gradientUnits: 'userSpaceOnUse' },
          h('stop', { stopColor: '#38BDF8' }),
          h('stop', { offset: '.55', stopColor: '#22D3EE' }),
          h('stop', { offset: '1', stopColor: '#A5F3FC' }),
        ),
        h('radialGradient', { id: 'dsh-pg-mark-halo', cx: '0', cy: '0', r: '1', gradientUnits: 'userSpaceOnUse', gradientTransform: 'translate(23.2 13.8) rotate(90) scale(6)' },
          h('stop', { stopColor: '#67E8F9', stopOpacity: '.55' }),
          h('stop', { offset: '.55', stopColor: '#67E8F9', stopOpacity: '.16' }),
          h('stop', { offset: '1', stopColor: '#67E8F9', stopOpacity: '0' }),
        ),
      ),
      h('circle', { cx: 23.2, cy: 13.8, r: 6, fill: 'url(#dsh-pg-mark-halo)' }),
      h('rect', { x: 6.4, y: 5.8, width: 23.2, height: 25.2, rx: 6.8, stroke: 'url(#dsh-pg-mark-frame)', strokeWidth: 2.2 }),
      h('rect', { x: 14.2, y: 4.1, width: 7.6, height: 2.8, rx: 1.4, fill: 'url(#dsh-pg-mark-frame)' }),
      h('path', { d: 'M12.4 25.2C14.1 22.7 15.9 21.6 17.6 20.1C19.3 18.6 20.9 16.6 23.2 13.8', stroke: 'url(#dsh-pg-mark-route)', strokeWidth: 2.3, strokeLinecap: 'round' }),
      h('circle', { cx: 12.4, cy: 25.2, r: 2, fill: '#38BDF8' }),
      h('circle', { cx: 17.6, cy: 20.1, r: 1.9, fill: '#818CF8' }),
      h('circle', { cx: 23.2, cy: 13.8, r: 3.05, fill: '#22D3EE' }),
      h('circle', { cx: 23.2, cy: 13.8, r: 1.2, fill: '#F0FDFF' }),
      )
    }

    function cleanValue(snapshot, name) {
      const value = snapshot && snapshot.value ? snapshot.value[name] : undefined
      if (name === 'enabled') return value !== false
      return typeof value === 'string' ? value : ''
    }

    function errorText(error) {
      if (error && typeof error.message === 'string' && error.message !== '') return error.message
      return String(error)
    }

    function GuideSettings({ t, form }) {
      const tr = (key) => {
        const translated = typeof t === 'function' ? t(key) : undefined
        if (typeof translated === 'string' && translated !== '' && translated !== key) return translated
        return ZH[key] !== undefined ? ZH[key] : key
      }

      const [snap, setSnap] = useState(() => form.getSnapshot())
      // 首帧就用当前快照填充草稿：否则「草稿为空」会被误判成四个字段都有未保存改动，
      // 导致脏值监听在挂载时把全部折叠卡片自动展开。
      const [drafts, setDrafts] = useState(() => {
        const initial = {}
        const first = form.getSnapshot()
        for (const name of FIELD_NAMES) initial[name] = cleanValue(first, name)
        return initial
      })
      const [busy, setBusy] = useState(null)
      const [notice, setNotice] = useState(null)
      const [open, setOpen] = useState({ alwaysRules: true })
      const touchedRef = useRef(new Set())

      useEffect(() => {
        const apply = () => setSnap(form.getSnapshot())
        apply()
        return form.subscribe(apply)
      }, [form])

      const ready = snap.status === 'ready' && snap.value !== undefined && snap.value !== null
      const writable = snap.writable !== false

      // 把 Host 快照同步到本地草稿；只覆盖用户未触碰的字段，避免打断输入。
      useEffect(() => {
        if (!ready) return
        setDrafts((previous) => {
          let changed = false
          const next = { ...previous }
          for (const name of FIELD_NAMES) {
            if (touchedRef.current.has(name)) continue
            const base = cleanValue(snap, name)
            if (next[name] !== base) {
              next[name] = base
              changed = true
            }
          }
          return changed ? next : previous
        })
      }, [snap, ready])

      // 一旦本地草稿与 Host 快照一致，该字段不再算「正在编辑」。
      useEffect(() => {
        if (!ready) return
        for (const name of FIELD_NAMES) {
          if (!touchedRef.current.has(name)) continue
          const local = name === 'enabled' ? drafts.enabled === true : drafts[name]
          if (local === cleanValue(snap, name)) touchedRef.current.delete(name)
        }
      })

      const dirtyFields = []
      if (ready) {
        for (const name of FIELD_NAMES) {
          const local = name === 'enabled' ? drafts.enabled === true : (drafts[name] ?? '')
          if (local !== cleanValue(snap, name)) dirtyFields.push(name)
        }
      }
      const dirtyKey = dirtyFields.join(',')

      // 字段一旦出现未保存改动就自动展开；用户之后仍可手动折叠，草稿不会丢。
      useEffect(() => {
        if (!ready || dirtyKey === '') return
        setOpen((previous) => {
          let changed = false
          const next = { ...previous }
          for (const name of dirtyFields) {
            if (!next[name]) {
              next[name] = true
              changed = true
            }
          }
          return changed ? next : previous
        })
      }, [ready, dirtyKey])

      const userLayer = snap.user && typeof snap.user === 'object' && !Array.isArray(snap.user) ? snap.user : {}
      const overridden = (name) => Object.prototype.hasOwnProperty.call(userLayer, name)
      const anyOverridden = FIELD_NAMES.some(overridden)
      const locked = !ready || !writable || busy !== null

      const touch = (name, value) => {
        touchedRef.current.add(name)
        setDrafts((previous) => ({ ...previous, [name]: value }))
        setNotice(null)
      }

      /** 宿主拒绝后，以 Host 恢复后的快照为准，丢弃未保存草稿。 */
      const refreshFromHost = () => {
        const latest = form.getSnapshot()
        setSnap(latest)
        if (latest.status === 'ready' && latest.value !== undefined && latest.value !== null) {
          touchedRef.current.clear()
          const next = {}
          for (const name of FIELD_NAMES) next[name] = cleanValue(latest, name)
          setDrafts(next)
        }
      }

      const save = async () => {
        if (locked || dirtyFields.length === 0) return
        const ops = dirtyFields.map((name) => ({
          op: 'set',
          path: [name],
          value: name === 'enabled' ? drafts.enabled === true : String(drafts[name] ?? ''),
        }))
        setBusy('save')
        setNotice(null)
        try {
          const accepted = await form.mutate(ops, snap.revision)
          if (accepted) {
            setNotice({ kind: 'ok', text: tr('saved') })
          } else {
            refreshFromHost()
            setNotice({ kind: 'error', text: tr('saveRefused') })
          }
        } catch (error) {
          // 传输失败时保留本地草稿，用户可以修正后重试。
          setNotice({ kind: 'error', text: tr('saveFailed') + errorText(error) })
        } finally {
          setBusy(null)
        }
      }

      const resetField = async (name) => {
        if (locked || !overridden(name)) return
        setBusy(name)
        setNotice(null)
        try {
          const accepted = await form.unset(name)
          if (accepted) {
            touchedRef.current.delete(name)
            setNotice({ kind: 'ok', text: tr('resetDone') })
          } else {
            refreshFromHost()
            setNotice({ kind: 'error', text: tr('resetRefused') })
          }
        } catch (error) {
          setNotice({ kind: 'error', text: tr('resetFailed') + errorText(error) })
        } finally {
          setBusy(null)
        }
      }

      const resetAll = async () => {
        if (locked || !anyOverridden) return
        setBusy('resetAll')
        setNotice(null)
        try {
          const ops = FIELD_NAMES.map((name) => ({ op: 'unset', path: [name] }))
          const accepted = await form.mutate(ops, snap.revision)
          if (accepted) {
            touchedRef.current.clear()
            setNotice({ kind: 'ok', text: tr('resetAllDone') })
          } else {
            refreshFromHost()
            setNotice({ kind: 'error', text: tr('resetAllRefused') })
          }
        } catch (error) {
          setNotice({ kind: 'error', text: tr('resetFailed') + errorText(error) })
        } finally {
          setBusy(null)
        }
      }

      const resetButton = (name, labelKey) => {
        const disabled = locked || !overridden(name)
        const label = `${tr('reset')} ${tr(labelKey)}`
        return h('button', {
          type: 'button',
          className: 'dsh-pg-ghost',
          disabled,
          onClick: () => { void resetField(name) },
          'aria-label': label,
          title: label,
        }, h(Glyph, { name: 'undo', size: 13, strokeWidth: 2 }), tr('reset'))
      }

      const badge = h('span', { className: 'dsh-pg-badge' }, tr('customized'))
      const enabledOn = drafts.enabled === true
      const dirty = dirtyFields.length > 0
      const statusClass = dirty ? 'is-dirty' : (enabledOn ? 'is-on' : 'is-off')
      const statusText = dirty ? tr('unsaved') : (enabledOn ? tr('enabledOn') : tr('enabledOff'))
      const toggleDisabled = locked

      const children = []
      children.push(h('style', { key: 'style' }, STYLE))

      // ---------- hero ----------
      children.push(h('section', { key: 'hero', className: 'dsh-pg-hero' },
        h('span', { className: 'dsh-pg-orbit', 'aria-hidden': 'true' }),
        h('div', { className: 'dsh-pg-hero-inner' },
          h('div', { className: 'dsh-pg-hero-top' },
            h('div', { className: 'dsh-pg-brand' },
              h('span', { className: 'dsh-pg-brand-tile' }, h(BrandMark, { size: 34 })),
              h('div', { className: 'dsh-pg-brand-text' },
                h('div', { className: 'dsh-pg-eyebrow' },
                  h('span', { className: 'dsh-pg-eyebrow-dot', 'aria-hidden': 'true' }),
                  tr('eyebrow'),
                ),
                h('h2', { className: 'dsh-pg-title' }, tr('title')),
              ),
            ),
            ready ? h('span', { className: `dsh-pg-status ${statusClass}` },
              h('span', { className: 'dsh-pg-dot', 'aria-hidden': 'true' }),
              statusText,
            ) : null,
          ),
          h('p', { className: 'dsh-pg-intro' }, tr('intro')),
          ready ? h('div', { className: 'dsh-pg-switch-row' },
            h('button', {
              type: 'button',
              role: 'switch',
              'aria-checked': enabledOn,
              'aria-label': tr('enabledLabel'),
              className: `dsh-pg-switch${enabledOn ? ' is-on' : ''}`,
              disabled: toggleDisabled,
              onClick: () => touch('enabled', !enabledOn),
            }),
            h('div', { className: 'dsh-pg-switch-text' },
              h('div', { className: 'dsh-pg-switch-label' },
                tr('enabledLabel'),
                overridden('enabled') ? badge : null,
              ),
              h('div', { className: 'dsh-pg-switch-hint' }, tr('enabledHint')),
            ),
            overridden('enabled') ? resetButton('enabled', 'enabledLabel') : null,
          ) : null,
        ),
      ))

      // ---------- states ----------
      if (snap.status === 'loading') {
        children.push(h('div', { key: 'loading', className: 'dsh-pg-state', role: 'status', 'aria-live': 'polite' },
          h('div', { className: 'dsh-pg-state-row' },
            h('span', { className: 'dsh-pg-spinner is-lg', 'aria-hidden': 'true' }),
            h('span', null, tr('loading')),
          ),
          h('div', { className: 'dsh-pg-state-hint' }, tr('loadingHint')),
        ))
      } else if (snap.status === 'unavailable' || !ready) {
        children.push(h('div', { key: 'unavailable', className: 'dsh-pg-state is-unavailable', role: 'status', 'aria-live': 'polite' },
          h('div', { className: 'dsh-pg-state-row' },
            h(Glyph, { name: 'alert', size: 18, strokeWidth: 1.9 }),
            h('span', null, tr('unavailable')),
          ),
        ))
      } else {
        if (!enabledOn) {
          children.push(h('div', { key: 'disabled-note', className: 'dsh-pg-banner is-warn' },
            h(Glyph, { name: 'power', size: 15, strokeWidth: 1.9 }),
            h('span', { className: 'dsh-pg-banner-text' }, tr('disabledNote')),
          ))
        }
        if (!writable) {
          children.push(h('div', { key: 'readonly', className: 'dsh-pg-banner is-info' },
            h(Glyph, { name: 'lock', size: 15, strokeWidth: 1.9 }),
            h('span', { className: 'dsh-pg-banner-text' }, tr('readonly')),
          ))
        }

        // ---------- grouped accordion cards ----------
        let index = 0
        for (const group of GROUPS) {
          const items = []
          for (const field of group.fields) {
            index += 1
            const value = typeof drafts[field.name] === 'string' ? drafts[field.name] : ''
            const lines = value.split('\n').length
            const rows = Math.max(field.minRows, Math.min(field.maxRows, lines + 1))
            const fieldDirty = dirtyFields.includes(field.name)
            // 有未保存改动的字段自动保持展开，避免草稿被折叠隐藏。
            const isOpen = open[field.name] === true || fieldDirty
            const panelId = `dsh-pg-panel-${field.name}`
            const label = tr(field.labelKey)
            const toggleLabel = `${isOpen ? tr('collapse') : tr('expand')} · ${label}`
            const preview = value.trim() === '' ? tr('empty') : value

            const header = h('div', { className: 'dsh-pg-acc-head' },
              h('button', {
                type: 'button',
                className: 'dsh-pg-acc-toggle',
                'aria-expanded': isOpen,
                'aria-controls': panelId,
                'aria-label': toggleLabel,
                disabled: fieldDirty,
                onClick: () => setOpen((previous) => ({ ...previous, [field.name]: !previous[field.name] })),
              },
              h('span', { className: 'dsh-pg-index', 'aria-hidden': 'true' }, String(index).padStart(2, '0')),
              h('span', { className: 'dsh-pg-acc-text' },
                h('span', { className: 'dsh-pg-acc-title' },
                  h('span', null, label),
                  overridden(field.name) ? badge : null,
                  fieldDirty ? h('span', { className: 'dsh-pg-dirty-dot', 'aria-hidden': 'true', title: tr('fieldDirty') }) : null,
                  h('span', { className: 'dsh-pg-acc-count' }, `${value.length} ${tr('chars')}`),
                ),
                h('span', { className: 'dsh-pg-acc-hint' }, tr(field.hintKey)),
                isOpen ? null : h('span', { className: 'dsh-pg-preview' }, preview),
              ),
              h('span', { className: `dsh-pg-chevron${isOpen ? ' is-open' : ''}`, 'aria-hidden': 'true' },
                h(Glyph, { name: 'chevron', size: 16, strokeWidth: 2 }),
              ),
              ),
              resetButton(field.name, field.labelKey),
            )

            const body = isOpen ? h('div', { id: panelId, className: 'dsh-pg-body' },
              h('textarea', {
                className: 'dsh-pg-textarea',
                value,
                rows,
                spellCheck: false,
                disabled: !writable || busy !== null,
                onChange: (event) => touch(field.name, event.target.value),
                'aria-label': label,
              }),
              h('div', { className: 'dsh-pg-meta' },
                fieldDirty ? h('span', { className: 'dsh-pg-meta-dirty' },
                  h('span', { className: 'dsh-pg-mini-dot', 'aria-hidden': 'true' }),
                  tr('fieldDirty'),
                ) : h('span', { 'aria-hidden': 'true' }),
                h('span', { className: 'dsh-pg-count' }, `${value.length} ${tr('chars')}`),
              ),
            ) : null

            items.push(h('div', { key: field.name, className: `dsh-pg-item${fieldDirty ? ' is-dirty' : ''}` }, header, body))
          }

          children.push(h('section', { key: group.key, className: 'dsh-pg-group', 'aria-label': tr(group.key) },
            h('div', { className: 'dsh-pg-group-head' },
              h('span', { className: 'dsh-pg-group-bar', 'aria-hidden': 'true' }),
              h('span', { className: 'dsh-pg-group-title' }, tr(group.key)),
              h('span', { className: 'dsh-pg-group-line', 'aria-hidden': 'true' }),
            ),
            h('div', { className: 'dsh-pg-card' }, items),
          ))
        }

        // ---------- feedback ----------
        if (notice) {
          const ok = notice.kind === 'ok'
          children.push(h('div', {
            key: 'notice',
            role: 'status',
            'aria-live': 'polite',
            className: `dsh-pg-notice ${ok ? 'is-ok' : 'is-error'}`,
          },
          h(Glyph, { name: ok ? 'checkCircle' : 'alert', size: 16, strokeWidth: 1.9 }),
          h('span', { className: 'dsh-pg-notice-text' }, notice.text),
          ))
        }

        // ---------- sticky action bar ----------
        const saveDisabled = locked || dirtyFields.length === 0
        const saving = busy === 'save'
        children.push(h('div', { key: 'footer', className: 'dsh-pg-footer' },
          h('button', {
            type: 'button',
            className: 'dsh-pg-primary',
            disabled: saveDisabled,
            onClick: () => { void save() },
          },
          saving ? h('span', { className: 'dsh-pg-spinner', 'aria-hidden': 'true' }) : h(Glyph, { name: 'check', size: 15, strokeWidth: 2.2 }),
          h('span', null, saving ? tr('saving') : tr('save')),
          ),
          h('button', {
            type: 'button',
            className: 'dsh-pg-secondary',
            disabled: locked || !anyOverridden,
            onClick: () => { void resetAll() },
          },
          h(Glyph, { name: 'undo', size: 14, strokeWidth: 1.9 }),
          h('span', null, tr('resetAll')),
          ),
          h('span', { className: `dsh-pg-save-state${dirty ? ' is-dirty' : ''}` },
            h('span', { className: 'dsh-pg-save-dot', 'aria-hidden': 'true' }),
            dirty ? tr('unsaved') : tr('noChanges'),
          ),
        ))
      }

      return h('div', { className: 'dsh-pg' }, children)
    }

    const inject = ['slots', 'locale', 'configForms']

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh: ZH, en: EN }), 'plan-guide: dictionaries')

      // 不等待 describe mirror 的 served 列表：表单自身会 ensure 镜像，并在
      // loading / unavailable 状态下显示提示；这样注册不依赖配置发现时序。
      const form = ctx.configForms.get(ENTRY_ID)
      ctx.effect(() => ctx.slots.inject('plugins.bundle.config', () => ctx.slots.register({
        name: 'plugins.bundle.config',
        key: PACKAGE_NAME,
        locale: NS,
      }, (props) => h(GuideSettings, { ...props, form }))), 'plan-guide: settings page')
    }

    var module = { exports: {} }
    var exports = module.exports
    exports.name = 'plan-guide'
    exports.inject = inject
    exports.apply = apply
    return module.exports
  },
})
