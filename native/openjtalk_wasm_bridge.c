#include <math.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifdef __EMSCRIPTEN__
#include <emscripten/emscripten.h>
#define OJT_EXPORT EMSCRIPTEN_KEEPALIVE
#else
#define OJT_EXPORT
#endif

#include "mecab.h"
#include "HTS_engine.h"
#include "jpcommon.h"
#include "njd.h"
#include "mecab2njd.h"
#include "njd2jpcommon.h"
#include "njd_set_accent_phrase.h"
#include "njd_set_accent_type.h"
#include "njd_set_digit.h"
#include "njd_set_long_vowel.h"
#include "njd_set_pronunciation.h"
#include "njd_set_unvoiced_vowel.h"
#include "text2mecab.h"

typedef struct {
  Mecab mecab;
  NJD njd;
  JPCommon jpcommon;
  HTS_Engine engine;
  bool initialized;
  bool voice_loaded;
} BridgeContext;

static BridgeContext g_ctx = {0};

static void clear_frontend(void) {
  JPCommon_refresh(&g_ctx.jpcommon);
  NJD_refresh(&g_ctx.njd);
  Mecab_refresh(&g_ctx.mecab);
}

static void reset_context(void) {
  if (!g_ctx.initialized) return;
  Mecab_clear(&g_ctx.mecab);
  NJD_clear(&g_ctx.njd);
  JPCommon_clear(&g_ctx.jpcommon);
  HTS_Engine_clear(&g_ctx.engine);
  memset(&g_ctx, 0, sizeof(g_ctx));
}

static int run_frontend(const char *text) {
  char buff[8192];
  if (!text) return -1;
  text2mecab(buff, text);
  Mecab_analysis(&g_ctx.mecab, buff);
  mecab2njd(&g_ctx.njd, Mecab_get_feature(&g_ctx.mecab), Mecab_get_size(&g_ctx.mecab));
  njd_set_pronunciation(&g_ctx.njd);
  njd_set_digit(&g_ctx.njd);
  njd_set_accent_phrase(&g_ctx.njd);
  njd_set_accent_type(&g_ctx.njd);
  njd_set_unvoiced_vowel(&g_ctx.njd);
  njd_set_long_vowel(&g_ctx.njd);
  return 0;
}

static double extract_option(const char *json, const char *key, double fallback) {
  char pattern[64];
  char *pos;
  if (!json || !key) return fallback;
  snprintf(pattern, sizeof(pattern), "\"%s\"", key);
  pos = strstr((char *)json, pattern);
  if (!pos) return fallback;
  pos = strchr(pos, ':');
  if (!pos) return fallback;
  return strtod(pos + 1, NULL);
}

OJT_EXPORT int ojt_configure(const char *dic_path, const char *voice_path) {
  char *voice_list[1];

  if (!dic_path || !voice_path) return -1;

  reset_context();

  Mecab_initialize(&g_ctx.mecab);
  NJD_initialize(&g_ctx.njd);
  JPCommon_initialize(&g_ctx.jpcommon);
  HTS_Engine_initialize(&g_ctx.engine);

  if (Mecab_load(&g_ctx.mecab, (char *)dic_path) != TRUE) {
    reset_context();
    return -1;
  }

  voice_list[0] = (char *)voice_path;
  if (HTS_Engine_load(&g_ctx.engine, voice_list, 1) != TRUE) {
    reset_context();
    return -1;
  }

  g_ctx.initialized = true;
  g_ctx.voice_loaded = true;
  return 0;
}

OJT_EXPORT int ojt_g2p(const char *text, int kana, char *out, int out_len) {
  int n;
  int i;
  int written = 0;
  char **labels;

  if (!g_ctx.initialized || !text || !out || out_len <= 0) return -1;
  out[0] = '\0';

  if (run_frontend(text) != 0) return -1;

  if (kana) {
    NJDNode *node = g_ctx.njd.head;
    for (; node != NULL; node = node->next) {
      const char *pos = NJDNode_get_pos(node);
      const char *str = NJDNode_get_string(node);
      const char *pron = NJDNode_get_pron(node);
      const char *src = (pos && strcmp(pos, "記号") == 0) ? (str ? str : "") : (pron ? pron : "");
      int j;
      for (j = 0; src[j] != '\0'; j++) {
        if (src[j] == '\'') continue;
        if (written + 1 >= out_len) {
          clear_frontend();
          return -1;
        }
        out[written++] = src[j];
      }
    }
    out[written] = '\0';
    clear_frontend();
    return written;
  }

  njd2jpcommon(&g_ctx.jpcommon, &g_ctx.njd);
  JPCommon_make_label(&g_ctx.jpcommon);

  n = JPCommon_get_label_size(&g_ctx.jpcommon);
  labels = JPCommon_get_label_feature(&g_ctx.jpcommon);

  for (i = 1; i < n - 1; i++) {
    const char *label = labels[i] ? labels[i] : "";
    const char *dash = strchr(label, '-');
    const char *plus;
    int len;

    if (!dash) continue;
    plus = strchr(dash + 1, '+');
    if (!plus || plus <= dash + 1) continue;

    len = (int)(plus - (dash + 1));
    if (written > 0) {
      if (written + 1 >= out_len) {
        clear_frontend();
        return -1;
      }
      out[written++] = ' ';
    }

    if (written + len >= out_len) {
      clear_frontend();
      return -1;
    }
    memcpy(out + written, dash + 1, (size_t)len);
    written += len;
  }

  out[written] = '\0';
  clear_frontend();
  return written;
}

