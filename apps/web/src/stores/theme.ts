import { defineStore } from 'pinia'
import { computed, ref, watch } from 'vue'

export type Theme = 'light' | 'dark'
const STORAGE_KEY = 'jh-theme' // also read by the pre-paint script in index.html
const THEME_COLORS: Record<Theme, string> = { dark: '#08080b', light: '#f6f6f7' }

function readSaved(): Theme | null {
  try {
    const v = localStorage.getItem(STORAGE_KEY)
    return v === 'light' || v === 'dark' ? v : null
  } catch {
    return null
  }
}

/**
 * Light/dark theme. Follows the OS setting until the user picks one, then
 * remembers that choice in this browser.
 */
export const useThemeStore = defineStore('theme', () => {
  const media = window.matchMedia('(prefers-color-scheme: dark)')
  const system = ref<Theme>(media.matches ? 'dark' : 'light')
  media.addEventListener('change', (e) => (system.value = e.matches ? 'dark' : 'light'))

  /** The user's explicit choice, or null to follow the system. */
  const preference = ref<Theme | null>(readSaved())
  const theme = computed<Theme>(() => preference.value ?? system.value)

  let transitionTimer: ReturnType<typeof setTimeout> | undefined
  function apply(t: Theme, animate: boolean) {
    const root = document.documentElement
    if (animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      root.classList.add('theme-transition')
      clearTimeout(transitionTimer)
      transitionTimer = setTimeout(() => root.classList.remove('theme-transition'), 350)
    }
    root.dataset.theme = t
    root.style.colorScheme = t
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', THEME_COLORS[t])
  }
  apply(theme.value, false)
  watch(theme, (t) => apply(t, true))

  function set(t: Theme | null) {
    preference.value = t
    try {
      if (t) localStorage.setItem(STORAGE_KEY, t)
      else localStorage.removeItem(STORAGE_KEY)
    } catch {
      // Storage unavailable (private mode etc.): the choice lasts for this session only.
    }
  }

  const toggle = () => set(theme.value === 'dark' ? 'light' : 'dark')

  return { theme, preference, set, toggle }
})
