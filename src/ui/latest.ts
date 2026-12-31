const KEY = 'mos.reloadedAt'

/** Is the site now serving another version than the one that is open? */
async function isOutdated() {
  const open = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src.split('/').pop()
  const page = await fetch(location.pathname, { cache: 'no-store' })
  return !!open && page.ok && !(await page.text()).includes(open)
}

/**
 * For a part of the app that is loaded only when needed. Publishing removes the files of the version before, so a page
 * opened earlier can no longer load its parts: reload it once to get the new version. Any other failure is passed on.
 */
export async function latest<T>(part: Promise<T>): Promise<T> {
  try {
    return await part
  } catch (e) {
    try {
      // Never twice in a minute, so that a page can not keep reloading itself.
      if (Date.now() - Number(sessionStorage.getItem(KEY)) < 60_000 || !(await isOutdated())) throw e
      sessionStorage.setItem(KEY, String(Date.now()))
    } catch {
      throw e
    }
    location.reload()
    return new Promise<never>(() => {})
  }
}
