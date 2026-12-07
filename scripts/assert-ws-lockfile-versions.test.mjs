import assert from "node:assert/strict"
import { execFileSync } from "node:child_process"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import path from "node:path"
import { test } from "node:test"
import { fileURLToPath } from "node:url"

import { findWsEntries, isPatched } from "./assert-ws-lockfile-versions.mjs"

const script = fileURLToPath(
  new URL("./assert-ws-lockfile-versions.mjs", import.meta.url)
)

const lockEntry = (descriptors, version) => `${descriptors}:
  version: ${version}
  resolution: "ws@npm:${version}"
  languageName: node
  linkType: hard
`

const runGuard = (lockfileText) => {
  const lockfile = path.join(
    mkdtempSync(path.join(tmpdir(), "ws-guard-")),
    "yarn.lock"
  )
  writeFileSync(lockfile, lockfileText)
  try {
    execFileSync(process.execPath, [script, lockfile], { stdio: "pipe" })
    return { status: 0, stderr: "" }
  } catch (error) {
    return { status: error.status, stderr: error.stderr.toString() }
  }
}

test("isPatched accepts the first fixed release of each line and newer", () => {
  for (const version of [
    "5.2.8",
    "6.2.7",
    "7.5.14",
    "7.6.0",
    "8.23.0",
    "8.23.1",
    "9.0.0",
  ]) {
    assert.equal(isPatched(version), true, version)
  }
})

test("isPatched rejects vulnerable releases", () => {
  for (const version of [
    "4.1.0",
    "5.2.7",
    "6.2.6",
    "7.5.9",
    "7.5.13",
    "8.13.0",
    "8.18.0",
    "8.21.2",
    "8.22.2",
  ]) {
    assert.equal(isPatched(version), false, version)
  }
})

test("findWsEntries reads aliased descriptors through their resolution", () => {
  const text = [
    lockEntry('"isomorphic-ws@npm:ws@^8.0.0, ws@npm:^8.18.3"', "8.18.3"),
    lockEntry('"wsx@npm:^1.0.0"', "1.0.0").replace(
      "ws@npm:1.0.0",
      "wsx@npm:1.0.0"
    ),
  ].join("\n")
  assert.deepEqual(findWsEntries(text), [
    { line: 3, version: "8.18.3", resolved: "8.18.3" },
  ])
})

test("guard exits 1 and names vulnerable entries", () => {
  const { status, stderr } = runGuard(
    [
      lockEntry('"ws@npm:^7.4.2"', "7.5.12"),
      lockEntry('"ws@npm:8.13.0"', "8.13.0"),
    ].join("\n")
  )
  assert.equal(status, 1)
  assert.match(stderr, /ws@7\.5\.12/)
  assert.match(stderr, /ws@8\.13\.0/)
})

test("guard passes when every ws entry is patched", () => {
  const { status } = runGuard(
    [
      lockEntry('"ws@npm:^7.4.2"', "7.5.14"),
      lockEntry('"ws@npm:^8.18.3"', "8.23.1"),
    ].join("\n")
  )
  assert.equal(status, 0)
})

test("guard exits 1 when the resolved locator is vulnerable but version is not", () => {
  const { status, stderr } = runGuard(
    lockEntry('"ws@npm:^8.18.3"', "8.23.1").replace(
      'resolution: "ws@npm:8.23.1"',
      'resolution: "ws@npm:8.18.0"'
    )
  )
  assert.equal(status, 1)
  assert.match(stderr, /ws@8\.18\.0/)
})

test("guard reads versions from patch-protocol resolutions", () => {
  const patched = lockEntry(
    '"ws@patch:ws@npm%3A^8.23.0#./.yarn/patches/ws.patch::locator=root%40workspace%3A."',
    "8.23.1"
  ).replace(
    'resolution: "ws@npm:8.23.1"',
    'resolution: "ws@patch:ws@npm%3A8.23.1#./.yarn/patches/ws.patch::version=8.23.1&hash=abc123&locator=root%40workspace%3A."'
  )
  assert.deepEqual(findWsEntries(patched), [
    { line: 3, version: "8.23.1", resolved: "8.23.1" },
  ])
  assert.equal(runGuard(patched).status, 0)
  const vulnerableLocator = patched.replace(
    "ws@npm%3A8.23.1#",
    "ws@npm%3A8.18.0#"
  )
  assert.deepEqual(findWsEntries(vulnerableLocator), [
    { line: 3, version: "8.23.1", resolved: "8.18.0" },
  ])
  assert.equal(runGuard(vulnerableLocator).status, 1)
})

test("guard checks unquoted resolutions", () => {
  const unquoted = lockEntry('"ws@npm:^8.18.3"', "8.18.0").replace(
    'resolution: "ws@npm:8.18.0"',
    "resolution: ws@npm:8.18.0"
  )
  assert.deepEqual(findWsEntries(unquoted), [
    { line: 3, version: "8.18.0", resolved: "8.18.0" },
  ])
  assert.equal(runGuard(unquoted).status, 1)
})
