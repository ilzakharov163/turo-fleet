// Раздельные аккаунты (рабочие пространства). Каждая строка данных в базе принадлежит одному
// (колонка workspace, миграция `workspaces`). Сайт шлёт текущее в заголовке x-workspace
// (lib/supabase.ts), база сама фильтрует чтение и подставляет его при записи. Всё, кроме main, — админу
// или тем, у кого в profiles.permissions есть 'ws:<ключ>' (галочка в «Команде»; в базе — can_ws()).

export const WORKSPACES = [
  { key: 'main', label: 'Общий' },
  { key: 'ilya', label: 'Илья' },
] as const
export type Workspace = (typeof WORKSPACES)[number]['key']

const STORE = 'fleet.workspace'

export function getWorkspace(): Workspace {
  if (typeof window === 'undefined') return 'main'
  try {
    const v = window.localStorage.getItem(STORE)
    return WORKSPACES.some(w => w.key === v) ? (v as Workspace) : 'main'
  } catch { return 'main' }
}

// Переключение перезагружает страницу: все разделы заново читают данные выбранного аккаунта
export function setWorkspace(ws: Workspace, reload = true) {
  try { window.localStorage.setItem(STORE, ws) } catch {}
  if (reload) window.location.reload()
}

// Какие аккаунты доступны пользователю
export const wsPerm = (ws: Workspace) => `ws:${ws}`
export function allowedWorkspaces(role: string | null | undefined, permissions: string[] | null | undefined): Workspace[] {
  return WORKSPACES.map(w => w.key).filter(k => k === 'main' || role === 'admin' || (permissions || []).includes(wsPerm(k)))
}

export const workspaceLabel = (ws: Workspace) => WORKSPACES.find(w => w.key === ws)?.label || ws
