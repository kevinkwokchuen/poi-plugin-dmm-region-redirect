'use strict'

const REGION_ERROR_HOST = 'special.dmm.com'
const REGION_ERROR_PATH = '/not-available-in-your-region'
const KANCOLLE_GAME_URL = 'https://play.games.dmm.com/game/kancolle'

let remote = null
let hostWebContents = null
let watchedContents = new Map()
let redirectingContents = new Set()

function isRegionUnavailableUrl(value) {
  if (typeof value !== 'string' || value.length === 0) return false

  try {
    const url = new URL(value)
    const normalizedPath = url.pathname.replace(/\/+$/, '') || '/'

    return (
      url.protocol === 'https:' &&
      url.hostname.toLowerCase() === REGION_ERROR_HOST &&
      normalizedPath === REGION_ERROR_PATH
    )
  } catch (_) {
    return false
  }
}

// Electron has used both positional navigation arguments and a details object
// across versions. This normalizes both forms.
function readNavigationArgs(args, mainFrameArgIndex) {
  const first = args[0]

  if (first && typeof first === 'object' && typeof first.url === 'string') {
    return {
      event: first,
      url: first.url,
      isMainFrame: first.isMainFrame,
    }
  }

  return {
    event: first,
    url: args[1],
    isMainFrame: mainFrameArgIndex == null ? undefined : args[mainFrameArgIndex],
  }
}

function isPoiEmbeddedWebview(contents) {
  // poi-plugin-new-window opens a separate top-level window. Its WebContents
  // is a normal window, not a webview. Only monitor Poi's embedded game
  // webviews so browsing other DMM games in a separate window is not affected.
  try {
    return Boolean(contents && typeof contents.getType === 'function' && contents.getType() === 'webview')
  } catch (_) {
    return false
  }
}

function safelyLoadGame(contents) {
  if (!contents || (typeof contents.isDestroyed === 'function' && contents.isDestroyed())) {
    return
  }
  if (redirectingContents.has(contents)) return

  redirectingContents.add(contents)

  let loadPromise
  try {
    loadPromise = contents.loadURL(KANCOLLE_GAME_URL)
  } catch (error) {
    redirectingContents.delete(contents)
    console.error('[DMM Region Redirect] Could not start the redirect:', error)
    return
  }

  Promise.resolve(loadPromise)
    .catch((error) => {
      console.error('[DMM Region Redirect] Redirect failed:', error)
    })
    .finally(() => {
      redirectingContents.delete(contents)
    })
}

function watchWebContents(contents) {
  // Fail closed: only Poi's embedded game webviews are in scope. In
  // particular, ignore BrowserWindows created by poi-plugin-new-window.
  if (!isPoiEmbeddedWebview(contents) || watchedContents.has(contents)) return
  if (typeof contents.isDestroyed === 'function' && contents.isDestroyed()) return

  const onWillNavigate = (...args) => {
    const navigation = readNavigationArgs(args)
    if (navigation.isMainFrame !== false && isRegionUnavailableUrl(navigation.url)) {
      navigation.event?.preventDefault?.()
      safelyLoadGame(contents)
    }
  }

  const onWillRedirect = (...args) => {
    // Legacy signature: (event, url, isInPlace, isMainFrame, ...)
    const navigation = readNavigationArgs(args, 3)
    if (navigation.isMainFrame !== false && isRegionUnavailableUrl(navigation.url)) {
      navigation.event?.preventDefault?.()
      safelyLoadGame(contents)
    }
  }

  const onDidNavigate = (_event, url) => {
    // Fallback for cases where the page is returned directly (HTTP 200) rather
    // than reached through a cancellable navigation or server redirect.
    if (isRegionUnavailableUrl(url)) safelyLoadGame(contents)
  }

  const onDidNavigateInPage = (...args) => {
    const navigation = readNavigationArgs(args, 2)
    if (navigation.isMainFrame !== false && isRegionUnavailableUrl(navigation.url)) {
      safelyLoadGame(contents)
    }
  }

  const onDestroyed = () => {
    watchedContents.delete(contents)
    redirectingContents.delete(contents)
  }

  contents.on('will-navigate', onWillNavigate)
  contents.on('will-redirect', onWillRedirect)
  contents.on('did-navigate', onDidNavigate)
  contents.on('did-navigate-in-page', onDidNavigateInPage)
  contents.once('destroyed', onDestroyed)

  watchedContents.set(contents, {
    onWillNavigate,
    onWillRedirect,
    onDidNavigate,
    onDidNavigateInPage,
    onDestroyed,
  })

  // The game tab may already be showing the region page when the plugin is
  // enabled, so inspect its current URL as soon as it is registered.
  try {
    if (isRegionUnavailableUrl(contents.getURL())) {
      safelyLoadGame(contents)
    }
  } catch (_) {
    // A contents instance can disappear while Poi is enumerating its tabs.
  }
}

function handleWebviewAttached(_event, guestContents) {
  watchWebContents(guestContents)
}

function pluginDidLoad() {
  try {
    // Use Poi's own renderer-side require so the plugin does not need to ship
    // a second copy of @electron/remote in its node_modules.
    remote = window.require('@electron/remote')
    const electron = remote.require('electron')

    // Poi hosts its game/browser tabs in webviews attached to the main window.
    // Start watching newly attached webviews, then inspect existing contents
    // too in case a game tab was already created before this plugin loaded.
    hostWebContents = remote.getCurrentWebContents()
    if (hostWebContents && !hostWebContents.isDestroyed()) {
      hostWebContents.on('did-attach-webview', handleWebviewAttached)
    }

    const allContents = electron.webContents?.getAllWebContents?.() || []
    allContents.forEach(watchWebContents)

    console.info('[DMM Region Redirect] Enabled.')
  } catch (error) {
    console.error('[DMM Region Redirect] Could not initialize:', error)
  }
}

function pluginWillUnload() {
  if (hostWebContents && !hostWebContents.isDestroyed()) {
    hostWebContents.removeListener('did-attach-webview', handleWebviewAttached)
  }

  for (const [contents, handlers] of watchedContents.entries()) {
    contents.removeListener('will-navigate', handlers.onWillNavigate)
    contents.removeListener('will-redirect', handlers.onWillRedirect)
    contents.removeListener('did-navigate', handlers.onDidNavigate)
    contents.removeListener('did-navigate-in-page', handlers.onDidNavigateInPage)
    contents.removeListener('destroyed', handlers.onDestroyed)
  }

  watchedContents.clear()
  redirectingContents.clear()
  hostWebContents = null
  remote = null
}

module.exports = {
  pluginDidLoad,
  pluginWillUnload,
}
