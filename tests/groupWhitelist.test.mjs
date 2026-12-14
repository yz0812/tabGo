import assert from 'node:assert/strict';
import test from 'node:test';
import { groupKeyword, matchesGroup, normalizeGroupKeywords } from '../src/utils/groupWhitelist.ts';

test('组名包含关键词即可，忽略大小写和关键词两端空格', () => {
  assert.ok(matchesGroup('▶️ mUsE · 2\u2060\ufe00\ufe01\ufe02\ufe03', ['工作', ' Muse ']));
  assert.ok(matchesGroup('个人 · 研究资料', ['研究']));
  assert.equal(matchesGroup('工作', ['   ', 'Muse']), false);
  assert.equal(matchesGroup(undefined, ['Muse']), false);
  assert.equal(matchesGroup('Muse', []), false);
  assert.equal(matchesGroup('Muse', ['.*']), false);
});

test('保留第一个关键词的拼写和内部空格', () => {
  assert.deepEqual(normalizeGroupKeywords([' Muse ', 'MUSE', '', '  ', '我的 助手', '我的助手']),
    ['Muse', '我的 助手', '我的助手']);
});

test('快捷添加 Muse 分组时提取稳定名称，适配改名、状态和任务数量变化', () => {
  const name = groupKeyword('⏳ 我的 助手 · 12\u2060\ufe00\ufe01\ufe02\ufe03');
  assert.equal(name, '我的 助手');
  assert.ok(matchesGroup('⏸️ 我的 助手', [name]));
  assert.equal(groupKeyword('▶️ Muse · 2'), 'Muse');
  assert.equal(groupKeyword('项目 · 2'), '项目 · 2');
});
