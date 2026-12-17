// IANA 数据只提供位置和标识。实际偏移、夏令时按运行环境的 Intl 规则计算。
// 圣保罗与里约共享时区但保留各自坐标，不能用 timeZone 作为城市主键。
export function createZones(rows, cities) {
  const cn = new Intl.DisplayNames(['zh-CN'], {
      type: 'region'
    }),
    en = new Intl.DisplayNames(['en'], {
      type: 'region'
    });
  const zones = rows.map(({
    countryCode: iso,
    timeZone: tz,
    longitude: x,
    latitude: y,
    city: name
  }) => {
    const city = name || tz.split('/').pop().replaceAll('_', ' '),
      country = cn.of(iso),
      title = cities[city] || city;
    let fmt;
    try {
      fmt = new Intl.DateTimeFormat('sv-SE', {
        timeZone: tz,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        hourCycle: 'h23'
      });
    } catch {
      return null;
    }
    return {
      iso,
      tz,
      x,
      y,
      city,
      country,
      title,
      fmt,
      key: [iso, tz, city, country, title, en.of(iso)].join(' ').toLowerCase()
    };
  }).filter(Boolean);
  return zones;
}
export const local = (z, d) => z.fmt.format(d).replace(' ', 'T');
// 将目标墙上时间先视为 UTC，再用格式化后与目标的差值迭代校准。
// 遇到春季跳过的分钟就检查下一天。回拨日按 V5 原算法选择其中一个时刻。
export function next(z, time, now = Date.now()) {
  if (!time) return null;
  const ymd = local(z, now).slice(0, 10);
  for (let i = 0; i < 3; i++) {
    const day = new Date(Date.parse(ymd + 'T00:00Z') + 86400000 * i).toISOString().slice(0, 10);
    const target = day + 'T' + time;
    let t = Date.parse(target + 'Z');
    for (let n = 0; n < 4; n++) t += Date.parse(target + 'Z') - Date.parse(local(z, t) + 'Z');
    if (t > now && local(z, t) === target) return t;
  }
  return null;
}
export const stamp = (z, t) => local(z, t).slice(5).replace('T', ' ');
