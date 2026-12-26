// Turns a program into another language.
// Use: node tools/translate.js program.meat python [folder]
const fs = require("node:fs");
const path = require("node:path");
const { translate, TARGETS, Problem } = require("../translate.js");

const [program, language, folder = "."] = process.argv.slice(2);
if (!program || !TARGETS[language]) {
  console.error(`Use: node tools/translate.js program.meat <${Object.keys(TARGETS).join("|")}> [folder]`);
  process.exit(1);
}
try {
  const file = path.join(folder, TARGETS[language].file);
  fs.writeFileSync(file, translate(fs.readFileSync(program, "utf8"), language));
  console.log(`Made ${file}`);
} catch (error) {
  if (!(error instanceof Problem)) throw error;
  console.error(error.message);
  process.exit(1);
}
