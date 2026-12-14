const fs = require("node:fs"),
  path = require("node:path");
const { Worker, isMainThread, parentPort } = require("node:worker_threads");
const assets = path.resolve(__dirname, "../assets");
const root = fs.existsSync(assets)
  ? assets
  : path.resolve(__dirname, "../../..");
const engine = path.join(root, "luau.js");
if (!isMainThread) {
  global.postMessage = (d) => parentPort.postMessage(d);
  global.Module = require(engine);
  require(path.join(root, "worker.js"));
  parentPort.on("message", (data) => global.onmessage({ data }));
} else
  main().catch((e) => {
    console.error(e.message);
    process.exitCode = 2;
  });

function collect(p, set) {
  const s = fs.lstatSync(p);
  if (s.isSymbolicLink()) return;
  if (s.isDirectory()) {
    for (const f of fs.readdirSync(p)) {
      if (
        ![
          "node_modules",
          ".git",
          "Packages",
          "_Index",
          "vendor",
          ".venv",
        ].includes(f)
      )
        collect(path.join(p, f), set);
    }
  } else if (s.isFile() && /\.luau?$/i.test(p))
    set.add(path.relative(process.cwd(), p).replaceAll("\\", "/"));
}
function diff(old, now) {
  const index = new Map();
  const key = (i) => JSON.stringify([i.file, i.level, i.title, i.message]);
  for (const i of old) {
    if (!index.has(key(i))) index.set(key(i), []);
    index.get(key(i)).push(i);
  }
  const added = now.filter((i) => !index.get(key(i))?.pop());
  return { added, resolved: [...index.values()].flat() };
}
async function main() {
  const args = process.argv.slice(2);
  let base;
  if (args[0] === "--compare") {
    args.shift();
    const bytes = fs.readFileSync(args.shift());
    const encoding = bytes[0] === 255 && bytes[1] === 254 ? "utf16le" : "utf8";
    base = JSON.parse(
      bytes.toString(encoding).replace(/^\uFEFF/, ""),
    );
  }
  const set = new Set();
  for (const p of args) collect(p, set);
  const files = [...set].sort();
  if (!files.length)
    throw Error(
      "Usage: node analyze.cjs [--compare before.json] file.luau [directory ...]",
    );
  if (
    base &&
    (base.engine !== "Luau 0.750" ||
      JSON.stringify(base.files) !== JSON.stringify(files))
  )
    throw Error(
      "Use the same files, engine and working directory as the baseline.",
    );
  if (
    require("node:crypto")
      .createHash("sha256")
      .update(fs.readFileSync(engine))
      .digest("hex") !==
    "7077e26e299dd520add10d5015d67735697bfef94e7e6c314f0be0669b1a5f48"
  )
    throw Error("Unexpected Luau engine hash");
  const issues = [],
    counts = { error: 0, warning: 0, info: 0 };
  const w = new Worker(__filename);
  let timer;
  function receive(source) {
    return new Promise((resolve, reject) => {
      const done = (err, d) => {
        clearTimeout(timer);
        w.off("message", msg).off("error", error).off("exit", exit);
        if (err) reject(err);
        else resolve(d);
      };
      const msg = (d) => done(d.error ? Error(d.error) : null, d),
        error = (e) => done(e),
        exit = () => done(Error("Worker exited"));
      timer = setTimeout(
        () => done(Error("Analysis timed out after 12 seconds")),
        12000,
      );
      w.once("message", msg).once("error", error).once("exit", exit);
      if (source !== undefined) w.postMessage(source);
    });
  }
  try {
    if (!(await receive()).ready) throw Error("Checker failed to start");
    for (const file of files) {
      if (fs.statSync(file).size > 1200000) throw Error(file + " too large");
      const source = new TextDecoder("utf-8", { fatal: true })
        .decode(fs.readFileSync(file))
        .replace(/\r\n?/g, "\n");
      if (source.length > 300000 || source.includes("\0"))
        throw Error(file + " requires UTF-8 text up to 300,000 characters");
      for (const i of (await receive(source)).issues) {
        issues.push({ file, ...i });
        counts[i.level]++;
      }
    }
  } finally {
    await w.terminate();
  }
  const report = { engine: "Luau 0.750", files, counts, issues };
  if (base) report.diff = diff(base.issues, issues);
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = counts.error ? 1 : 0;
}

