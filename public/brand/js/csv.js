// Excel 兼容 UTF-8。对逗号、双引号、换行和可能执行为公式的前缀做统一处理。
export function csvText(rows) {
  function quote(value) {
    const raw = String(value);
    const safe = /^\s*[=+@-]/u.test(raw) ? "'" + raw : raw;
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  return '\uFEFF' + rows.map(row => row.map(quote).join(',')).join('\r\n');
}
