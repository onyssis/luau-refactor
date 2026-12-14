Module.onRuntimeInitialized = () => {
  const check = Module.cwrap("checkScript", "string", ["string", "number"]);
  onmessage = ({ data: source }) => {
    try {
      const issues = [];
      const raw = check(source, 1);
      for (const part of (raw && raw.split(/\n(?=\d+: )/)) || []) {
        const m = /^(\d+): ([\s\S]*)/.exec(part);
        issues.push({
          line: m ? +m[1] : 1,
          level: "error",
          title: "Luau checker",
          message: m?.[2] || part,
        });
      }
      // Conservative whole-file hints. Skip interpolation and exotic string escapes.
      if (!source.includes("\x60") && !source.includes("\\z")) {
        const code = source.replace(
          /(?:--)?\[(=*)\[[\s\S]*?\]\1\]|--[^\n]*|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g,
          (s) => s.replace(/[^\n]/g, " "),
        );
        const counts = new Map();
        for (const name of code.match(/[A-Za-z_]\w*/g) || [])
          counts.set(name, (counts.get(name) || 0) + 1);
        code.split("\n").forEach((s, i) => {
          const name = /^\s*local\s+([a-zA-Z]\w*)\s*(?:=|:)/.exec(s)?.[1];
          if (name && counts.get(name) === 1)
            issues.push({
              line: i + 1,
              level: "warning",
              title: "Unused local",
              message:
                "‘" +
                name +
                "’ is declared but never referenced. Remove it or prefix it with an underscore.",
            });
          if (/^\s*print\s*\(/.test(s))
            issues.push({
              line: i + 1,
              level: "info",
              title: "Console output",
              message:
                "Check whether this print call should remain in production.",
            });
        });
      }
      postMessage({ issues: issues.sort((a, b) => a.line - b.line) });
    } catch (e) {
      postMessage({ error: String(e) });
    }
  };
  postMessage({ ready: true });
};
