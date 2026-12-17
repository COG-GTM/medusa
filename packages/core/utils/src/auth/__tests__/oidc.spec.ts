import { createServer, type Server } from "http"
import { AddressInfo } from "net"
import { exportJWK, generateKeyPair, SignJWT, type KeyLike } from "jose"
import { getOidcConfig, verifyOidcToken } from "../oidc"
import { generateJwtToken } from "../token"

describe("OIDC", () => {
  let server: Server
  let issuer: string
  let privateKey: KeyLike
  let otherPrivateKey: KeyLike

  beforeAll(async () => {
    const keyPair = await generateKeyPair("RS256")
    privateKey = keyPair.privateKey
    otherPrivateKey = (await generateKeyPair("RS256")).privateKey
    const jwk = {
      ...(await exportJWK(keyPair.publicKey)),
      kid: "test",
      alg: "RS256",
    }

    server = createServer((req, res) => {
      res.setHeader("content-type", "application/json")
      if (req.url === "/.well-known/openid-configuration") {
        res.end(JSON.stringify({ issuer, jwks_uri: `${issuer}/jwks` }))
      } else if (req.url === "/jwks") {
        res.end(JSON.stringify({ keys: [jwk] }))
      } else {
        res.statusCode = 404
        res.end("{}")
      }
    })
    await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve))
    issuer = `http://127.0.0.1:${(server.address() as AddressInfo).port}`
  })

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve))
  })

  const sign = (
    claims: Record<string, unknown> = {},
    {
      key = privateKey,
      iss = issuer,
      aud = "medusa",
      exp = "5m",
    }: { key?: KeyLike; iss?: string; aud?: string; exp?: string | number } = {}
  ) =>
    new SignJWT({ actor_type: "user", ...claims })
      .setProtectedHeader({ alg: "RS256", kid: "test" })
      .setIssuer(iss)
      .setAudience(aud)
      .setSubject("oidc|user_1")
      .setIssuedAt()
      .setExpirationTime(exp)
      .sign(key)

  describe("getOidcConfig", () => {
    it("returns null when OIDC_ISSUER is not set", () => {
      expect(getOidcConfig({})).toBeNull()
    })

    it("requires OIDC_CLIENT_ID when OIDC_ISSUER is set", () => {
      expect(() =>
        getOidcConfig({ OIDC_ISSUER: "https://idp.example.com" })
      ).toThrow("OIDC_CLIENT_ID must be set when OIDC_ISSUER is set")
    })

    it("rejects a plaintext issuer that is not on loopback", () => {
      expect(() =>
        getOidcConfig({
          OIDC_ISSUER: "http://idp.example.com",
          OIDC_CLIENT_ID: "medusa",
        })
      ).toThrow("OIDC_ISSUER must use https")
    })

    it("reads the configuration from the environment", () => {
      expect(
        getOidcConfig({
          OIDC_ISSUER: "https://idp.example.com/",
          OIDC_CLIENT_ID: "medusa",
          OIDC_CLIENT_SECRET: "from-env",
        })
      ).toEqual({
        issuer: "https://idp.example.com",
        clientId: "medusa",
        clientSecret: "from-env",
      })
    })
  })

  describe("verifyOidcToken", () => {
    const config = () => ({ issuer, clientId: "medusa" })

    it("returns the claims of a token signed by the provider", async () => {
      const claims = await verifyOidcToken(
        await sign({ actor_id: "user_1" }),
        config()
      )

      expect(claims).toEqual(
        expect.objectContaining({
          iss: issuer,
          aud: "medusa",
          sub: "oidc|user_1",
          actor_id: "user_1",
        })
      )
    })

    it("rejects a token for another audience", async () => {
      await expect(
        verifyOidcToken(await sign({}, { aud: "other-client" }), config())
      ).rejects.toThrow()
    })

    it("rejects a token from another issuer", async () => {
      await expect(
        verifyOidcToken(
          await sign({}, { iss: "https://evil.example.com" }),
          config()
        )
      ).rejects.toThrow()
    })

    it("rejects an expired token", async () => {
      await expect(
        verifyOidcToken(
          await sign({}, { exp: Math.floor(Date.now() / 1000) - 60 }),
          config()
        )
      ).rejects.toThrow()
    })

    it("rejects a token not signed by the provider's keys", async () => {
      await expect(
        verifyOidcToken(await sign({}, { key: otherPrivateKey }), config())
      ).rejects.toThrow()
    })

    it("rejects an HS256 token signed with a shared secret", async () => {
      const token = generateJwtToken(
        { sub: "oidc|user_1", iss: issuer, aud: "medusa" },
        { secret: "shared-secret", expiresIn: "5m" }
      )

      await expect(verifyOidcToken(token, config())).rejects.toThrow()
    })
  })

  describe("generateJwtToken", () => {
    afterEach(() => {
      delete process.env.OIDC_ISSUER
      delete process.env.OIDC_CLIENT_ID
    })

    it("refuses to sign actor tokens when OIDC is configured", () => {
      process.env.OIDC_ISSUER = issuer
      process.env.OIDC_CLIENT_ID = "medusa"

      expect(() =>
        generateJwtToken(
          { actor_id: "user_1", actor_type: "user" },
          { secret: "secret", expiresIn: "1d" }
        )
      ).toThrow(
        "Medusa-issued auth tokens are disabled when OIDC_ISSUER is set"
      )
    })

    it("still signs actor tokens when OIDC is not configured", () => {
      expect(
        generateJwtToken(
          { actor_id: "user_1", actor_type: "user" },
          { secret: "secret", expiresIn: "1d" }
        )
      ).toEqual(expect.any(String))
    })
  })
})
