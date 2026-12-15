import schema from './schema.json' with { type: 'json' }

function keys(value, expected, path) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== expected.length || expected.some(k => !Object.hasOwn(value,k))) {
    throw new Error(path + ' 字段缺失或多余')
  }
}

export function validate(data) {
  keys(data, Object.keys(schema), '配置')
  for (const [group, {fields,text = {}}] of Object.entries(schema)) {
    const names = Object.keys(fields)
    if (group === 'growth') names.push('thresholds')
    keys(data[group], [...names, ...Object.keys(text)], group)
    for (const [key, [label, tokens]] of Object.entries(text)) {
      const value = data[group][key]
      const limit = key.toLowerCase().endsWith('name') ? 12 : 100
      if (typeof value !== 'string' || !value.trim() || value.length > limit)
        throw new Error(group + ' · ' + label + ' 需填写 1 至 ' + limit + ' 个字符')
      const actual = value.match(/\{[^{}]*\}/g) ?? []
      if (actual.sort().join() !== [...tokens].sort().join() || /[{}]/.test(value.replace(/\{[^{}]*\}/g,'')))
        throw new Error(label + ' 需保留变量 ' + tokens.join(' '))
    }
    for (const [key, [label,min,max,step]] of Object.entries(fields)) {
      const n = data[group][key]
      const ticks = (n-min)/step
      if (!Number.isFinite(n) || n < min || n > max || Math.abs(ticks-Math.round(ticks)) > 1e-7)
        throw new Error(group + ' · ' + label + ' 应在 ' + min + ' 至 ' + max + ' 之间，步长 ' + step)
    }
  }
  const {growth, economy, dual, burst, fire} = data
  const xp = growth.thresholds
  if (!Array.isArray(xp) || xp.length !== 10 || xp[0] !== 0 ||
      xp.some((n,i) => !Number.isSafeInteger(n) || (i && n <= xp[i-1])))
    throw new Error('等级经验必须从 0 开始，10 项整数严格递增')
  if (economy.common > economy.rare) throw new Error('普通累计概率不能超过稀有累计概率')
  if ([dual,burst].some(w => w.interval - 4*w.gain < .0099999) || fire.interval - 10*fire.step < .0099999)
    throw new Error('成长后的攻击间隔不能小于 0.01 秒')
}
