// 用稳定的英文城市名引用数据，不依赖 JSON 排序。素材位置由 imageIndex 指定。
export function createCatalog({
  routes,
  cities,
  categories,
  orbit
}, zones) {
  const locations = new Map(zones.map(z => [z.city, z]));
  const groups = {
    reels: new Map(orbit.reels.map(row => [row.city, {
      ...row, imageIndex:row.asset, headline:row.hook, translation:row.meaning
    }])),
    cities: new Map(cities.map(v => [v.city, v])),
    categories: new Map(categories.map(v => [v.city, v]))
  };

  function routeCities(route) {
    return routes[route].cities.map(key => locations.get(key)).filter(Boolean);
  }

  function isShowcase(route) {
    return routes[route].collection !== 'cities';
  }

  function copy(city, route) {
    const entry = groups[routes[route].collection].get(city);
    if (!entry) return null;
    return {
      ...entry,
      category: entry.category ?? '精华 · ' + entry.language
    };
  }
  return {
    routeCities,
    isShowcase,
    copy
  };
}
