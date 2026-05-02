import fs from "node:fs/promises";
import { createWriteStream } from "node:fs";
import path from "node:path";
import https from "node:https";
import { pipeline } from "node:stream/promises";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const assetsDir = path.join(root, "assets");
const dicDir = path.join(assetsDir, "dic");
const voiceFile = path.join(assetsDir, "voice.htsvoice");
const markerFile = path.join(assetsDir, ".assets-version");

const version = "v1.11.1";
const dictUrl = "https://github.com/r9y9/open_jtalk/releases/download/v1.11.1/open_jtalk_dic_utf_8-1.11.tar.gz";
const voiceUrl = "https://raw.githubusercontent.com/r9y9/pyopenjtalk/master/pyopenjtalk/htsvoice/mei_normal.htsvoice";

async function download(url, outPath, redirects = 0) {
  if (redirects > 5) {
    throw new Error(`Too many redirects while downloading ${url}`);
  }
  await fs.mkdir(path.dirname(outPath), { recursive: true });
  await new Promise((resolve, reject) => {
    https.get(url, (res) => {
      if (res.statusCode && res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        download(res.headers.location, outPath, redirects + 1).then(resolve).catch(reject);
        return;
      }
      if (res.statusCode && res.statusCode >= 400) {
        reject(new Error(`Download failed ${url}: ${res.statusCode}`));
        return;
      }
      pipeline(res, createWriteStream(outPath)).then(resolve).catch(reject);
    }).on("error", reject);
  });
}

async function ensureAssets() {
  await fs.mkdir(assetsDir, { recursive: true });
  const hasCurrentAssets =
    (await fs
      .readFile(markerFile, "utf8")
      .then((v) => v.trim() === version)
      .catch(() => false)) &&
    (await fs
      .stat(path.join(dicDir, "sys.dic"))
      .then((s) => s.size > 0)
      .catch(() => false)) &&
    (await fs
      .stat(voiceFile)
      .then((s) => s.size > 0)
      .catch(() => false));

  if (hasCurrentAssets) {
    console.log("openjtalkjs: assets already prepared");
    return;
  }

  const tgz = path.join(assetsDir, "dic.tar.gz");
  await download(dictUrl, tgz);
  const stat = await fs.stat(tgz);
  if (stat.size === 0) {
    throw new Error("Downloaded dictionary archive is empty");
  }
  const untar = spawnSync("tar", ["-xzf", tgz, "-C", assetsDir], { stdio: "inherit" });
  if (untar.status !== 0) {
    throw new Error("Failed to extract dictionary archive");
  }
  const extracted = path.join(assetsDir, "open_jtalk_dic_utf_8-1.11");
  await fs.rm(dicDir, { recursive: true, force: true });
  await fs.rename(extracted, dicDir);
  await fs.rm(tgz, { force: true });

  await download(voiceUrl, voiceFile);
  await fs.writeFile(markerFile, `${version}\n`, "utf8");
}

await ensureAssets();
console.log("openjtalkjs: assets prepared (dict + voice)");