OJT_EXPORT int ojt_extract_full_context(const char *text, char *out, int out_len) {
  int n;
  int i;
  int written = 0;
  char **labels;

  if (!g_ctx.initialized || !text || !out || out_len <= 0) return -1;
  out[0] = '\0';

  if (run_frontend(text) != 0) return -1;
  njd2jpcommon(&g_ctx.jpcommon, &g_ctx.njd);
  JPCommon_make_label(&g_ctx.jpcommon);

  n = JPCommon_get_label_size(&g_ctx.jpcommon);
  labels = JPCommon_get_label_feature(&g_ctx.jpcommon);

  for (i = 0; i < n; i++) {
    const char *label = labels[i] ? labels[i] : "";
    int len = (int)strlen(label);

    if (written + len + 1 >= out_len) {
      clear_frontend();
      return -1;
    }
    memcpy(out + written, label, (size_t)len);
    written += len;
    out[written++] = '\n';
  }

  out[written] = '\0';
  clear_frontend();
  return written;
}

OJT_EXPORT int ojt_run_frontend(const char *text, char *out, int out_len) {
  NJDNode *node;
  int written = 0;

  if (!g_ctx.initialized || !text || !out || out_len <= 0) return -1;
  out[0] = '\0';

  if (run_frontend(text) != 0) return -1;

  for (node = g_ctx.njd.head; node != NULL; node = node->next) {
    const char *str        = NJDNode_get_string(node)     ? NJDNode_get_string(node)     : "";
    const char *pos        = NJDNode_get_pos(node)        ? NJDNode_get_pos(node)        : "";
    const char *pg1        = NJDNode_get_pos_group1(node) ? NJDNode_get_pos_group1(node) : "";
    const char *pg2        = NJDNode_get_pos_group2(node) ? NJDNode_get_pos_group2(node) : "";
    const char *pg3        = NJDNode_get_pos_group3(node) ? NJDNode_get_pos_group3(node) : "";
    const char *ctype      = NJDNode_get_ctype(node)      ? NJDNode_get_ctype(node)      : "";
    const char *cform      = NJDNode_get_cform(node)      ? NJDNode_get_cform(node)      : "";
    const char *orig       = NJDNode_get_orig(node)       ? NJDNode_get_orig(node)       : "";
    const char *read       = NJDNode_get_read(node)       ? NJDNode_get_read(node)       : "";
    const char *pron       = NJDNode_get_pron(node)       ? NJDNode_get_pron(node)       : "";
    const char *chain_rule = NJDNode_get_chain_rule(node) ? NJDNode_get_chain_rule(node) : "";
    int acc        = NJDNode_get_acc(node);
    int mora_size  = NJDNode_get_mora_size(node);
    int chain_flag = NJDNode_get_chain_flag(node);
    char buf[4096];
    int n = snprintf(buf, sizeof(buf),
      "{\"string\":\"%s\",\"pos\":\"%s\",\"pos_group1\":\"%s\",\"pos_group2\":\"%s\","
      "\"pos_group3\":\"%s\",\"ctype\":\"%s\",\"cform\":\"%s\",\"orig\":\"%s\","
      "\"read\":\"%s\",\"pron\":\"%s\",\"acc\":%d,\"mora_size\":%d,"
      "\"chain_rule\":\"%s\",\"chain_flag\":%d}\n",
      str, pos, pg1, pg2, pg3, ctype, cform, orig, read, pron,
      acc, mora_size, chain_rule, chain_flag);
    if (n <= 0 || written + n >= out_len) { clear_frontend(); return -1; }
    memcpy(out + written, buf, (size_t)n);
    written += n;
  }

  out[written] = '\0';
  clear_frontend();
  return written;
}

OJT_EXPORT int ojt_synthesize(const char *text, const char *options_json, float *out_pcm, int out_len, int *sample_rate) {
  int n;
  int i;
  size_t nsamples;
  double speed;
  double alpha;
  double beta;
  double volume;

  if (!g_ctx.initialized || !g_ctx.voice_loaded || !text || !out_pcm || out_len <= 0 || !sample_rate) return -1;

  speed = extract_option(options_json, "speed", 1.0);
  alpha = extract_option(options_json, "alpha", 0.55);
  beta = extract_option(options_json, "beta", 0.0);
  volume = extract_option(options_json, "volume", 0.0);

  HTS_Engine_set_speed(&g_ctx.engine, speed);
  HTS_Engine_set_alpha(&g_ctx.engine, alpha);
  HTS_Engine_set_beta(&g_ctx.engine, beta);
  HTS_Engine_set_volume(&g_ctx.engine, volume);

  if (run_frontend(text) != 0) return -1;
  njd2jpcommon(&g_ctx.jpcommon, &g_ctx.njd);
  JPCommon_make_label(&g_ctx.jpcommon);

  n = JPCommon_get_label_size(&g_ctx.jpcommon);
  if (n <= 2) {
    clear_frontend();
    return -1;
  }

  if (HTS_Engine_synthesize_from_strings(&g_ctx.engine, JPCommon_get_label_feature(&g_ctx.jpcommon), n) != TRUE) {
    HTS_Engine_refresh(&g_ctx.engine);
    clear_frontend();
    return -1;
  }

  nsamples = HTS_Engine_get_nsamples(&g_ctx.engine);
  *sample_rate = (int)HTS_Engine_get_sampling_frequency(&g_ctx.engine);

  if ((int)nsamples > out_len) {
    HTS_Engine_refresh(&g_ctx.engine);
    clear_frontend();
    return -1;
  }

  for (i = 0; i < (int)nsamples; i++) {
    out_pcm[i] = (float)HTS_Engine_get_generated_speech(&g_ctx.engine, (size_t)i);
  }

  HTS_Engine_refresh(&g_ctx.engine);
  clear_frontend();
  return (int)nsamples;
}
