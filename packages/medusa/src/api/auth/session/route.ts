import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http"
import {
  ContainerRegistrationKeys,
  getOidcConfig,
  getOidcDiscovery,
  MedusaError,
} from "@medusajs/framework/utils"

export const POST = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  // With OIDC configured, a session can only be created from an access token
  // that was validated against the OIDC provider.
  if (getOidcConfig() && !req.auth_context.oidc) {
    throw new MedusaError(MedusaError.Types.UNAUTHORIZED, "Unauthorized")
  }

  req.session.auth_context = req.auth_context

  res.status(200).json({ user: req.auth_context })
}

export const DELETE = async (
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse
) => {
  const { sessionOptions, cookieOptions } = req.scope.resolve(
    ContainerRegistrationKeys.CONFIG_MODULE
  ).projectConfig

  const cookieName = sessionOptions?.name ?? "connect.sid"
  const oidcConfig = getOidcConfig()

  try {
    await new Promise<void>((resolve, reject) => {
      req.session.destroy((err) => {
        if (err) {
          return reject(err)
        }
        resolve()
      })
    })
  } finally {
    res.clearCookie(cookieName, cookieOptions)
  }

  // Also hand back the provider's RP-initiated logout endpoint so the client
  // can end the OIDC session.
  const logoutUrl = oidcConfig
    ? (await getOidcDiscovery(oidcConfig)).end_session_endpoint
    : undefined

  res.json({ success: true, ...(logoutUrl ? { logout_url: logoutUrl } : {}) })
}
