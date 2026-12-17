import { applyPatch, parsePatch } from "diff"

export function getRevertDiffFiles(diffText: string, includeSource = false) {
  if (!diffText) return []

  try {
    const patches = parsePatch(diffText)
    return patches.map((patch) => {
      // 同路径删除再添加也可能标成 add；只有空基的完整插入才能还原源码。
      const hunk = patch.hunks[0]
      const source =
        includeSource &&
        patches.length === 1 &&
        patch.hunks.length === 1 &&
        hunk.oldStart === 1 &&
        hunk.oldLines === 0 &&
        hunk.newStart === 1 &&
        hunk.newLines > 0 &&
        applyPatch("", patch)
      const filename = [patch.newFileName, patch.oldFileName].find((item) => item && item !== "/dev/null") ?? "unknown"
      return {
        ...(typeof source === "string" ? { source } : {}),
        filename: filename.replace(/^[ab]\//, ""),
        additions: patch.hunks.reduce((sum, hunk) => sum + hunk.lines.filter((line) => line.startsWith("+")).length, 0),
        deletions: patch.hunks.reduce((sum, hunk) => sum + hunk.lines.filter((line) => line.startsWith("-")).length, 0),
      }
    })
  } catch {
    return []
  }
}
