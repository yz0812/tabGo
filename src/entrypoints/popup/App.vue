<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { browser, type Browser } from 'wxt/browser';
import AppIcon from '@/components/AppIcon.vue';
import FavIcon from '@/components/FavIcon.vue';
import ToggleSwitch from '@/components/ToggleSwitch.vue';
import { useBrowserTabs } from '@/composables/useBrowserTabs';
import { groupKeyword, matchesGroup, normalizeGroupKeywords } from '@/utils/groupWhitelist';
import { useSettings } from '@/composables/useSettings';
import type { GroupResolution } from '@/utils/grouping';
import { sendMessage, type WindowAction } from '@/utils/messages';
import { openDashboard } from '@/utils/navigation';
import {
  addToWhitelist,
  assignDomainToGroup,
  removeDomainFromGroups,
  removeFromWhitelist,
  updateSetting,
} from '@/utils/settings';

const { settings, set } = useSettings();

const tab = ref<Browser.tabs.Tab>();
const { tabs, groups } = useBrowserTabs();
const currentGroup = computed(() => {
  const current = tabs.value.find((item) => item.id === tab.value?.id);
  return groups.value.find((group) => group.id === current?.groupId);
});
const protectedGroup = computed(() => matchesGroup(currentGroup.value?.title, settings.groupWhitelist));

async function protectGroup() {
  const keyword = groupKeyword(currentGroup.value?.title ?? '');
  if (keyword) await updateSetting('groupWhitelist', (list) => normalizeGroupKeywords([...list, keyword]));
}

const site = ref<GroupResolution | null>(null);
const groupNameInput = ref('');
const busy = ref<string | null>(null);

const groupNameOptions = computed(() => Object.keys(settings.groupNames).sort());
const isWeb = computed(() => /^https?:/.test(tab.value?.url ?? ''));
const isExtension = computed(() => /^(chrome-)?extension:/.test(tab.value?.url ?? ''));

async function resolveCurrent() {
  if (!tab.value?.url) return;
  site.value = await sendMessage('resolveUrl', { url: tab.value.url });
  const alias = site.value?.aliasRule;
  groupNameInput.value = alias
    ? Object.entries(settings.groupNames).find(([, domains]) => domains.includes(alias))?.[0] ?? ''
    : '';
}

void browser.tabs.query({ active: true, currentWindow: true }).then(([active]) => {
  tab.value = active;
  void resolveCurrent();
});

// 规则变化后（包括本页的操作）重新计算当前网站状态
watch(
  () => [settings.groupNames, settings.whitelist, settings.extensionWhitelist, settings.subdomainEnabled],
  () => void resolveCurrent(),
  { deep: true },
);

async function saveGroupName() {
  const name = groupNameInput.value.trim();
  if (!site.value?.key || !name) return;
  await assignDomainToGroup(site.value.key, name);
}

async function resetGroupName() {
  if (site.value?.aliasRule) await removeDomainFromGroups(site.value.aliasRule);
}

async function toggleWhitelist() {
  if (!site.value?.key) return;
  if (site.value.whitelistRule) await removeFromWhitelist(site.value.whitelistRule);
  else await addToWhitelist(site.value.key);
}

async function toggleExtensionWhitelist() {
  const id = site.value?.key;
  if (!id) return;
  await updateSetting('extensionWhitelist', (list) =>
    list.includes(id) ? list.filter((item) => item !== id) : [...list, id],
  );
}

async function run(type: WindowAction) {
  busy.value = type;
  try {
    await sendMessage('windowAction', { type, windowId: tab.value?.windowId });
  } finally {
    busy.value = null;
  }
}

const actions: { type: WindowAction; label: string; icon: 'bolt' | 'collapse' | 'expand' | 'unlink' }[] = [
  { type: 'regroup', label: '立即分组', icon: 'bolt' },
  { type: 'collapseAll', label: '全部折叠', icon: 'collapse' },
  { type: 'expandAll', label: '全部展开', icon: 'expand' },
  { type: 'ungroupAll', label: '取消分组', icon: 'unlink' },
];

const toggles = [
  { key: 'subdomainEnabled', label: '按子域名分组' },
  { key: 'groupTop', label: '分组排在最前' },
  { key: 'accordion', label: '手风琴模式' },
  { key: 'enableTabSearch', label: '页面内标签搜索' },
] as const;

async function open(hash = '') {
  await openDashboard(hash);
  window.close();
}
</script>

