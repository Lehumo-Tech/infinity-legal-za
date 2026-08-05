/**
 * Ambient type declarations for Bun's test runner module (`bun:test`).
 *
 * The test files under `src/lib/__tests__/` import from `bun:test`, which is
 * declared by the `bun-types` package. Because `bun-types` is not named
 * `@types/bun-types`, it is not auto-loaded by the TypeScript compiler's
 * default `@types/*` discovery — this triple-slash reference makes the
 * `bun:test` module resolvable during `next build` typechecking without
 * restricting the global `types` array.
 */
/// <reference types="bun-types" />
