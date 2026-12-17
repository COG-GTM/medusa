import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose"
import { MedusaError } from "../common"

export type OidcConfig = {
  issuer: string
  clientId: string
  clientSecret?: string
}

export type OidcDiscoveryDocument = {
  issuer: string
  jwks_uri: string
  end_session_endpoint?: string
  [key: string]: unknown
}

type OidcProvider = {
  discovery: OidcDiscoveryDocument
  jwks: ReturnType<typeof createRemoteJWKSet>
}

const DISCOVERY_TTL_MS = 60 * 60 * 1000
const CLOCK_TOLERANCE_SECONDS = 5
const SUPPORTED_ALGORITHMS = ["RS256", "RS384", "RS512", "PS256", "ES256"]
const LOOPBACK_HOSTS = ["localhost", "127.0.0.1", "[::1]"]

const providerCache = new Map<
  string,
  { expiresAt: number; provider: Promise<OidcProvider> }
>()

/**
 * Reads the OIDC relying-party configuration from `OIDC_ISSUER`,
 * `OIDC_CLIENT_ID` and `OIDC_CLIENT_SECRET`. Returns `null` when
 * `OIDC_ISSUER` is not set.
 */
export const getOidcConfig = (
  env: NodeJS.ProcessEnv = process.env
): OidcConfig | null => {
  if (!env.OIDC_ISSUER?.trim()) {
    return null
  }

  const clientId = env.OIDC_CLIENT_ID?.trim()

  if (!clientId) {
    throw new MedusaError(
      MedusaError.Types.INVALID_ARGUMENT,
      "OIDC_CLIENT_ID must be set when OIDC_ISSUER is set"
    )
  }

  const issuer = env.OIDC_ISSUER.trim().replace(/\/+$/, "")
  const { protocol, hostname } = new URL(issuer)

  if (protocol !== "https:" && !LOOPBACK_HOSTS.includes(hostname)) {
    throw new MedusaError(
      MedusaError.Types.INVALID_ARGUMENT,
      "OIDC_ISSUER must use https"
    )
  }

  return {
    issuer,
    clientId,
    clientSecret: env.OIDC_CLIENT_SECRET,
  }
}

const discoverProvider = async (issuer: string): Promise<OidcProvider> => {
  const response = await fetch(`${issuer}/.well-known/openid-configuration`)

  if (!response.ok) {
    throw new Error(
      `OIDC discovery for ${issuer} failed with status ${response.status}`
    )
  }

  const discovery = (await response.json()) as OidcDiscoveryDocument

  if (
    !discovery?.issuer ||
    discovery.issuer.replace(/\/+$/, "") !== issuer ||
    !discovery.jwks_uri
  ) {
    throw new Error(`OIDC discovery for ${issuer} returned an invalid document`)
  }

  const jwksUri = new URL(discovery.jwks_uri)

  if (
    jwksUri.protocol !== "https:" &&
    !LOOPBACK_HOSTS.includes(jwksUri.hostname)
  ) {
    throw new Error(
      `OIDC discovery for ${issuer} returned a non-https jwks_uri`
    )
  }

  return { discovery, jwks: createRemoteJWKSet(jwksUri) }
}

const getProvider = (issuer: string): Promise<OidcProvider> => {
  const cached = providerCache.get(issuer)

  if (cached && cached.expiresAt > Date.now()) {
    return cached.provider
  }

  const provider = discoverProvider(issuer)
  providerCache.set(issuer, {
    expiresAt: Date.now() + DISCOVERY_TTL_MS,
    provider,
  })
  provider.catch(() => providerCache.delete(issuer))

  return provider
}

/**
 * Returns the issuer's OpenID Provider metadata, fetched from
 * `<issuer>/.well-known/openid-configuration` and cached for an hour.
 */
export const getOidcDiscovery = async (
  config: OidcConfig
): Promise<OidcDiscoveryDocument> => {
  return (await getProvider(config.issuer)).discovery
}

/**
 * Validates an access token issued by the configured OIDC provider: the
 * signature against the provider's JWKS, `iss`, `aud` (must contain
 * `OIDC_CLIENT_ID`), `exp`/`nbf`, and the presence of `sub`.
 */
export const verifyOidcToken = async (
  token: string,
  config: OidcConfig
): Promise<JWTPayload & { sub: string }> => {
  const { discovery, jwks } = await getProvider(config.issuer)

  const { payload } = await jwtVerify(token, jwks, {
    issuer: discovery.issuer,
    audience: config.clientId,
    algorithms: SUPPORTED_ALGORITHMS,
    clockTolerance: CLOCK_TOLERANCE_SECONDS,
  })

  if (!payload.sub || !payload.exp) {
    throw new Error("OIDC token is missing the sub or exp claim")
  }

  return payload as JWTPayload & { sub: string }
}
