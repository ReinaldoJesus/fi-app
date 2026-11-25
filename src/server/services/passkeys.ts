import "server-only"
import crypto from "node:crypto"
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server"
import { isoBase64URL } from "@simplewebauthn/server/helpers"
import type { AuthenticationResponseJSON, AuthenticatorTransportFuture, RegistrationResponseJSON } from "@simplewebauthn/types"
import { prisma } from "@/lib/prisma"
import { ApiError, badRequest, notFound } from "../errors"

/**
 * Face ID / Touch ID / fingerprint sign-in with passkeys (WebAuthn).
 *
 * Flow: the server issues a one-time challenge → the phone signs it with the
 * passkey → the server checks the signature with the stored public key. For
 * sign-in, a valid assertion is exchanged for a 60-second one-time ticket that
 * the "passkey" Credentials provider in auth.ts turns into a normal session.
 */

const RP_NAME = "Clarifi"
const CHALLENGE_TTL_MS = 5 * 60_000
const TICKET_TTL_MS = 60_000

const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex")

/** The site the passkey belongs to: this request's host (works for production, previews and localhost). */
export function relyingParty(req: Request) {
  const url = new URL(req.url)
  const host = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim() || url.host
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() || url.protocol.replace(":", "")
  const rpID = host.replace(/:\d+$/, "")
  return { rpID, origin: `${proto}://${host}` }
}

async function saveChallenge(purpose: string, challenge: string, userId: string | null) {
  await prisma.authChallenge.create({ data: { purpose, value: challenge, userId, expiresAt: new Date(Date.now() + CHALLENGE_TTL_MS) } })
}

/** Takes the challenge the browser answered; each one works once. */
async function consumeChallenge(purpose: string, clientDataJSON: string, userId: string | null) {
  let challenge: string
  try {
    challenge = (JSON.parse(isoBase64URL.toString(clientDataJSON)) as { challenge: string }).challenge
  } catch {
    throw badRequest("Respuesta de Face ID inválida")
  }
  const row = await prisma.authChallenge.findUnique({ where: { value: challenge } })
  if (!row || row.purpose !== purpose || row.expiresAt < new Date() || (userId && row.userId !== userId)) {
    throw new ApiError(400, "challenge_expired", "La solicitud venció. Inténtalo de nuevo.")
  }
  await prisma.authChallenge.delete({ where: { id: row.id } })
  return challenge
}

/** "iPhone", "Mac", "Android"…: a friendly name from the browser. */
export function deviceNameFrom(userAgent: string | null) {
  const ua = userAgent ?? ""
  if (/iPhone/.test(ua)) return "iPhone"
  if (/iPad/.test(ua)) return "iPad"
  if (/Android/.test(ua)) return "Android"
  if (/Macintosh/.test(ua)) return "Mac"
  if (/Windows/.test(ua)) return "Windows"
  return "Este dispositivo"
}

export async function listPasskeys(userId: string) {
  const rows = await prisma.passkey.findMany({
    where: { userId },
    select: { id: true, deviceName: true, createdAt: true, lastUsedAt: true },
    orderBy: { createdAt: "asc" },
  })
  return rows.map(r => ({ ...r, createdAt: r.createdAt.toISOString(), lastUsedAt: r.lastUsedAt?.toISOString() ?? null }))
}

export async function deletePasskey(userId: string, id: string) {
  const res = await prisma.passkey.deleteMany({ where: { id, userId } })
  if (!res.count) throw notFound("Llave de acceso")
  return { deleted: true }
}

// ── Registration (adding Face ID to the account) ─────────────────────────────

export async function registrationOptions(userId: string, req: Request) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { email: true, name: true, passkeys: { select: { credentialId: true, transports: true } } } })
  if (!user) throw notFound("Usuario")
  const { rpID } = relyingParty(req)
  const options = await generateRegistrationOptions({
    rpName: RP_NAME,
    rpID,
    userID: userId,
    userName: user.email,
    userDisplayName: user.name ?? user.email,
    attestationType: "none",
    // Discoverable, so the login screen can offer it without typing the email.
    authenticatorSelection: { residentKey: "required", userVerification: "preferred" },
    excludeCredentials: user.passkeys.map(p => ({
      id: isoBase64URL.toBuffer(p.credentialId),
      type: "public-key" as const,
      transports: p.transports ? (p.transports.split(",") as AuthenticatorTransportFuture[]) : undefined,
    })),
  })
  await saveChallenge("register", options.challenge, userId)
  return options
}

