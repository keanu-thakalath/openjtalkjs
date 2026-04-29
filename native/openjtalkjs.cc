#include <napi.h>

#include <algorithm>
#include <cmath>
#include <mutex>
#include <regex>
#include <string>
#include <vector>

#include "mecab.h"
extern "C" {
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
}

namespace {
struct EngineContext {
  Mecab mecab;
  NJD njd;
  JPCommon jpcommon;
  HTS_Engine engine;
  bool initialized{false};
  bool voice_loaded{false};
};

EngineContext g_ctx;
std::mutex g_mu;
std::string g_dic_path;
std::string g_voice_path;

void ClearFrontend() {
  JPCommon_refresh(&g_ctx.jpcommon);
  NJD_refresh(&g_ctx.njd);
  Mecab_refresh(&g_ctx.mecab);
}

void RunFrontend(const std::string& text) {
  char buff[8192];
  text2mecab(buff, text.c_str());
  Mecab_analysis(&g_ctx.mecab, buff);
  mecab2njd(&g_ctx.njd, Mecab_get_feature(&g_ctx.mecab), Mecab_get_size(&g_ctx.mecab));
  njd_set_pronunciation(&g_ctx.njd);
  njd_set_digit(&g_ctx.njd);
  njd_set_accent_phrase(&g_ctx.njd);
  njd_set_accent_type(&g_ctx.njd);
  njd_set_unvoiced_vowel(&g_ctx.njd);
  njd_set_long_vowel(&g_ctx.njd);
}

void EnsureInitialized(Napi::Env env) {
  if (g_ctx.initialized) return;
  if (g_dic_path.empty()) {
    Napi::Error::New(env, "Dictionary path is not configured").ThrowAsJavaScriptException();
    return;
  }

  Mecab_initialize(&g_ctx.mecab);
  NJD_initialize(&g_ctx.njd);
  JPCommon_initialize(&g_ctx.jpcommon);
  HTS_Engine_initialize(&g_ctx.engine);

  if (Mecab_load(&g_ctx.mecab, const_cast<char*>(g_dic_path.c_str())) != TRUE) {
    Napi::Error::New(env, "Failed to load Open JTalk dictionary").ThrowAsJavaScriptException();
    return;
  }

  if (!g_voice_path.empty()) {
    char* voice = const_cast<char*>(g_voice_path.c_str());
    if (HTS_Engine_load(&g_ctx.engine, &voice, 1) == TRUE) {
      g_ctx.voice_loaded = true;
    }
  }

  g_ctx.initialized = true;
}

double ExtractOption(const std::string& json, const std::string& key, double default_value) {
  try {
    std::regex re("\\\"" + key + "\\\"\\s*:\\s*(-?[0-9]+(?:\\.[0-9]+)?)");
    std::smatch m;
    if (std::regex_search(json, m, re) && m.size() > 1) {
      return std::stod(m[1].str());
    }
  } catch (...) {
  }
  return default_value;
}

Napi::Value Configure(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();
  if (info.Length() < 2 || !info[0].IsString() || !info[1].IsString()) {
    Napi::TypeError::New(env, "configure(dicPath, voicePath) requires two string args").ThrowAsJavaScriptException();
    return env.Null();
  }

  std::lock_guard<std::mutex> lk(g_mu);
  g_dic_path = info[0].As<Napi::String>().Utf8Value();
  g_voice_path = info[1].As<Napi::String>().Utf8Value();

  if (g_ctx.initialized) {
    Mecab_clear(&g_ctx.mecab);
    NJD_clear(&g_ctx.njd);
    JPCommon_clear(&g_ctx.jpcommon);
    HTS_Engine_clear(&g_ctx.engine);
    g_ctx = EngineContext{};
  }

  EnsureInitialized(env);
  return env.Undefined();
}

Napi::Value G2PSync(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();
  if (info.Length() < 2 || !info[0].IsString() || !info[1].IsBoolean()) {
    Napi::TypeError::New(env, "g2pSync(text, kana) requires (string, boolean)").ThrowAsJavaScriptException();
    return env.Null();
  }

  std::lock_guard<std::mutex> lk(g_mu);
  EnsureInitialized(env);
  if (env.IsExceptionPending()) return env.Null();

  const std::string text = info[0].As<Napi::String>().Utf8Value();
  const bool kana = info[1].As<Napi::Boolean>().Value();

  RunFrontend(text);

  if (kana) {
    std::string out;
    for (NJDNode* node = g_ctx.njd.head; node != nullptr; node = node->next) {
      const char* pos = NJDNode_get_pos(node);
      const char* str = NJDNode_get_string(node);
      const char* pron = NJDNode_get_pron(node);
      std::string p = (pos && std::string(pos) == "記号") ? (str ? str : "") : (pron ? pron : "");
      p.erase(std::remove(p.begin(), p.end(), '\''), p.end());
      const std::string rsq = "’";
      size_t idx = 0;
      while ((idx = p.find(rsq, idx)) != std::string::npos) {
        p.erase(idx, rsq.size());
      }
      out += p;
    }
    ClearFrontend();
    return Napi::String::New(env, out);
  }

  njd2jpcommon(&g_ctx.jpcommon, &g_ctx.njd);
  JPCommon_make_label(&g_ctx.jpcommon);

  std::vector<std::string> phones;
  const int n = JPCommon_get_label_size(&g_ctx.jpcommon);
  char** labels = JPCommon_get_label_feature(&g_ctx.jpcommon);
  for (int i = 1; i < n - 1; ++i) {
    std::string s = labels[i] ? labels[i] : "";
    const size_t dash = s.find('-');
    const size_t plus = s.find('+', dash == std::string::npos ? 0 : dash + 1);
    if (dash != std::string::npos && plus != std::string::npos && plus > dash + 1) {
      phones.push_back(s.substr(dash + 1, plus - dash - 1));
    }
  }

  std::string out;
  for (size_t i = 0; i < phones.size(); ++i) {
    if (i) out += " ";
    out += phones[i];
  }

  ClearFrontend();
  return Napi::String::New(env, out);
}

Napi::Value G2PAsync(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();
  if (info.Length() < 2 || !info[0].IsString() || !info[1].IsBoolean()) {
    Napi::TypeError::New(env, "g2pAsync(text, kana) requires (string, boolean)").ThrowAsJavaScriptException();
    return env.Null();
  }
  auto deferred = Napi::Promise::Deferred::New(env);
  Napi::Value val = G2PSync(info);
  if (env.IsExceptionPending()) return env.Null();
  deferred.Resolve(val);
  return deferred.Promise();
}

Napi::Value ExtractFullContextSync(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();
  if (info.Length() < 2 || !info[0].IsString() || !info[1].IsBoolean()) {
    Napi::TypeError::New(env, "extractFullContextSync(text, runMecab) requires (string, boolean)").ThrowAsJavaScriptException();
    return env.Null();
  }

  std::lock_guard<std::mutex> lk(g_mu);
  EnsureInitialized(env);
  if (env.IsExceptionPending()) return env.Null();

  const std::string text = info[0].As<Napi::String>().Utf8Value();
  RunFrontend(text);
  njd2jpcommon(&g_ctx.jpcommon, &g_ctx.njd);
  JPCommon_make_label(&g_ctx.jpcommon);

  const int n = JPCommon_get_label_size(&g_ctx.jpcommon);
  char** labels = JPCommon_get_label_feature(&g_ctx.jpcommon);
  Napi::Array out = Napi::Array::New(env, n);
  for (int i = 0; i < n; ++i) {
    out.Set(i, Napi::String::New(env, labels[i] ? labels[i] : ""));
  }
  ClearFrontend();
  return out;
}

Napi::Value ExtractFullContextAsync(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();
  auto deferred = Napi::Promise::Deferred::New(env);
  Napi::Value val = ExtractFullContextSync(info);
  if (env.IsExceptionPending()) return env.Null();
  deferred.Resolve(val);
  return deferred.Promise();
}

Napi::Value SynthesizeSync(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();
  if (info.Length() < 2 || !info[0].IsString() || !info[1].IsString()) {
    Napi::TypeError::New(env, "synthesizeSync(text, optionsJson) requires (string, string)").ThrowAsJavaScriptException();
    return env.Null();
  }

  std::lock_guard<std::mutex> lk(g_mu);
  EnsureInitialized(env);
  if (env.IsExceptionPending()) return env.Null();
  if (!g_ctx.voice_loaded) {
    Napi::Error::New(env, "Voice model is not loaded; provide a valid .htsvoice").ThrowAsJavaScriptException();
    return env.Null();
  }

  const std::string text = info[0].As<Napi::String>().Utf8Value();
  const std::string options = info[1].As<Napi::String>().Utf8Value();

  const double speed = ExtractOption(options, "speed", 1.0);
  const double alpha = ExtractOption(options, "alpha", 0.55);
  const double beta = ExtractOption(options, "beta", 0.0);
  const double volume = ExtractOption(options, "volume", 0.0);

  HTS_Engine_set_speed(&g_ctx.engine, speed);
  HTS_Engine_set_alpha(&g_ctx.engine, alpha);
  HTS_Engine_set_beta(&g_ctx.engine, beta);
  HTS_Engine_set_volume(&g_ctx.engine, volume);

  RunFrontend(text);
  njd2jpcommon(&g_ctx.jpcommon, &g_ctx.njd);
  JPCommon_make_label(&g_ctx.jpcommon);

  const int n = JPCommon_get_label_size(&g_ctx.jpcommon);
  if (n <= 2) {
    ClearFrontend();
    Napi::Error::New(env, "Failed to generate full-context labels").ThrowAsJavaScriptException();
    return env.Null();
  }

  if (HTS_Engine_synthesize_from_strings(&g_ctx.engine, JPCommon_get_label_feature(&g_ctx.jpcommon), n) != TRUE) {
    HTS_Engine_refresh(&g_ctx.engine);
    ClearFrontend();
    Napi::Error::New(env, "HTS synthesis failed").ThrowAsJavaScriptException();
    return env.Null();
  }

  const size_t nsamples = HTS_Engine_get_nsamples(&g_ctx.engine);
  const size_t sample_rate = HTS_Engine_get_sampling_frequency(&g_ctx.engine);

  Napi::Array pcm = Napi::Array::New(env, nsamples);
  for (size_t i = 0; i < nsamples; ++i) {
    pcm.Set(i, Napi::Number::New(env, HTS_Engine_get_generated_speech(&g_ctx.engine, i)));
  }

  HTS_Engine_refresh(&g_ctx.engine);
  ClearFrontend();

  Napi::Object out = Napi::Object::New(env);
  out.Set("pcm", pcm);
  out.Set("sampleRate", Napi::Number::New(env, sample_rate));
  return out;
}

Napi::Value SynthesizeAsync(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();
  auto deferred = Napi::Promise::Deferred::New(env);
  Napi::Value val = SynthesizeSync(info);
  if (env.IsExceptionPending()) return env.Null();
  deferred.Resolve(val);
  return deferred.Promise();
}

Napi::Value RunFrontendSync(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();
  if (info.Length() < 1 || !info[0].IsString()) {
    Napi::TypeError::New(env, "runFrontendSync(text) requires (string)").ThrowAsJavaScriptException();
    return env.Null();
  }

  std::lock_guard<std::mutex> lk(g_mu);
  EnsureInitialized(env);
  if (env.IsExceptionPending()) return env.Null();

  const std::string text = info[0].As<Napi::String>().Utf8Value();
  RunFrontend(text);

  auto safe = [](const char* s) -> const char* { return s ? s : ""; };

  Napi::Array out = Napi::Array::New(env);
  uint32_t idx = 0;
  for (NJDNode* node = g_ctx.njd.head; node != nullptr; node = node->next) {
    Napi::Object obj = Napi::Object::New(env);
    obj.Set("string",     Napi::String::New(env, safe(NJDNode_get_string(node))));
    obj.Set("pos",        Napi::String::New(env, safe(NJDNode_get_pos(node))));
    obj.Set("pos_group1", Napi::String::New(env, safe(NJDNode_get_pos_group1(node))));
    obj.Set("pos_group2", Napi::String::New(env, safe(NJDNode_get_pos_group2(node))));
    obj.Set("pos_group3", Napi::String::New(env, safe(NJDNode_get_pos_group3(node))));
    obj.Set("ctype",      Napi::String::New(env, safe(NJDNode_get_ctype(node))));
    obj.Set("cform",      Napi::String::New(env, safe(NJDNode_get_cform(node))));
    obj.Set("orig",       Napi::String::New(env, safe(NJDNode_get_orig(node))));
    obj.Set("read",       Napi::String::New(env, safe(NJDNode_get_read(node))));
    obj.Set("pron",       Napi::String::New(env, safe(NJDNode_get_pron(node))));
    obj.Set("acc",        Napi::Number::New(env, NJDNode_get_acc(node)));
    obj.Set("mora_size",  Napi::Number::New(env, NJDNode_get_mora_size(node)));
    obj.Set("chain_rule", Napi::String::New(env, safe(NJDNode_get_chain_rule(node))));
    obj.Set("chain_flag", Napi::Number::New(env, NJDNode_get_chain_flag(node)));
    out.Set(idx++, obj);
  }

  ClearFrontend();
  return out;
}

Napi::Value RunFrontendAsync(const Napi::CallbackInfo& info) {
  Napi::Env env = info.Env();
  auto deferred = Napi::Promise::Deferred::New(env);
  Napi::Value val = RunFrontendSync(info);
  if (env.IsExceptionPending()) return env.Null();
  deferred.Resolve(val);
  return deferred.Promise();
}

Napi::Object Init(Napi::Env env, Napi::Object exports) {
  exports.Set("configure", Napi::Function::New(env, Configure));
  exports.Set("g2pSync", Napi::Function::New(env, G2PSync));
  exports.Set("g2pAsync", Napi::Function::New(env, G2PAsync));
  exports.Set("extractFullContextSync", Napi::Function::New(env, ExtractFullContextSync));
  exports.Set("extractFullContextAsync", Napi::Function::New(env, ExtractFullContextAsync));
  exports.Set("synthesizeSync", Napi::Function::New(env, SynthesizeSync));
  exports.Set("synthesizeAsync", Napi::Function::New(env, SynthesizeAsync));
  exports.Set("runFrontendSync", Napi::Function::New(env, RunFrontendSync));
  exports.Set("runFrontendAsync", Napi::Function::New(env, RunFrontendAsync));
  return exports;
}
}  // namespace

NODE_API_MODULE(openjtalkjs, Init)
