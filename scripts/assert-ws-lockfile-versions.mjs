/**
 * Fails when any committed yarn.lock resolves `ws` to a version affected by
 * CVE-2026-140009 (memory exhaustion). Fixed in 8.23.0, 7.5.14, 6.2.7 and
 * 5.2.8; any older release on those lines, and every line older than 5.x, is
 * vulnerable.
 *
 * Entries are matched on their `resolution:` line rather than their
 * descriptors, so aliased installs (`foo@npm:ws@^8`) are checked too. Both the
 * `version:` metadata and the resolved locator Yarn fetches must be patched.
 *
 * Usage: node ./scripts/assert-ws-lockfile-versions.mjs [lockfile ...]
 */
import { readFileSync } from "node:fs"
import { pathToFileURL } from "node:url"

const DEFAULT_LOCKFILES = ["yarn.lock", "www/yarn.lock", "www/utils/yarn.lock"]

const FIRST_PATCHED_BY_MAJOR = {
  5: [5, 2, 8],
  6: [6, 2, 7],
  7: [7, 5, 14],
  8: [8, 23, 0],
}

export const isPatched = (version) => {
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

export const findWsEntries = (lockfileText) => {
  const lines = lockfileText.split("\n")
  const entries = []
  lines.forEach((line, index) => {
    if (!/^\s+resolution:\s+"?ws@/.test(line)) {
      return
    }
    const version = lines[index - 1]?.match(/^\s+version:\s+"?([^"\s]+)/)?.[1]
    const resolved = line.match(/ws@(?:patch:ws@)?npm(?::|%3A)([^"#&\s]+)/)?.[1]
    entries.push({ line: index + 1, version, resolved })
  })
  return entries
}

const main = (lockfiles) => {
  const failures = []
  let checked = 0

  for (const lockfile of lockfiles) {
    for (const { line, version, resolved } of findWsEntries(
      readFileSync(lockfile, "utf8")
    )) {
      checked++
      for (const candidate of new Set([version, resolved])) {
        if (!candidate || !isPatched(candidate)) {
          failures.push(`${lockfile}:${line} ws@${candidate ?? "<unknown>"}`)
        }
      }
    }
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
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.length > 2 ? process.argv.slice(2) : DEFAULT_LOCKFILES)
}
