// The web page can't read files, so this copies runtime/, examples/ and
// the booklet into web-files.js. Run it after changing any of them: node bundle.js
const fs = require("node:fs"), path = require("node:path");
const read = (folder, keep) => Object.fromEntries(fs.readdirSync(path.join(__dirname, folder), { recursive: true }).filter(f => keep.test(f)).sort()
  .map(f => [f, fs.readFileSync(path.join(__dirname, folder, f), "utf8")]));
const text = `// Made by bundle.js. Don't edit this file.
globalThis.MeateoriteRuntimes = ${JSON.stringify(read("runtime", /\.\w+$/), null, 1)};
globalThis.MeateoriteBooklet = ${JSON.stringify(require("./booklet.js").toBody(fs.readFileSync(path.join(__dirname, "BOOKLET.md"), "utf8")))};
globalThis.MeateoriteExamples = ${JSON.stringify(read("examples", /\.meat$/), null, 1)};
`;
if (require.main === module) fs.writeFileSync(path.join(__dirname, "web-files.js"), text);
module.exports = { text };
