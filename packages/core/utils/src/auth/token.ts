import jwt, { type Secret, type SignOptions } from "jsonwebtoken"
import { MedusaError } from "../common"
import { getOidcConfig } from "./oidc"

export const generateJwtToken = (
  tokenPayload: Record<string, unknown>,
  jwtConfig: {
    secret?: Secret
    expiresIn?: number | string
    jwtOptions?: SignOptions
  }
) => {
  if (
    !jwtConfig.secret ||
    (!jwtConfig.expiresIn && !jwtConfig.jwtOptions?.expiresIn)
  ) {
    throw new MedusaError(
      MedusaError.Types.INVALID_ARGUMENT,
      "JWT secret and expiresIn must be provided when generating a token"
    )
  }

  // With OIDC configured, identity tokens are issued only by the OIDC
  // provider; Medusa no longer signs its own actor tokens.
  if (tokenPayload.actor_type && getOidcConfig()) {
    throw new MedusaError(
      MedusaError.Types.NOT_ALLOWED,
      "Medusa-issued auth tokens are disabled when OIDC_ISSUER is set. Authenticate with an access token from the OIDC provider."
    )
  }

  const expiresIn = jwtConfig.expiresIn ?? jwtConfig.jwtOptions?.expiresIn
  return jwt.sign(tokenPayload, jwtConfig.secret, {
    ...jwtConfig.jwtOptions,
    expiresIn,
  })
}
