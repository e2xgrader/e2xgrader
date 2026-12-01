# Contributing to e2xgrader

## Conventions

### Internal dependencies use normal version ranges, not `workspace:`

When one package depends on another package from this repository, use a normal
semver range that includes the current local version:

```json
"@e2xgrader/core": "^0.1.0-a4"
```

Do **not** use Yarn's `workspace:^` protocol.

**Why:** a package's `package.json` is shipped unchanged in its Python sdist.
`workspace:` only works inside this monorepo, so building such an sdist
anywhere else would fail. With a normal range, Yarn still links the local
package during development, as long as the local version fits the range.
