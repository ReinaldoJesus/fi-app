"use client"
import { useCallback, useEffect, useState } from "react"
import { AnimatePresence, motion } from "motion/react"
import { api, type Passkey } from "@/lib/api/client"
import { FaceIdIcon } from "@/components/PasskeyLoginButton"
import { LOCK_EVENT, addPasskey, appLockOn, biometricName, passkeysSupported, setAppLock } from "@/lib/passkeyClient"
import { Group, IconTile } from "./ui"

const fmtDate = (iso: string) => new Date(iso).toLocaleDateString("es-CL", { day: "numeric", month: "short", year: "numeric" })

/** Perfil → Seguridad: Face ID sign-in (passkeys) and the optional app lock. */
export default function SecuritySettings() {
  const [keys, setKeys] = useState<Passkey[] | null>(null)
  const [supported, setSupported] = useState(true)
  const [name, setName] = useState("Face ID")
  const [lock, setLock] = useState(false)
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const load = useCallback(async () => {
    const r = await api.me.passkeys.list()
    if (r.ok) setKeys(r.data)
  }, [])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser capability and per-device setting
    setSupported(passkeysSupported())
    setName(biometricName())
    setLock(appLockOn())
    const sync = () => setLock(appLockOn())
    window.addEventListener(LOCK_EVENT, sync)
    void load()
    return () => window.removeEventListener(LOCK_EVENT, sync)
  }, [load])

  async function add() {
    setBusy(true)
    setMsg(null)
    const r = await addPasskey()
    setBusy(false)
    if (r.ok) { setMsg({ ok: true, text: `Listo: ya puedes entrar con ${name} en este ${r.data.deviceName}.` }); void load() }
    else if (!r.cancelled) setMsg({ ok: false, text: r.error })
  }

  async function remove(id: string) {
    const r = await api.me.passkeys.remove(id)
    if (r.ok) {
      const left = (keys ?? []).filter(k => k.id !== id)
      setKeys(left)
      if (!left.length && appLockOn()) setAppLock(false)
    }
  }

  const hasKeys = !!keys?.length

  return (
    <Group title="Seguridad"
      footer={`Con ${name} activo, Clarifi lo pide al abrirla y después de 5 minutos fuera. Si no te reconoce, entras con tu contraseña. Para apagarlo, quita el dispositivo de la lista.`}>
      {/* Add this device */}
      <div className="px-4 py-3.5">
        <div className="flex items-center gap-3.5">
          <span className="flex-shrink-0 w-[30px] h-[30px] rounded-[8px] bg-gradient-to-b from-[#34c759] to-[#248a3d] text-white flex items-center justify-center">
            <FaceIdIcon className="w-[18px] h-[18px]" />
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-[14px] font-medium text-[#1d1d1f] dark:text-white">Entrar con {name}</p>
            <p className="text-[12px] text-[#86868b] mt-0.5 leading-snug">
              {supported ? "Sin escribir la contraseña. Se guarda en el llavero de tu teléfono." : "Este navegador no permite llaves de acceso."}
            </p>
          </div>
          {supported && (
            <motion.button type="button" onClick={add} disabled={busy} whileTap={{ scale: 0.94 }}
              className="flex-shrink-0 px-3.5 py-1.5 rounded-full bg-[#007aff] text-white text-[13px] font-semibold disabled:opacity-50">
              {busy ? "…" : hasKeys ? "Agregar otro" : "Activar"}
            </motion.button>
          )}
        </div>
        <AnimatePresence>
          {msg && (
            <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
              className={`overflow-hidden ml-[44px] mt-2 text-[12px] ${msg.ok ? "text-[#248a3d] dark:text-[#30d158]" : "text-[#ff3b30]"}`}>{msg.text}</motion.p>
          )}
        </AnimatePresence>
      </div>

      {/* Saved devices */}
      <AnimatePresence initial={false}>
        {keys?.map(k => (
          <motion.div key={k.id} initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0, x: -30 }}
            className="overflow-hidden">
            <div className="flex items-center gap-3.5 px-4 py-3 pl-[60px]">
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-medium text-[#1d1d1f] dark:text-white">🔑 {k.deviceName}</p>
                <p className="text-[11px] text-[#86868b]">Agregado el {fmtDate(k.createdAt)}{k.lastUsedAt ? ` · usado el ${fmtDate(k.lastUsedAt)}` : ""}</p>
              </div>
              <button type="button" onClick={() => remove(k.id)} className="text-[12px] font-semibold text-[#ff3b30] hover:opacity-70">Quitar</button>
            </div>
          </motion.div>
        ))}
      </AnimatePresence>

      {/* App lock: always on where Face ID is active */}
      <div className="flex items-center gap-3.5 px-4 py-3.5">
        <IconTile icon="lock" color="#5e5ce6" />
        <div className="flex-1 min-w-0">
          <p className="text-[14px] font-medium text-[#1d1d1f] dark:text-white">Bloqueo con {name}</p>
          <p className="text-[12px] text-[#86868b] mt-0.5 leading-snug">
            {lock ? "Activo en este dispositivo." : hasKeys ? `Se activa en cada dispositivo donde actives o uses ${name}.` : `Se activa solo al activar ${name}.`}
          </p>
        </div>
        <span className={`flex-shrink-0 text-[12px] font-semibold px-2.5 py-1 rounded-full ${lock ? "bg-[#34c759]/[0.12] text-[#248a3d] dark:text-[#30d158]" : "bg-black/[0.05] dark:bg-white/[0.08] text-[#86868b]"}`}>
          {lock ? "Activo" : "Apagado"}
        </span>
      </div>
    </Group>
  )
}
