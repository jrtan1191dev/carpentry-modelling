import { Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'

type Theme = 'dark' | 'light'

function getMetaTheme(): Theme {
  const el = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
  return el?.content === 'light' ? 'light' : 'dark'
}

function applyTheme(next: Theme) {
  const el = document.querySelector<HTMLMetaElement>('meta[name="color-scheme"]')
  if (el) el.content = next
  try {
    localStorage.setItem('color-scheme', next)
  } catch {
    // ignore storage errors in restricted contexts
  }
}

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(getMetaTheme)

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'color-scheme' && (e.newValue === 'light' || e.newValue === 'dark')) {
        applyTheme(e.newValue)
        setTheme(e.newValue)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const isDark = theme === 'dark'

  return (
    <button
      type="button"
      aria-pressed={isDark}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={() => {
        const next: Theme = isDark ? 'light' : 'dark'
        applyTheme(next)
        setTheme(next)
      }}
      className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-300 bg-white p-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:px-2.5 sm:py-1.5"
    >
      {isDark ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
      <span className="hidden sm:inline">{isDark ? 'Light' : 'Dark'}</span>
    </button>
  )
}
