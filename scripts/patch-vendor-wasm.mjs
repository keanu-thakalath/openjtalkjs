import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const target = path.resolve(root, "vendor/hts_engine_API/src/lib/HTS_misc.c");

if (!fs.existsSync(target)) {
  console.error(`Vendor file not found: ${target}`);
  process.exit(1);
}

const src = fs.readFileSync(target, "utf8");
const findSnippet = `   } else if (fp->type == HTS_FILE) {\n      fpos_t pos;\n      fgetpos((FILE *) fp->pointer, &pos);\n#if defined(_WIN32) || defined(__CYGWIN__) || defined(__APPLE__) || defined(__ANDROID__)\n      return (size_t) pos;\n#else\n      return (size_t) pos.__pos;\n#endif                          /* _WIN32 || __CYGWIN__ || __APPLE__ || __ANDROID__ */\n   } else if (fp->type == HTS_DATA) {`;
const replaceSnippet = `   } else if (fp->type == HTS_FILE) {\n      long pos = ftell((FILE *) fp->pointer);\n      if (pos < 0) return 0;\n      return (size_t) pos;\n   } else if (fp->type == HTS_DATA) {`;

let out = src;
if (out.includes(findSnippet)) {
  out = out.replace(findSnippet, replaceSnippet);
} else if (out.includes(replaceSnippet)) {
  // already patched
} else {
  console.error("Failed to locate expected HTS_ftell block for wasm patch.");
  process.exit(1);
}

if (out !== src) {
  fs.writeFileSync(target, out, "utf8");
  console.log("Applied WASM vendor patch:", target);
} else {
  console.log("WASM vendor patch already applied:", target);
}
