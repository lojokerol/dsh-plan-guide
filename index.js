/**
 * 计划引导（Plan Guide）Host 插件。
 *
 * 1. 注册全局常驻提示段 plan-guide:always（所有预设生效）。
 * 2. 通过 system-prompt/assemble waterfall，在计划模式激活时把 plan:policy 与 plan:status
 *    替换为简体中文规则；退出计划模式后撤下 plan:policy，避免旧英文规则残留。
 *
 * 本插件只修改提示词文本，不拦截工具、不改变审批权限，也不修改任何预设配置。
 */
import z from '@deepseek-ai/schemastery'
import {
  ACTIVE_POLICY,
  ACTIVE_STATUS,
  ALWAYS_RULES,
  INACTIVE_STATUS,
  PLAN_STATUS_ACTIVE_MARK,
} from './guidance.js'

export const name = 'plan-guide'

/** systemPrompt 为必需服务；通过状态文案判断是否激活，避免依赖作用域内的可选 planMode 服务。 */
export const inject = ['systemPrompt']

/**
 * 可在插件详情「设置」页查看与修改的引导配置。
 * 所有字段都是 volatile：修改保存后立即生效，不需要重启插件。
 */
export const Config = z.object({
  enabled: z.boolean()
    .description('启用计划引导。关闭后既不注入常驻规则，也不改写计划模式提示。')
    .default(true)
    .volatile(),
  alwaysRules: z.string()
    .description('常驻规则：所有预设通用，只在计划模式及获批后的执行阶段生效。')
    .default(ALWAYS_RULES)
    .volatile(),
  planPolicy: z.string()
    .description('计划模式规则：激活时替换 plan:policy 的完整规则正文。')
    .default(ACTIVE_POLICY)
    .volatile(),
  activeStatus: z.string()
    .description('计划模式激活时的状态提示：替换 plan:status。')
    .default(ACTIVE_STATUS)
    .volatile(),
  inactiveStatus: z.string()
    .description('计划模式退出后的状态提示：替换 plan:status。')
    .default(INACTIVE_STATUS)
    .volatile(),
})

/** 紧跟在 plan:status（order = PLAN_POLICY + 1 = 501）之后。 */
const ALWAYS_ORDER = 510

/** 读取 volatile 字段；测试里未传配置时回退到默认文案。 */
function readField(field, fallback) {
  if (typeof field?.get === 'function') {
    const value = field.get()
    return value === undefined ? fallback : value
  }
  return field === undefined ? fallback : field
}

export function apply(ctx, config) {
  // 声明自带设置页并触发设置描述刷新：settings 在插件加载完成前生成快照时
  // 会因 fiber 仍处于 LOADING 而跳过本条目；configure 会在微任务中重新描述，
  // 届时本插件已 ACTIVE，命名空间对客户端的 configForms 才可读。
  ctx.inject(['settings'], (child) => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber), 'plan-guide: settings presentation')
  })

  const enabled = () => readField(config?.enabled, true) !== false
  const alwaysRules = () => readField(config?.alwaysRules, ALWAYS_RULES)
  const planPolicy = () => readField(config?.planPolicy, ACTIVE_POLICY)
  const activeStatus = () => readField(config?.activeStatus, ACTIVE_STATUS)
  const inactiveStatus = () => readField(config?.inactiveStatus, INACTIVE_STATUS)

  ctx.effect(() => ctx.systemPrompt.section({
    name: 'plan-guide:always',
    order: ALWAYS_ORDER,
    interpolate: false,
    retirement: '计划引导的常驻规则已移除，不再适用。',
    text: () => (enabled() ? alwaysRules() : ''),
  }), 'plan-guide.always')

  ctx.on('system-prompt/assemble', async (_assembly, _context, next) => {
    const result = await next()
    if (!result || !Array.isArray(result.sections)) return result
    if (!enabled()) return result

    const status = result.sections.find(section => section.name === 'plan:status' && section.retire !== true)
    const rawStatus = typeof status?.text === 'string' ? status.text.trim() : ''

    // 从未进入过计划模式的会话：plan:status 为空，保持原样，不做任何替换。
    if (rawStatus === '') return result

    const active = rawStatus.includes(PLAN_STATUS_ACTIVE_MARK)
    let changed = false
    const sections = result.sections.map((section) => {
      if (section.retire === true) return section
      if (section.name === 'plan:policy') {
        changed = true
        return { ...section, text: active ? planPolicy() : '' }
      }
      if (section.name === 'plan:status') {
        changed = true
        return { ...section, text: active ? activeStatus() : inactiveStatus() }
      }
      return section
    })
    if (!changed) return result
    return { ...result, sections }
  }, { prepend: true })
}
