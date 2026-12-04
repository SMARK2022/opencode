import { jest, setSystemTime } from "bun:test"

process.on("message", (message) => {
  if (message === "advance") setSystemTime(Date.now() + 10_000)
  if (message === "start-deadline") {
    jest.useFakeTimers()
    process.send?.("clock-ready")
  }
  if (message === "advance-deadline") jest.advanceTimersByTime(5_000)
})
