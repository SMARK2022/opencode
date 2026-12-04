import path from "node:path"
import { rename } from "node:fs/promises"
import { pathToFileURL } from "node:url"
import { lazy } from "@opencode-ai/core/util/lazy"

const root = path.resolve(import.meta.dir, "../..")
const entries = [
  "src/index.ts",
  "src/cli/tui/worker.ts",
  "src/effect/instance-registry.ts",
  "src/cli/cmd/tui.ts",
  "src/effect/app-runtime.ts",
  "src/cli/cmd/stats.ts",
  "test/fixture/stats-database.ts",
  "script/migrate-image-attachment.ts",
  "cold-codec.ts",
]

export async function buildTestCLI(directory: string) {
  const started = performance.now()
  const worker = path.join(directory, "src/cli/tui/worker.js")
  const codec = path.join(directory, "cold-codec.ts")
  const { createSolidTransformPlugin } = await import("@opentui/solid/bun-plugin")
  for (const native of [false, true]) {
    const result = await Bun.build({
      entrypoints: (native ? ["src/index.ts"] : entries).map((entry) => path.join(root, entry)),
      root,
      files: { [path.join(root, "cold-codec.ts")]: 'import "@opencode-ai/core/storage/cold-codec"' },
      target: "bun",
      format: "esm",
      minify: { identifiers: false, syntax: false, whitespace: false, keepNames: true },
      tsconfig: path.join(root, "tsconfig.json"),
      define: { OPENCODE_WORKER_PATH: JSON.stringify(worker) },
      ...(native
        ? {
            compile: {
              outfile: path.join(directory, `cli${path.extname(process.execPath)}`),
              autoloadBunfig: false,
              autoloadPackageJson: true,
            },
            bytecode: true,
          }
        : { outdir: directory, splitting: true }),
      plugins: [
        {
          name: "test-cli-resources",
          setup(build) {
            build.onResolve({ filter: /\.wasm$/ }, (args) => ({
              path: Bun.resolveSync(args.path, path.dirname(args.importer)),
              external: true,
            }))
            build.onResolve(
              {
                filter: /^(sharp|@opentui\/core|@opentui\/solid|@parcel\/watcher|@ff-labs\/fff-bun|node-gyp)(\/|$)/,
              },
              (args) => ({
                path: Bun.resolveSync(args.path, args.importer ? path.dirname(args.importer) : root),
                external: !(native && args.path.startsWith("@opentui/solid")),
              }),
            )
            build.onLoad({ filter: /\.[cm]?[jt]s$/ }, async (args) => {
              const source = path.normalize(args.path)
              // 虚拟线程入口由 compiler 的 files 读取。
              if (source === path.join(root, "cold-codec.ts")) return
              const contents = await Bun.file(args.path).text()
              const loader = /\.[cm]?ts$/.test(args.path) ? "ts" : "js"
              if (!contents.includes("import.meta.")) return { contents, loader }
              // 普通资源保留源码地址；线程自启动必须指回同一构建图。
              const location =
                source === path.join(root, "src/cli/tui/worker.ts")
                  ? worker
                  : source === path.resolve(root, "../core/src/storage/cold-codec.ts")
                    ? codec
                    : args.path
              const transpiler = new Bun.Transpiler({
                target: "bun",
                loader,
                define: {
                  "import.meta.url": JSON.stringify(pathToFileURL(location).href),
                  "import.meta.dir": JSON.stringify(path.dirname(args.path)),
                  "import.meta.dirname": JSON.stringify(path.dirname(args.path)),
                },
              })
              return { contents: transpiler.transformSync(contents), loader: "js" }
            })
          },
        },
        createSolidTransformPlugin(),
      ],
    })
    if (!result.success) throw new AggregateError(result.logs, "Test CLI build failed")
    // 原线程 URL 使用 .ts 文件名；仅调整入口名，共享 chunks 保持原位。
    if (!native) await rename(path.join(directory, "cold-codec.js"), codec)
  }
  console.log(
    JSON.stringify({
      event: "test-cli-build",
      directory,
      seconds: (performance.now() - started) / 1000,
    }),
  )
}

export const testCLI = lazy(async () => {
  const shared = process.env.OPENCODE_TEST_BUILD_DIR
  const directory =
    shared ??
    (await (async () => {
      const { Global } = await import("@opencode-ai/core/global")
      return path.join(Global.Path.cache, "test-cli")
    })())
  // 完整 runner 持有共享材料；单文件测试的材料由已有 preload 统一清理。
  if (!shared) await buildTestCLI(directory)
  return {
    directory,
    executable: path.join(directory, `cli${path.extname(process.execPath)}`),
    entry: (source: string) => path.join(directory, source.replace(/\.tsx?$/, ".js")),
  }
})
