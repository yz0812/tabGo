<script setup lang="ts">
import { computed, onBeforeUnmount, ref, type Component } from 'vue';
import { browser } from 'wxt/browser';
import AppIcon from '@/components/AppIcon.vue';
import DataView from './views/DataView.vue';
import ExtensionsView from './views/ExtensionsView.vue';
import GroupWhitelistView from './views/GroupWhitelistView.vue';
import OverviewView from './views/OverviewView.vue';
import RulesView from './views/RulesView.vue';
import SettingsView from './views/SettingsView.vue';
import WhitelistView from './views/WhitelistView.vue';

type IconName = InstanceType<typeof AppIcon>['$props']['name'];

const routes: { path: string; label: string; icon: IconName; component: Component }[] = [
  { path: '/overview', label: '概览', icon: 'window', component: OverviewView },
  { path: '/rules', label: '分组规则', icon: 'tag', component: RulesView },
  { path: '/group-whitelist', label: '分组白名单', icon: 'shield', component: GroupWhitelistView },
  { path: '/whitelist', label: '网站白名单', icon: 'globe', component: WhitelistView },
  { path: '/extensions', label: '扩展与特殊页', icon: 'puzzle', component: ExtensionsView },
  { path: '/settings', label: '设置', icon: 'cog', component: SettingsView },
  { path: '/data', label: '数据管理', icon: 'database', component: DataView },
];

const descriptions: Record<string, string> = {
  '/overview': '查看所有窗口和标签页。批量操作会跳过受保护的分组。',
  '/rules': '为网站指定分组名称，或将多个网站整理到同一组。',
  '/group-whitelist': '组名包含任一关键词时，TabGo 会保留组内标签，跳过整理、折叠和启动清理。',
  '/whitelist': '按域名排除不需要自动分组的网站。',
  '/extensions': '选择参与分组的浏览器扩展和特殊页面。',
  '/settings': '调整自动分组、排列方式和搜索快捷键。',
  '/data': '备份、迁移或恢复 TabGo 的规则和偏好设置。',
};

function parseHash() {
  const [path, query = ''] = location.hash.replace(/^#/, '').split('?');
  return { path: routes.some((r) => r.path === path) ? path : '/overview', query: new URLSearchParams(query) };
}

const route = ref(parseHash());
const onHashChange = () => (route.value = parseHash());
window.addEventListener('hashchange', onHashChange);
onBeforeUnmount(() => window.removeEventListener('hashchange', onHashChange));

const current = computed(() => routes.find((r) => r.path === route.value.path)!);
const version = browser.runtime.getManifest().version;
</script>

<template>
  <div class="min-h-screen md:flex">
    <aside class="flex shrink-0 flex-col border-b border-slate-200 bg-white p-4 md:sticky md:top-0 md:h-screen md:w-52 md:overflow-y-auto md:border-r md:border-b-0 md:py-7 lg:w-60 lg:px-5 dark:border-slate-700 dark:bg-slate-800">
      <div class="mb-4 flex items-center gap-3 px-2 md:mb-9">
        <img src="/brand.svg" class="size-9" alt="" />
        <div>
          <div class="text-xl leading-tight font-bold tracking-tight">TabGo</div>
          <span class="muted text-xs">标签页管理</span>
        </div>
      </div>
      <nav aria-label="主导航" class="flex flex-wrap gap-1 md:flex-1 md:flex-col md:flex-nowrap">
        <a
          v-for="item in routes"
          :key="item.path"
          :href="`#${item.path}`"
          :aria-current="item.path === route.path ? 'page' : undefined"
          class="flex items-center gap-2 rounded-xl px-2.5 py-2 transition-colors md:gap-3 md:px-4 md:py-3"
          :class="item.path === route.path
            ? 'bg-[#e6eaff] font-semibold text-indigo-800 dark:bg-indigo-900/55 dark:text-indigo-200'
            : 'text-slate-600 hover:bg-mist dark:text-slate-300 dark:hover:bg-slate-700'"
        >
          <AppIcon :name="item.icon" :size="18" />
          {{ item.label }}
        </a>
      </nav>
      <div class="muted mt-6 hidden justify-between border-t border-slate-200 px-3 pt-5 text-xs md:flex dark:border-slate-700">
        TabGo <span class="font-mono">v{{ version }}</span>
      </div>
    </aside>

    <main class="min-w-0 flex-1 p-4 sm:p-6 lg:p-10">
      <div class="mx-auto max-w-6xl">
        <header class="mb-6 flex items-center justify-between gap-4"
          :class="route.path === '/group-whitelist' && 'card px-6 py-5'">
          <div>
            <h1 class="text-2xl font-bold tracking-tight lg:text-[28px]">{{ current.label }}</h1>
            <p class="muted mt-2 leading-relaxed">{{ descriptions[current.path] }}</p>
          </div>
          <img v-if="route.path === '/group-whitelist'" src="/group-shield.svg" class="hidden w-28 sm:block" alt="" />
        </header>
        <KeepAlive>
          <component :is="current.component" :key="current.path" :query="route.query" />
        </KeepAlive>
      </div>
    </main>
  </div>
</template>
