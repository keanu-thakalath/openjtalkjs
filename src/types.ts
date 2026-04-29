export interface OpenJTalkConfig {
  dicPath?: string;
  voicePath?: string;
}

export interface G2POptions {
  kana?: boolean;
}

export interface ExtractFullContextOptions {
  runMecab?: boolean;
}

export interface SynthesisOptions {
  sampleRate?: number;
  fperiod?: number;
  alpha?: number;
  beta?: number;
  speed?: number;
  volume?: number;
  msdThreshold?: number[];
  useLogGain?: boolean;
}

export interface SynthesisResult {
  pcm: Float32Array;
  sampleRate: number;
}