export async function registerPasskey(userId: string, response: RegistrationResponseJSON, req: Request) {
  const expectedChallenge = await consumeChallenge("register", response.response.clientDataJSON, userId)
  const { rpID, origin } = relyingParty(req)
  let verification
  try {
    verification = await verifyRegistrationResponse({ response, expectedChallenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: false })
  } catch (err) {
    throw badRequest(`No se pudo verificar: ${(err as Error).message}`)
  }
  if (!verification.verified || !verification.registrationInfo) throw badRequest("No se pudo verificar la llave de acceso")
  const info = verification.registrationInfo
  const credentialId = isoBase64URL.fromBuffer(info.credentialID)
  const existing = await prisma.passkey.findUnique({ where: { credentialId } })
  if (existing) throw new ApiError(409, "conflict", "Este dispositivo ya está agregado")
  const row = await prisma.passkey.create({
    data: {
      userId,
      credentialId,
      publicKey: Buffer.from(info.credentialPublicKey),
      counter: info.counter,
      transports: response.response.transports?.join(",") ?? null,
      deviceName: deviceNameFrom(req.headers.get("user-agent")),
    },
    select: { id: true, deviceName: true },
  })
  return row
}

// ── Authentication (sign in, or unlock the app) ──────────────────────────────

/** For sign-in (userId null: any passkey of this site) or to unlock (only that user's passkeys). */
export async function authenticationOptions(req: Request, userId: string | null) {
  const { rpID } = relyingParty(req)
  const allow = userId
    ? (await prisma.passkey.findMany({ where: { userId }, select: { credentialId: true, transports: true } }))
    : []
  if (userId && !allow.length) throw badRequest("Primero agrega Face ID en Perfil")
  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: "preferred",
    allowCredentials: allow.map(p => ({
      id: isoBase64URL.toBuffer(p.credentialId),
      type: "public-key" as const,
      transports: p.transports ? (p.transports.split(",") as AuthenticatorTransportFuture[]) : undefined,
    })),
  })
  await saveChallenge(userId ? "unlock" : "login", options.challenge, userId)
  return options
}

/** Checks the signed challenge; returns whose passkey it was. */
export async function verifyAuthentication(req: Request, response: AuthenticationResponseJSON, userId: string | null) {
  const expectedChallenge = await consumeChallenge(userId ? "unlock" : "login", response.response.clientDataJSON, userId)
  const passkey = await prisma.passkey.findUnique({ where: { credentialId: response.id } })
  if (!passkey || (userId && passkey.userId !== userId)) {
    throw new ApiError(401, "unknown_passkey", "Esta llave no está registrada en Clarifi. Entra con tu contraseña y agrégala en Perfil.")
  }
  const { rpID, origin } = relyingParty(req)
  let verification
  try {
    verification = await verifyAuthenticationResponse({
      response, expectedChallenge, expectedOrigin: origin, expectedRPID: rpID, requireUserVerification: false,
      authenticator: {
        credentialID: isoBase64URL.toBuffer(passkey.credentialId),
        credentialPublicKey: new Uint8Array(passkey.publicKey),
        counter: passkey.counter,
        transports: passkey.transports ? (passkey.transports.split(",") as AuthenticatorTransportFuture[]) : undefined,
      },
    })
  } catch (err) {
    throw new ApiError(401, "passkey_failed", `No se pudo verificar: ${(err as Error).message}`)
  }
  if (!verification.verified) throw new ApiError(401, "passkey_failed", "No se pudo verificar tu Face ID")
  await prisma.passkey.update({ where: { id: passkey.id }, data: { counter: verification.authenticationInfo.newCounter, lastUsedAt: new Date() } })
  return passkey.userId
}

/** A valid sign-in becomes a one-time ticket for signIn("passkey", { ticket }). */
export async function issueLoginTicket(userId: string) {
  const ticket = crypto.randomBytes(32).toString("base64url")
  await prisma.authChallenge.create({ data: { purpose: "ticket", value: sha256(ticket), userId, expiresAt: new Date(Date.now() + TICKET_TTL_MS) } })
  return ticket
}

/** Used by auth.ts: the ticket works once, within a minute. */
export async function redeemLoginTicket(ticket: string) {
  const row = await prisma.authChallenge.findUnique({ where: { value: sha256(ticket) } })
  if (!row || row.purpose !== "ticket" || !row.userId || row.expiresAt < new Date()) return null
  await prisma.authChallenge.delete({ where: { id: row.id } })
  return prisma.user.findUnique({ where: { id: row.userId } })
}
