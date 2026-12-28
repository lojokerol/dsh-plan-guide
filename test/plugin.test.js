import test from 'node:test'
import assert from 'node:assert/strict'
import { apply, Config, inject, name } from '../index.js'
import {
  ACTIVE_POLICY,
  ACTIVE_STATUS,
  ALWAYS_RULES,
  INACTIVE_STATUS,
} from '../guidance.js'

function createFakeContext() {
  const sections = []
  let assembleHandler
  return {
    sections,
    get assembleHandler() { return assembleHandler },
    systemPrompt: {
      section(definition) {
        sections.push(definition)
        return () => {}
      },
    },
    effect(run) {
      return run()
    },
    inject(deps, callback) {
      const child = {
        effect(run) {
          return run()
        },
        settings: {
          configure(presentation, owner) {
            return () => {}
          },
        },
      }
      callback(child)
    },
    on(eventName, handler) {
      if (eventName === 'system-prompt/assemble') assembleHandler = handler
    },
  }
}

function baseSections() {
  return [
    { name: 'persona', order: 0, text: 'persona', interpolate: false },
    { name: 'timeline:planning', order: 120, text: 'timeline guidance' },
    { name: 'plan:policy', order: 500, text: 'old policy', interpolate: false },
    { name: 'plan:status', order: 501, text: 'old status', interpolate: false },
    { name: 'plan-guide:always', order: 510, text: 'old always', interpolate: false },
  ]
}

function liveConfig(overrides = {}) {
  const values = {
    enabled: true,
    alwaysRules: ALWAYS_RULES,
    planPolicy: ACTIVE_POLICY,
    activeStatus: ACTIVE_STATUS,
    inactiveStatus: INACTIVE_STATUS,
    ...overrides,
  }
  const config = {}
  for (const key of Object.keys(values)) config[key] = { get: () => values[key] }
  return { config, values }
}

test('基本导出正确，inject 只依赖 systemPrompt', () => {
  assert.equal(name, 'plan-guide')
  assert.deepEqual(inject, ['systemPrompt'])
})

test('注册常驻段 plan-guide:always，order 510，仅使用中文文案', () => {
  const ctx = createFakeContext()
  apply(ctx)
  assert.equal(ctx.sections.length, 1)
  const [always] = ctx.sections
  assert.equal(always.name, 'plan-guide:always')
  assert.equal(always.order, 510)
  assert.equal(always.interpolate, false)
  assert.equal(always.text(), ALWAYS_RULES)
  assert.match(ALWAYS_RULES, /ask_user_question/)
  assert.match(ALWAYS_RULES, /create_goal/)
  assert.match(ALWAYS_RULES, /timeline_pull/)
})

test('从未进入计划模式时保持原样', async () => {
  const ctx = createFakeContext()
  apply(ctx)
  const input = {
    sections: [
      { name: 'plan:policy', order: 500, text: '', interpolate: false },
      { name: 'plan:status', order: 501, text: '', interpolate: false },
    ],
    contexts: [],
    variables: {},
  }
  const out = await ctx.assembleHandler(null, null, async () => input)
  assert.deepEqual(out, input)
  assert.equal(out.sections.find(s => s.name === 'plan:policy').text, '')
  assert.equal(out.sections.find(s => s.name === 'plan:status').text, '')
})