<template>
  <div class="w-[360px] space-y-3 p-4">
    <header class="flex items-center gap-2">
      <img src="/brand.svg" class="size-7" alt="" />
      <span class="text-lg font-bold tracking-tight">TabGo</span>
      <button class="btn btn-ghost ml-auto p-2" title="打开设置" @click="open('/settings')">
        <AppIcon name="cog" :size="19" />
      </button>
    </header>

    <section class="card p-3.5">
      <div class="flex items-center gap-2.5">
        <div class="stat-icon size-9">
          <FavIcon v-if="tab?.favIconUrl" :src="tab.favIconUrl" :size="19" />
          <AppIcon v-else name="globe" :size="20" />
        </div>
        <div class="min-w-0 flex-1">
          <div class="truncate font-semibold">{{ site?.key ?? '当前页面' }}</div>
          <div class="muted truncate text-xs" :title="currentGroup?.title">
            {{ currentGroup ? currentGroup.title || '未命名分组' : '未分组' }}
          </div>
        </div>
        <button v-if="protectedGroup" class="protection-badge" title="管理分组白名单" @click="open('/group-whitelist')">
          <AppIcon name="shield" :size="14" />已保护
        </button>
        <button v-else-if="currentGroup?.title" class="btn btn-secondary px-2 text-xs" @click="protectGroup">
          <AppIcon name="shield" :size="14" />保护此组
        </button>
      </div>
      <div class="muted mt-2 truncate text-xs">
        <template v-if="protectedGroup">分组白名单已生效，整理时保留组内标签。</template>
        <template v-else-if="site?.whitelistRule">网站白名单 · {{ site.whitelistRule }}</template>
        <template v-else-if="!site?.name">此页面不参与分组</template>
        <template v-else-if="matchesGroup(site.name, settings.groupWhitelist)">目标组「{{ site.name }}」受保护，跳过分组</template>
        <template v-else>按{{ site.aliasRule ? '自定义规则' : '默认规则' }}归入「{{ site.name }}」</template>
      </div>

      <!-- 网页：设置分组名称 / 白名单 -->
      <div v-if="isWeb && site?.key" class="mt-3 space-y-2">
        <form v-if="!site.whitelistRule" class="flex gap-2" @submit.prevent="saveGroupName">
          <input
            v-model="groupNameInput"
            list="group-name-options"
            class="input"
            :placeholder="`自定义分组名，默认「${site.managedName}」`"
          />
          <datalist id="group-name-options">
            <option v-for="name in groupNameOptions" :key="name" :value="name" />
          </datalist>
          <button class="btn btn-primary" :disabled="!groupNameInput.trim()">保存</button>
        </form>
        <div class="flex gap-2">
          <button class="btn btn-secondary flex-1" @click="toggleWhitelist">
            <AppIcon name="shield" />
            {{ site.whitelistRule ? '移出网站白名单' : '加入网站白名单' }}
          </button>
          <button v-if="site.aliasRule && !site.whitelistRule" class="btn btn-secondary flex-1" @click="resetGroupName">
            恢复默认名称
          </button>
        </div>
      </div>

      <!-- 扩展页面 -->
      <div v-else-if="isExtension && site?.key" class="mt-3">
        <button class="btn btn-secondary w-full" @click="toggleExtensionWhitelist">
          <AppIcon name="puzzle" />
          {{ settings.extensionWhitelist.includes(site.key) ? '恢复参与分组' : '此扩展不参与分组' }}
        </button>
      </div>
    </section>

    <!-- 窗口操作 -->
    <section class="grid grid-cols-4 gap-1.5">
      <button
        v-for="action in actions"
        :key="action.type"
        class="flex flex-col items-center gap-1.5 rounded-xl px-1 py-2.5 text-xs font-medium transition-colors disabled:opacity-60"
        :class="action.type === 'regroup' ? 'bg-brand text-white hover:bg-indigo-700' : 'card hover:border-indigo-400 hover:text-indigo-600 dark:hover:text-indigo-300'"
        :disabled="busy !== null"
        @click="run(action.type)"
      >
        <AppIcon :name="action.icon" :size="18" />
        {{ action.label }}
      </button>
    </section>

    <!-- 常用开关 -->
    <section class="card divide-y divide-slate-100 dark:divide-slate-700">
      <label
        v-for="toggle in toggles"
        :key="toggle.key"
        class="flex items-center justify-between px-4 py-2 text-sm"
      >
        {{ toggle.label }}
        <ToggleSwitch
          :model-value="settings[toggle.key]"
          :label="toggle.label"
          @update:model-value="set(toggle.key, $event)"
        />
      </label>
    </section>

    <footer class="flex items-center justify-between px-1 text-xs">
      <button class="muted hover:text-indigo-600 dark:hover:text-indigo-300" @click="open('/rules')">分组规则</button>
      <button class="muted hover:text-indigo-600 dark:hover:text-indigo-300" @click="open('/group-whitelist')">分组白名单</button>
      <button class="muted hover:text-indigo-600 dark:hover:text-indigo-300" @click="open('/whitelist')">网站白名单</button>
      <button class="btn btn-ghost px-0 text-xs font-semibold text-brand dark:text-indigo-300" @click="open()">
        控制台<AppIcon name="external" :size="14" />
      </button>
    </footer>
  </div>
</template>
