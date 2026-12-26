// Turns an app into an Android project folder, and builds it if you ask.
// Use: node tools/make-android.js examples/timer.meat build/timer [--build]
// Building needs Java 17+, Gradle 9 and the Android SDK (ANDROID_HOME).
const { execFileSync } = require("node:child_process");
const path = require("node:path");
const { writeProject } = require("../android.js");
const { Problem } = require("../language.js");

const [program, folder, build] = process.argv.slice(2);
if (!program || !folder) {
  console.error("Use: node tools/make-android.js <program.meat> <folder> [--build]");
  process.exit(1);
}
try {
  const { permissions } = writeProject(program, folder);
  console.log(`Made an Android project in ${folder}`);
  console.log(`Permissions your program uses: ${permissions.join(", ") || "none"}`);
} catch (error) {
  if (!(error instanceof Problem)) throw error;
  console.error(error.message);
  process.exit(1);
}
if (build === "--build") {
  execFileSync(process.env.GRADLE ?? "gradle", ["-p", folder, "assembleRelease", "--console=plain", "-q"], { stdio: "inherit" });
  console.log(`Your app: ${path.join(folder, "app/build/outputs/apk/release/app-release.apk")}`);
}