test('计划模式激活时替换为完整中文规则和状态', async () => {
  const ctx = createFakeContext()
  apply(ctx)
  const input = {
    sections: baseSections().map(s => s.name === 'plan:status'
      ? { ...s, text: 'Plan mode is active. Follow the plan-mode instructions.' }
      : s),
    contexts: [],
    variables: {},
  }
  const out = await ctx.assembleHandler(null, null, async () => input)
  const policy = out.sections.find(s => s.name === 'plan:policy')
  const status = out.sections.find(s => s.name === 'plan:status')
  assert.equal(policy.text, ACTIVE_POLICY)
  assert.equal(policy.order, 500)
  assert.equal(policy.interpolate, false)
  assert.equal(status.text, ACTIVE_STATUS)
  assert.equal(status.order, 501)
  // 其他段落不变，原输入对象不被原地修改
  assert.equal(out.sections.find(s => s.name === 'timeline:planning').text, 'timeline guidance')
  assert.equal(out.sections.find(s => s.name === 'plan-guide:always').text, 'old always')
  assert.equal(input.sections.find(s => s.name === 'plan:policy').text, 'old policy')
  // 文案检查
  // 0.5.0：不再使用按任务类型固定的模板，也不要求固定章节数量、名称或顺序。
  for (const removed of [
    '【A. 开发 / 技术实现】',
    '【B. 研究 / 分析】',
    '【C. 写作 / 内容创作】',
    '【D. 策划 / 运营 / 执行】',
    '【E. 通用 / 其他】',
    '## 1. 目标与完成标准',
    '## 6. 待确认与假设',
    '## 7. 批准后执行',
    '每套模板',
    '一套模板',
    '五套',
  ]) {
    assert.ok(!ACTIVE_POLICY.includes(removed), `不应再保留固定模板内容：${removed}`)
  }
  assert.match(ACTIVE_POLICY, /不套固定模板/)
  assert.match(ACTIVE_POLICY, /不设固定章节、固定数量或固定顺序/)
  assert.match(ACTIVE_POLICY, /正文根据任务性质、复杂度和读者自行决定怎么组织/)
  assert.match(ACTIVE_POLICY, /清晰、直观、好理解/)
  assert.match(ACTIVE_POLICY, /能让人一眼明白这一节讲什么/)
  assert.match(ACTIVE_POLICY, /快速看懂并作出判断/)
  assert.match(ACTIVE_POLICY, /ask_user_question/)
  assert.match(ACTIVE_POLICY, /exit_plan_mode/)
  assert.match(ACTIVE_POLICY, /新建一棵/)
  assert.match(ACTIVE_POLICY, /pending/)
  assert.match(ACTIVE_POLICY, /retired/)
  // 0.7.0：计划开头固定为「标题 → 一句话说明 → 待办清单」，正文仍自由组织。
  const openingAt = ACTIVE_POLICY.indexOf('二、计划开头：一句话 + 待办清单')
  const bodyAt = ACTIVE_POLICY.indexOf('三、正文：说清楚、说人话、按任务灵活组织')
  assert.ok(openingAt > -1, '应有「计划开头」一节')
  assert.ok(bodyAt > openingAt, '「计划开头」应排在「正文」之前')
  for (const required of [
    '顺序不变：标题 → 一句话说明 → 「待办项」清单',
    '正文任何章节之前',
    '这个计划要做什么：',
    '待办项',
    '- [ ] 动词开头的短句',
    '约 20 字以内',
    '按需 3–7 条',
    '清晰、简短、直观',
    '与 Timeline 一一对应',
    '措辞尽量一致、顺序相同',
  ]) {
    assert.ok(ACTIVE_POLICY.includes(required), `计划开头规则缺少：${required}`)
  }
  // 示例中的清单必须出现在说明句之后。
  const summaryAt = ACTIVE_POLICY.indexOf('这个计划要做什么：把登录接口的超时改为可配置')
  const firstBoxAt = ACTIVE_POLICY.indexOf('- [ ] 定位登录超时原因')
  assert.ok(summaryAt > -1 && firstBoxAt > summaryAt, '示例应为一句话说明在前、待办清单在后')
  assert.match(ALWAYS_RULES, /待办清单/)
  assert.match(ALWAYS_RULES, /逐项推进/)
  assert.match(ACTIVE_STATUS, /待办清单/)
  assert.match(ACTIVE_STATUS, /一句话说明/)
  assert.match(ALWAYS_RULES, /不套固定模板、不硬凑章节/)
  assert.match(ALWAYS_RULES, /根据这次任务本身灵活组织内容与结构/)
  assert.match(ALWAYS_RULES, /让读者一眼看懂要做什么/)
  assert.doesNotMatch(ACTIVE_STATUS, /模板|任务类型/)
})

test('退出计划模式后撤下 plan:policy 并改用中文未激活状态', async () => {
  const ctx = createFakeContext()
  apply(ctx)
  const input = {
    sections: baseSections().map(s => s.name === 'plan:status'
      ? { ...s, text: 'Plan mode is inactive. The plan-mode instructions no longer apply.' }
      : s),
    contexts: [],
    variables: {},
  }
  const out = await ctx.assembleHandler(null, null, async () => input)
  assert.equal(out.sections.find(s => s.name === 'plan:policy').text, '')
  assert.equal(out.sections.find(s => s.name === 'plan:status').text, INACTIVE_STATUS)
  assert.match(INACTIVE_STATUS, /未激活/)
})

