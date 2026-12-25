import { Location } from "@opencode-ai/core/location"
import { AbsolutePath } from "@opencode-ai/core/schema"
import { Effect } from "effect"

export function provideLocation<A, E, R>(effect: Effect.Effect<A, E, R>) {
  return Effect.gen(function* () {
    const { LocationServiceMap, locationServiceMapLayer } = yield* Effect.promise(
      () => import("@opencode-ai/core/location-services"),
    )
    const ref = Location.Ref.make({ directory: AbsolutePath.make(process.cwd()) })
    return yield* effect.pipe(
      Effect.provide(LocationServiceMap.Service.get(ref)),
      Effect.provide(locationServiceMapLayer),
    )
  })
}
