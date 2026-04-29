import { spawnSync } from "node:child_process";
import path from "node:path";

const root = process.cwd();
const bridge = path.resolve(root, "native/openjtalk_wasm_bridge.c");
const outJs = path.resolve(root, "src/wasm/openjtalk-wasm.js");

const includeDirs = [
  "vendor/open_jtalk/src/jpcommon",
  "vendor/open_jtalk/src/mecab/src",
  "vendor/open_jtalk/src/mecab2njd",
  "vendor/open_jtalk/src/njd",
  "vendor/open_jtalk/src/njd2jpcommon",
  "vendor/open_jtalk/src/njd_set_accent_phrase",
  "vendor/open_jtalk/src/njd_set_accent_type",
  "vendor/open_jtalk/src/njd_set_digit",
  "vendor/open_jtalk/src/njd_set_long_vowel",
  "vendor/open_jtalk/src/njd_set_pronunciation",
  "vendor/open_jtalk/src/njd_set_unvoiced_vowel",
  "vendor/open_jtalk/src/text2mecab",
  "vendor/hts_engine_API/src/include",
].map((d) => `-I${path.resolve(root, d)}`);

const openJtalkSources = [
  "vendor/open_jtalk/src/jpcommon",
  "vendor/open_jtalk/src/mecab/src",
  "vendor/open_jtalk/src/mecab2njd",
  "vendor/open_jtalk/src/njd",
  "vendor/open_jtalk/src/njd2jpcommon",
  "vendor/open_jtalk/src/njd_set_accent_phrase",
  "vendor/open_jtalk/src/njd_set_accent_type",
  "vendor/open_jtalk/src/njd_set_digit",
  "vendor/open_jtalk/src/njd_set_long_vowel",
  "vendor/open_jtalk/src/njd_set_pronunciation",
  "vendor/open_jtalk/src/njd_set_unvoiced_vowel",
  "vendor/open_jtalk/src/text2mecab",
];

const cppAndCSources = spawnSync(
  "bash",
  [
    "-lc",
    `find ${openJtalkSources.map((d) => path.resolve(root, d)).join(" ")} -type f \\(`
      + " -name '*.c' -o -name '*.cpp' "
      + "\\)",
  ],
  { encoding: "utf8" },
);

if (cppAndCSources.status !== 0) {
  console.error(cppAndCSources.stderr || "Failed to collect OpenJTalk sources");
  process.exit(1);
}

const htsSources = spawnSync(
  "bash",
  ["-lc", `find ${path.resolve(root, "vendor/hts_engine_API/src/lib")} -type f -name '*.c'`],
  { encoding: "utf8" },
);

if (htsSources.status !== 0) {
  console.error(htsSources.stderr || "Failed to collect HTS sources");
  process.exit(1);
}

const sourceFiles = [
  bridge,
  ...cppAndCSources.stdout.split("\n").filter(Boolean),
  ...htsSources.stdout.split("\n").filter(Boolean),
];

const hasEmcc = spawnSync("emcc", ["--version"], { stdio: "ignore" });
if (hasEmcc.status !== 0) {
  console.error("emcc not found. Install Emscripten SDK first, then rerun npm run build:wasm.");
  process.exit(1);
}

const args = [
  ...sourceFiles,
  ...includeDirs,
  "-O3",
  "-sMODULARIZE=1",
  "-sEXPORT_ES6=1",
  "-sEXPORT_NAME=createOpenJTalkModule",
  "-sENVIRONMENT=web,worker",
  "-sALLOW_MEMORY_GROWTH=1",
  "-sEXPORTED_FUNCTIONS=['_ojt_configure','_ojt_g2p','_ojt_extract_full_context','_ojt_synthesize','_ojt_run_frontend','_malloc','_free']",
  "-sEXPORTED_RUNTIME_METHODS=['ccall','cwrap','UTF8ToString','stringToUTF8','lengthBytesUTF8','HEAPU8','HEAP32','HEAPF32','FS']",
  "-DHAVE_CONFIG_H",
  "-DDIC_VERSION=102",
  "-DMECAB_DEFAULT_RC=\"dummy\"",
  "-DPACKAGE=\"open_jtalk\"",
  "-DVERSION=\"1.10\"",
  "-DCHARSET_UTF_8",
  "-DMECAB_UTF8_USE_ONLY",
  "-DMECAB_CHARSET=\"utf-8\"",
  "-DAUDIO_PLAY_NONE",
  "-o",
  outJs,
];

const run = spawnSync("emcc", args, { stdio: "inherit" });
if (run.status !== 0) {
  process.exit(run.status ?? 1);
}

console.log("WASM bridge generated:", outJs);
