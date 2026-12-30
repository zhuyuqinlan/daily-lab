import { onMounted, onBeforeUnmount, watch, nextTick } from 'vue'
import { useRoute, useData } from 'vitepress'
import { pageKey } from '../data/curriculum'

/**
 * 接管 VitePress 默认侧边栏折叠逻辑：
 * 默认 VPSidebarItem 只要分组内任一子项（含不同 #hash）指向当前页就会把所有章展开、且所有子项都高亮。
 * 这里改为：仅展开「当前所在章」，小节链接只在 hash 真正匹配时高亮；用户手动展开/收起优先。
 * 所有状态仅存在内存与 DOM class，不写入任何持久化存储。
 */
export function useTreeSidebar() {
  const route = useRoute()
  const { hash } = useData()

  // 记录当前页面内用户手动开合过的章节 DOM 元素
  const manualSections = new WeakSet<HTMLElement>()
  let currentPageKey = ''
  let detachClick: (() => void) | null = null

  function resolveKey(href: string): string {
    try {
      const u = new URL(href, window.location.origin)
      const base = (import.meta.env.BASE_URL || '/').replace(/\/$/, '')
      let p = u.pathname
      if (base && base !== '/' && p.startsWith(base)) {
        p = '/' + p.slice(base.length)
      }
      return pageKey(p)
    } catch {
      return ''
    }
  }

  function currentKey(): string {
    const p = (route.path || '').replace(/\.html$/, '')
    return pageKey(p || '/')
  }

  function sync() {
    const aside = document.querySelector<HTMLElement>('aside.VPSidebar')
    if (!aside) return
    const pageK = currentKey()
    const pageChanged = pageK !== currentPageKey
    currentPageKey = pageK

    // 顶层分组（level-0）：只展开包含当前页面或文档树导航的组
    const groups = Array.from(aside.querySelectorAll<HTMLElement>('.VPSidebarItem.level-0'))
    for (const g of groups) {
      const hasCurrent = !!pageK && Array.from(g.querySelectorAll<HTMLAnchorElement>('.items a[href]')).some(
        (a) => resolveKey(a.getAttribute('href') || '') === pageK
      )
      if (hasCurrent || g.querySelector('a[href$="/docs"]')) {
        g.classList.remove('collapsed')
      }
    }

    // 章节项（带 .items 子项的可折叠项）
    const chapterItems = Array.from(aside.querySelectorAll<HTMLElement>('.VPSidebarItem'))
      .filter((el) => el.querySelector(':scope > .item') && el.querySelector(':scope > .items'))

    for (const el of chapterItems) {
      // 找出本章根链接（第一个直接子 .item 里的 a）
      const rootLink = el.querySelector<HTMLAnchorElement>(':scope > .item a[href]')
      const subLinks = Array.from(el.querySelectorAll<HTMLAnchorElement>(':scope > .items a[href]'))

      if (pageChanged || !manualSections.has(el)) {
        if (!rootLink) {
          // 纯分组标题（如阶段标题或无链接组），保持展开
          el.classList.remove('collapsed')
        } else {
          const belongsHere = resolveKey(rootLink.getAttribute('href') || '') === pageK
          el.classList.toggle('collapsed', !belongsHere)
        }
      }

      // 精确高亮：根链接仅在当前无 hash 时高亮；小节链接仅在其 hash 与当前 hash 一致时高亮
      const curHash = decodeURIComponent(hash.value || '')
      if (rootLink) {
        const rootWrap = rootLink.closest('.VPSidebarItem')
        if (rootWrap === el) {
          el.classList.toggle('is-active', !curHash)
        }
      }
      for (const a of subLinks) {
        const u = new URL(a.getAttribute('href') || '', window.location.origin)
        const linkHash = decodeURIComponent(u.hash || '')
        const itemEl = a.closest('.VPSidebarItem')
        if (!itemEl) continue
        const active = !!curHash && linkHash === curHash
        itemEl.classList.toggle('is-active', active)
        itemEl.classList.toggle('kb-hash-active', active)
      }
      // 父级分组/章节项只保留「展开指向当前页」的状态，去掉原生 has-active 的批量蓝色文字染色
      // （原生 CSS 里 .has-active .text 会把本章全部小节都染成主题色）
      if (el.querySelector(':scope > .items')) {
        el.classList.remove('has-active')
      }
    }
  }

  function onCaptureClick(e: MouseEvent) {
    const aside = document.querySelector<HTMLElement>('aside.VPSidebar')
    if (!aside || !aside.contains(e.target as Node)) return
    const target = e.target as HTMLElement | null
    if (!target) return

    const caret = target.closest<HTMLElement>('.caret')
    if (caret) {
      // 让 VitePress 自己切 collapsed，但我们记住用户手动操作过，避免下次 hash 同步又被覆盖
      const host = caret.closest<HTMLElement>('.VPSidebarItem')
      if (host && host.querySelector(':scope > .items')) {
        manualSections.add(host)
      }
      return
    }

    // 点在非 <a> 的可折叠标题栏空白/文字区域：阻止 VitePress 冒泡切换，自己精确切换并记录手动状态
    const itemBar = target.closest<HTMLElement>('.item')
    if (!itemBar || target.closest('a')) return
    const host = itemBar.parentElement as HTMLElement | null
    if (!host || !host.querySelector(':scope > .items')) return

    e.preventDefault()
    e.stopPropagation()
    manualSections.add(host)
    host.classList.toggle('collapsed')
  }

  watch([() => route.path, hash], () => {
    nextTick(() => {
      requestAnimationFrame(() => sync())
    })
  })

  onMounted(() => {
    nextTick(() => {
      sync()
      setTimeout(sync, 120)
    })
    document.addEventListener('click', onCaptureClick, true)
    detachClick = () => document.removeEventListener('click', onCaptureClick, true)
  })

  onBeforeUnmount(() => {
    detachClick?.()
  })
}
