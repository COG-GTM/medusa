# Review Guidelines

- Fix inside the workspace package that declares the vulnerable dependency; a new root `resolutions` entry is a last resort and the PR must say it does not ship to consumers.
- If root `resolutions` already pins the package, move that entry to the same floor in the same PR, so the single forced version in yarn.lock is patched.
- For a published package, set the declared range so its lowest allowed version is already patched (pinnable), not just resolvable to a patched version today (float).
- List every other path by which a published @medusajs/* package can still resolve a vulnerable copy for downstream apps (sibling deps and peer ranges), and state the residual risk per path.
- Cover all three install roots (/, /www, /www/utils) and keep every manifest that declares the same package on the same floor; report any copy left vulnerable and why.
- Changes under www/ either go on a docs/ branch (so docs CI runs) or the PR shows a local www build.
- Add one patch changeset naming exactly the published packages whose package.json changed, with a `chore(<pkg>): ...` or `fix(<pkg>): ...` message; lockfile-only or root-only changes need no changeset.
- Use a fix/ or chore/ branch named after the change, not a ticket id.
- Verify with the checks tied to the owning package. For admin build dependencies (postcss, vite, tailwindcss, esbuild, @vitejs/plugin-react, autoprefixer) that is the Admin Bundle (Vite) job.
- State whether the vulnerable code path is reachable with untrusted input in Medusa, citing the call site, before claiming urgency.
- Keep the diff to the vulnerable package's dependency neighborhood: manifests, lockfile entries for the package and its own dependencies, and a changeset.
