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

export interface NJDNode {
  string: string;
  pos: string;
  pos_group1: string;
  pos_group2: string;
  pos_group3: string;
  ctype: string;
  cform: string;
  orig: string;
  read: string;
  pron: string;
  acc: number;
  mora_size: number;
  chain_rule: string;
  chain_flag: number;
}
