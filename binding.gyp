{
  "targets": [
    {
      "target_name": "openjtalkjs",
      "sources": [
        "native/openjtalkjs.cc",
        "<!@(find vendor/open_jtalk/src/jpcommon vendor/open_jtalk/src/mecab/src vendor/open_jtalk/src/mecab2njd vendor/open_jtalk/src/njd vendor/open_jtalk/src/njd2jpcommon vendor/open_jtalk/src/njd_set_accent_phrase vendor/open_jtalk/src/njd_set_accent_type vendor/open_jtalk/src/njd_set_digit vendor/open_jtalk/src/njd_set_long_vowel vendor/open_jtalk/src/njd_set_pronunciation vendor/open_jtalk/src/njd_set_unvoiced_vowel vendor/open_jtalk/src/text2mecab -name '*.c' -o -name '*.cpp')",
        "<!@(find vendor/hts_engine_API/src/lib -name '*.c')"
      ],
      "include_dirs": [
        "<!@(node -p \"require('node-addon-api').include\")",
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
        "vendor/hts_engine_API/src/include"
      ],
      "defines": [
        "NAPI_CPP_EXCEPTIONS",
        "HAVE_CONFIG_H",
        "DIC_VERSION=102",
        "MECAB_DEFAULT_RC=\"dummy\"",
        "PACKAGE=\"open_jtalk\"",
        "VERSION=\"1.10\"",
        "CHARSET_UTF_8",
        "MECAB_UTF8_USE_ONLY",
        "MECAB_CHARSET=utf-8",
        "AUDIO_PLAY_NONE"
      ],
      "cflags": ["-fexceptions"],
      "cflags_cc": ["-fexceptions"],
      "xcode_settings": {
        "GCC_ENABLE_CPP_EXCEPTIONS": "YES",
        "CLANG_CXX_LIBRARY": "libc++",
        "MACOSX_DEPLOYMENT_TARGET": "11.0"
      },
      "msvs_settings": {
        "VCCLCompilerTool": {
          "ExceptionHandling": 1
        }
      }
    }
  ]
}
