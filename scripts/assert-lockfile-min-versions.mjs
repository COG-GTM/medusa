#!/usr/bin/env node
// Fails when a yarn.lock resolves a package below its minimum safe version.
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import path from "node:path"

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..")

const LOCKFILES = ["yarn.lock", "www/yarn.lock", "www/utils/yarn.lock"]

// CVE-2026-140238: node-tar path traversal, fixed in tar 8.0.0
const MIN_VERSIONS = {
  tar: "8.0.0",
}

const isBelow = (version, min) => {
  const [a, b] = [version, min].map((v) =>
    v.split("-")[0].split(".").map(Number)
  )
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) {
      return a[i] < b[i]
    }
  }
  return false
}

const failures = []

for (const lockfile of LOCKFILES) {
  const content = readFileSync(path.join(ROOT, lockfile), "utf8")
  // The resolution names the real package, also when the entry is an alias,
  // and the npm version Yarn fetches, which can differ from `version`
  const entries = content.matchAll(
    /^  version: (\S+)\r?\n  resolution: "((@?[^@"]+)@[^"]*)"/gm
  )

  for (const [, version, resolution, name] of entries) {
    const min = MIN_VERSIONS[name]
    if (!min) {
      continue
    }
    const fetched = [...resolution.matchAll(/npm(?::|%3A)(\d[^"#&]*)/g)]
    for (const v of [version, ...fetched.map(([, v]) => v)]) {
      if (isBelow(v, min)) {
        failures.push(`${lockfile}: ${name}@${v} (requires >= ${min})`)
        break
      }
    }
  }
}

if (failures.length) {
  console.error("Vulnerable package versions found in lockfiles:")
  failures.forEach((failure) => console.error(`  - ${failure}`))
  process.exit(1)
}

console.log(
  `Lockfile versions OK: ${Object.entries(MIN_VERSIONS)
    .map(([name, min]) => `${name} >= ${min}`)
    .join(", ")}`
)
