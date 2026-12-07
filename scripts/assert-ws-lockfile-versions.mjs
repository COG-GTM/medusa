/**
 * Fails when any committed yarn.lock resolves `ws` to a version affected by
 * CVE-2026-140009 (memory exhaustion). Fixed in 8.23.0, 7.5.14, 6.2.7 and
 * 5.2.8; any older release on those lines, and every line older than 5.x, is
 * vulnerable.
 *
 * Usage: node ./scripts/assert-ws-lockfile-versions.mjs [lockfile ...]
 */
import { readFileSync } from "node:fs"

const DEFAULT_LOCKFILES = ["yarn.lock", "www/yarn.lock", "www/utils/yarn.lock"]

const FIRST_PATCHED_BY_MAJOR = {
  5: [5, 2, 8],
  6: [6, 2, 7],
  7: [7, 5, 14],
  8: [8, 23, 0],
}

const isPatched = (version) => {
  const [major, minor, patch] = version.split(/[.-]/).map(Number)
  if (major > 8) {
    return true
  }
  const fixed = FIRST_PATCHED_BY_MAJOR[major]
  if (!fixed) {
    return false
  }
  if (minor !== fixed[1]) {
    return minor > fixed[1]
  }
  return patch >= fixed[2]
}

const lockfiles = process.argv.slice(2).length
  ? process.argv.slice(2)
  : DEFAULT_LOCKFILES

const failures = []
let checked = 0

for (const lockfile of lockfiles) {
  const lines = readFileSync(lockfile, "utf8").split("\n")
  lines.forEach((line, index) => {
    if (!/^"?ws@npm:/.test(line)) {
      return
    }
    const version = lines[index + 1]?.match(/^\s+version:\s+"?([^"\s]+)/)?.[1]
    if (!version) {
      failures.push(`${lockfile}:${index + 1} ws entry without a version`)
      return
    }
    checked++
    if (!isPatched(version)) {
      failures.push(`${lockfile}:${index + 1} ws@${version}`)
    }
  })
}

if (failures.length) {
  console.error(
    "ws versions affected by CVE-2026-140009 (need >=8.23.0, >=7.5.14, >=6.2.7 or >=5.2.8):"
  )
  failures.forEach((failure) => console.error(`  ${failure}`))
  process.exit(1)
}

console.log(
  `OK: ${checked} ws entries in ${lockfiles.length} lockfile(s) are patched for CVE-2026-140009`
)
