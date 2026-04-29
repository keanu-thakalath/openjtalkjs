import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const root = process.cwd();
const configHeader = path.join(root, "vendor", "open_jtalk", "src", "mecab", "src", "config.h");

if (!existsSync(path.join(root, "vendor", "open_jtalk", "src"))) {
  throw new Error("Missing vendor/open_jtalk sources");
}
if (!existsSync(path.join(root, "vendor", "hts_engine_API", "src"))) {
  throw new Error("Missing vendor/hts_engine_API sources");
}

if (!existsSync(configHeader)) {
  mkdirSync(path.dirname(configHeader), { recursive: true });
  writeFileSync(
    configHeader,
    `#ifndef OPENJTALK_MECAB_CONFIG_H\n#define OPENJTALK_MECAB_CONFIG_H\n\n#define HAVE_CTYPE_H 1\n#define HAVE_DIRENT_H 1\n#define HAVE_FCNTL_H 1\n#define HAVE_GETENV 1\n#define HAVE_GETPAGESIZE 1\n#define HAVE_INTTYPES_H 1\n#define HAVE_MEMORY_H 1\n#define HAVE_MMAP 1\n#define HAVE_OPENDIR 1\n#define HAVE_SETJMP 1\n#define HAVE_SETJMP_H 1\n#define HAVE_SQRT 1\n#define HAVE_STDINT_H 1\n#define HAVE_STDLIB_H 1\n#define HAVE_STRINGS_H 1\n#define HAVE_STRING_H 1\n#define HAVE_STRSTR 1\n#define HAVE_SYS_MMAN_H 1\n#define HAVE_SYS_STAT_H 1\n#define HAVE_SYS_TIMES_H 1\n#define HAVE_SYS_TYPES_H 1\n#define HAVE_UNISTD_H 1\n#define HAVE_LIBM 1\n#define SIZEOF_CHAR 1\n#define SIZEOF_SHORT 2\n#define SIZEOF_INT 4\n#define SIZEOF_LONG 8\n#define SIZEOF_LONG_LONG 8\n#define SIZEOF_SIZE_T 8\n#define STDC_HEADERS 1\n\n#endif\n`,
    "utf8",
  );
}