test('已退役段落不被改写', async () => {
  const ctx = createFakeContext()
  apply(ctx)
  const input = {
    sections: [
      { name: 'plan:policy', order: 500, text: 'retired notice', retire: true },
      { name: 'plan:status', order: 501, text: 'Plan mode is active. Follow the plan-mode instructions.' },
    ],
    contexts: [],
    variables: {},
  }
  const out = await ctx.assembleHandler(null, null, async () => input)
  const retired = out.sections.find(s => s.name === 'plan:policy')
  assert.equal(retired.text, 'retired notice')
  assert.equal(retired.retire, true)
  assert.equal(out.sections.find(s => s.name === 'plan:status').text, ACTIVE_STATUS)
})

test('Config 暴露可编辑字段并带默认值', () => {
  const parsed = Config({})
  assert.equal(parsed.enabled.get(), true)
  assert.equal(parsed.alwaysRules.get(), ALWAYS_RULES)
  assert.equal(parsed.planPolicy.get(), ACTIVE_POLICY)
  assert.equal(parsed.activeStatus.get(), ACTIVE_STATUS)
  assert.equal(parsed.inactiveStatus.get(), INACTIVE_STATUS)
  const custom = Config({ planPolicy: '我的计划规则' })
  assert.equal(custom.planPolicy.get(), '我的计划规则')
  assert.equal(custom.activeStatus.get(), ACTIVE_STATUS)
})

test('volatile 配置修改后立即作用到常驻段与计划提示', async () => {
  const { config, values } = liveConfig()
  const ctx = createFakeContext()
  apply(ctx, config)
  const always = ctx.sections[0]
  assert.equal(always.text(), ALWAYS_RULES)

  values.alwaysRules = '新的常驻规则'
  values.planPolicy = '新的计划规则'
  values.activeStatus = '新的激活状态'
  values.inactiveStatus = '新的未激活状态'
  assert.equal(always.text(), '新的常驻规则')

  const activeInput = {
    sections: baseSections().map(s => s.name === 'plan:status'
      ? { ...s, text: 'Plan mode is active. Follow the plan-mode instructions.' }
      : s),
    contexts: [],
    variables: {},
  }
  const activeOut = await ctx.assembleHandler(null, null, async () => activeInput)
  assert.equal(activeOut.sections.find(s => s.name === 'plan:policy').text, '新的计划规则')
  assert.equal(activeOut.sections.find(s => s.name === 'plan:status').text, '新的激活状态')

  const inactiveInput = {
    sections: baseSections().map(s => s.name === 'plan:status'
      ? { ...s, text: 'Plan mode is inactive. The plan-mode instructions no longer apply.' }
      : s),
    contexts: [],
    variables: {},
  }
  const inactiveOut = await ctx.assembleHandler(null, null, async () => inactiveInput)
  assert.equal(inactiveOut.sections.find(s => s.name === 'plan:policy').text, '')
  assert.equal(inactiveOut.sections.find(s => s.name === 'plan:status').text, '新的未激活状态')
})

test('关闭总开关后不注入常驻规则，也不改写 plan 段落', async () => {
  const { config, values } = liveConfig({ enabled: false })
  const ctx = createFakeContext()
  apply(ctx, config)
  const always = ctx.sections[0]
  assert.equal(always.text(), '')
  values.alwaysRules = '任意自定义'
  assert.equal(always.text(), '')

  const input = {
    sections: baseSections().map(s => s.name === 'plan:status'
      ? { ...s, text: 'Plan mode is active. Follow the plan-mode instructions.' }
      : s),
    contexts: [],
    variables: {},
  }
  const out = await ctx.assembleHandler(null, null, async () => input)
  assert.equal(out, input)
  assert.equal(out.sections.find(s => s.name === 'plan:policy').text, 'old policy')
  assert.equal(out.sections.find(s => s.name === 'plan:status').text, 'Plan mode is active. Follow the plan-mode instructions.')

  values.enabled = true
  assert.equal(always.text(), '任意自定义')
})
