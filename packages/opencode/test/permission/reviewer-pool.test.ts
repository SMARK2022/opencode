import { expect } from "bun:test"
import { Effect, Exit, Fiber, Pool, Scope } from "effect"
import { TestClock } from "effect/testing"
import { it } from "../lib/effect"

it.effect("delivers a returned reviewer slot before a scheduled resize", () => Effect.gen(function* () {
  const owner = yield* Scope.make()
  const pool = yield* Pool.makeWithTTL({
    min: 0, max: 2, concurrency: 1, timeToLive: "30 seconds",
    acquire: Effect.sync(() => ({})),
  }).pipe(Scope.provide(owner))
  const lease = yield* Scope.make()
  const resource = yield* Pool.get(pool).pipe(Scope.provide(lease))
  yield* Effect.yieldNow
  // 先让第二个借用者排队，再归还第一个槽位，固定归还早于异步扩容的交错。
  const waiting = yield* Effect.scoped(Pool.get(pool)).pipe(Effect.forkDetach({ startImmediately: true }))
  yield* Scope.close(lease, Exit.void)
  yield* Effect.yieldNow
  yield* Effect.yieldNow
  const result = waiting.pollUnsafe()
  yield* TestClock.adjust("3 hours")
  const expired = waiting.pollUnsafe()
  // 红测也先经公开 Scope 关闭池，避免失败断言留下不可中断的等待者。
  yield* Scope.close(owner, Exit.void)
  yield* Fiber.await(waiting)
  expect(result).toEqual(Exit.succeed(resource))
  expect(expired).toEqual(Exit.succeed(resource))
}))

it.effect("keeps reviewer pool capacity cancellation and idle reclamation", () => Effect.gen(function* () {
  const closed = new Set<object>()
  const pool = yield* Pool.makeWithTTL({
    min: 0, max: 2, concurrency: 1, timeToLive: "30 seconds",
    acquire: Effect.acquireRelease(Effect.sync(() => ({})), (resource) => Effect.sync(() => { closed.add(resource) })),
  })
  const first = yield* Scope.make()
  const second = yield* Scope.make()
  const a = yield* Pool.get(pool).pipe(Scope.provide(first))
  const b = yield* Pool.get(pool).pipe(Scope.provide(second))
  const waiting = yield* Effect.scoped(Pool.get(pool)).pipe(Effect.forkScoped({ startImmediately: true }))
  yield* Effect.yieldNow
  const pending = waiting.pollUnsafe()
  yield* Fiber.interrupt(waiting)
  const cancelled = yield* Fiber.await(waiting)
  yield* Scope.close(first, Exit.void)
  yield* Scope.close(second, Exit.void)
  yield* TestClock.adjust("31 seconds")
  const reclaimed = new Set(closed)
  const fresh = yield* Effect.scoped(Pool.get(pool))
  expect(a).not.toBe(b)
  expect(pending).toBeUndefined()
  expect(Exit.isFailure(cancelled)).toBe(true)
  expect(reclaimed).toEqual(new Set([a, b]))
  expect(fresh).not.toBe(a)
  expect(fresh).not.toBe(b)
}))
