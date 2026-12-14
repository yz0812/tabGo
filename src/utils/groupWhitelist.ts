/** 保留用户输入的大小写和内部空格，忽略空项和大小写重复项。 */
export function normalizeGroupKeywords(values: readonly string[]): string[] {
  const keywords = new Map<string, string>();
  for (const value of values) {
    const keyword = value.trim();
    const key = keyword.toLowerCase();
    if (key && !keywords.has(key)) keywords.set(key, keyword);
  }
  return [...keywords.values()];
}

export function matchesGroup(title: string | undefined, keywords: readonly string[]): boolean {
  if (!title) return false;
  const name = title.toLowerCase();
  return keywords.some((keyword) => !!keyword.trim() && name.includes(keyword.trim().toLowerCase()));
}

/** Muse 的状态、任务数和末尾的不可见标记会变化。快捷添加只取稳定的助手名。 */
export function groupKeyword(title: string): string {
  const visible = title.replace(/\u2060[\uFE00-\uFE0F]{4}$/u, '').trim();
  const muse = visible.match(/^(?:⏳|▶|⏸|✅|❌|⏹)\uFE0F?\s+(.+?)(?: · \d+)?$/u);
  return muse?.[1]?.trim() || visible;
}
