import { Clock, Effect, Schema, Scope } from "effect"
import { TestClock } from "effect/testing"
import { EventV2Bridge } from "@/event-v2-bridge"
import { SessionStatus } from "@/session/status"

export function retryClock<A, E, R>(self: Effect.Effect<A, E, R>) {
  return Effect.gen(function* () {
    const clock = yield* TestClock.make()
    const scope = yield* Scope.Scope
    const events = yield* EventV2Bridge.Service
    const off = yield* events.listen((event) => {
      if (event.type !== SessionStatus.Event.Status.type) return Effect.void
      const data = Schema.decodeUnknownSync(Schema.toType(SessionStatus.Event.Status.data))(event.data)
      if (data.status.type !== "retry") return Effect.void
      // 发布者返回后才推进退避，避免 listener 自己阻塞重试调度。
      return clock.setTime(data.status.next).pipe(Effect.forkIn(scope), Effect.asVoid)
    })
    yield* Effect.addFinalizer(() => off)
    return yield* self.pipe(Effect.provideService(Clock.Clock, clock))
  })
}
