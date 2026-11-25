/**
 * Face ID app lock, shared by the layout (server) and AppLock (client).
 * LOCK_BOOT runs before first paint and hides the dashboard when it will need unlocking.
 */
export const UNLOCKED_KEY = "clarifi-unlocked"

export const LOCK_BOOT = `try{if(localStorage.getItem("clarifi-app-lock")==="on"&&!sessionStorage.getItem("${UNLOCKED_KEY}"))document.documentElement.dataset.applock="1"}catch(e){}`
