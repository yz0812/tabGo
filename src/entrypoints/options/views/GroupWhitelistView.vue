<script setup lang="ts">
import { computed, ref } from 'vue';
import AppIcon from '@/components/AppIcon.vue';
import { useBrowserTabs } from '@/composables/useBrowserTabs';
import { useSettings } from '@/composables/useSettings';
import { GROUP_COLOR_HEX } from '@/utils/colors';
import { groupKeyword, matchesGroup, normalizeGroupKeywords } from '@/utils/groupWhitelist';
import { updateSetting } from '@/utils/settings';

defineProps<{ query: URLSearchParams }>();

const { settings } = useSettings();
const { windows } = useBrowserTabs();
const input = ref('');
const message = ref('');
const busy = ref(false);

const groups = computed(() => windows.value.flatMap((win) =>
  win.groups.filter(({ group }) => group.title?.trim()).map(({ group, tabs }) => ({
    id: group.id,
    title: group.title!,
    keyword: groupKeyword(group.title!),
    color: GROUP_COLOR_HEX[group.color],
    count: tabs.length,
    protected: matchesGroup(group.title, settings.groupWhitelist),
  })),
));
const protectedGroups = computed(() => groups.value.filter((group) => group.protected));
const stats = computed(() => [
  { label: '白名单关键词', value: settings.groupWhitelist.length, icon: 'tag' },
  { label: '命中分组', value: protectedGroups.value.length, icon: 'squares' },
  { label: '受保护标签页', value: protectedGroups.value.reduce((sum, group) => sum + group.count, 0), icon: 'shield' },
] as const);

async function changeKeyword(value: string, remove = false) {
  const keyword = value.trim();
  if (!keyword || busy.value) return;
  busy.value = true;
  try {
    let duplicate = false;
    await updateSetting('groupWhitelist', (current) => {
      if (remove) return current.filter((item) => item !== keyword);
      const next = normalizeGroupKeywords([...current, keyword]);
      duplicate = next.length === current.length;
      return next;
    });
    message.value = duplicate ? '关键词已存在' : remove ? '已移除关键词' : '已添加关键词';
    if (!remove && value === input.value) input.value = '';
  } catch {
    message.value = '保存失败，请检查同步存储空间或稍后再试。';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="grid grid-cols-3 gap-2 sm:gap-4">
    <div v-for="stat in stats" :key="stat.label" class="card flex items-center justify-between gap-2 p-3 sm:px-5 sm:py-4">
      <div>
        <div class="muted text-xs sm:text-sm">{{ stat.label }}</div>
        <div class="mt-1 text-2xl font-semibold tabular-nums">{{ stat.value }}</div>
      </div>
      <div class="stat-icon max-lg:hidden"><AppIcon :name="stat.icon" :size="21" /></div>
    </div>
  </div>

  <div class="mt-6 grid items-start gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)]">
    <div class="min-w-0 space-y-5">
      <form class="card p-5" @submit.prevent="changeKeyword(input)">
        <label for="keyword" class="text-base font-semibold">添加保护关键词</label>
        <div class="mt-4 flex gap-2">
          <input id="keyword" v-model="input" class="input flex-1" placeholder="输入分组名的一部分，如 Muse" @input="message = ''" />
          <button class="btn btn-primary px-4" :disabled="busy || !input.trim()"><AppIcon name="plus" />添加</button>
        </div>
        <p class="muted mt-3 text-xs leading-relaxed">忽略大小写，Muse 可匹配「▶️ Muse · 2」。助手改名后，请添加新名字。</p>
        <p v-if="message" role="status" class="mt-2 text-xs font-medium">{{ message }}</p>
      </form>

      <section class="card">
        <h2 class="flex items-center gap-2 px-5 py-4 text-base font-semibold">
          白名单关键词 <span class="chip">{{ settings.groupWhitelist.length }}</span>
        </h2>
        <ul>
          <li v-for="keyword in settings.groupWhitelist" :key="keyword" class="flex items-center gap-3 border-t border-slate-100 px-5 py-3 dark:border-slate-700">
            <AppIcon name="tag" class="text-brand dark:text-indigo-300" />
            <span class="min-w-0 flex-1 font-medium wrap-anywhere">{{ keyword }}</span>
            <span class="muted text-xs">匹配 {{ groups.filter((group) => matchesGroup(group.title, [keyword])).length }} 组</span>
            <button class="btn btn-danger p-2" :title="`移除关键词 ${keyword}`" :disabled="busy" @click="changeKeyword(keyword, true)">
              <AppIcon name="trash" />
            </button>
          </li>
        </ul>
        <p v-if="!settings.groupWhitelist.length" class="muted px-5 pb-6">暂无关键词，可从已打开的分组添加。</p>
      </section>
    </div>

    <aside class="card min-w-0">
      <div class="border-b border-slate-100 p-5 dark:border-slate-700">
        <h2 class="flex items-center gap-2 text-base font-semibold">已命名分组 <span class="chip">{{ groups.length }}</span></h2>
        <p class="muted mt-1.5 text-xs">点击加号，将分组名称加入白名单。</p>
      </div>
      <ul class="max-h-[55vh] overflow-y-auto py-2">
        <li v-for="group in groups" :key="group.id" class="flex items-center gap-3 px-5 py-3">
          <span class="size-2.5 shrink-0 rounded-full" :style="{ background: group.color }" />
          <div class="min-w-0 flex-1">
            <div class="truncate font-medium" :title="group.title">{{ group.title }}</div>
            <div class="muted mt-0.5 text-xs">{{ group.count }} 个标签页</div>
          </div>
          <span v-if="group.protected" class="protection-badge"><AppIcon name="shield" :size="14" />已保护</span>
          <button v-else class="btn btn-secondary p-2" :title="`添加关键词 ${group.keyword}`" :disabled="busy || !group.keyword" @click="changeKeyword(group.keyword)">
            <AppIcon name="plus" />
          </button>
        </li>
        <li v-if="!groups.length" class="muted px-5 py-8 text-center">当前没有已命名的分组</li>
      </ul>
    </aside>
  </div>
</template>
