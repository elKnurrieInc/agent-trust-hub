// Types for Agent Trust Hub

export type FindingType = 
  | 'exec_pattern'
  | 'fs_operation'
  | 'network_call'
  | 'obfuscation'
  | 'credential'
  | 'metadata_permission';

export type Severity = 'low' | 'medium' | 'high' | 'critical';
export type Grade = 'SAFE' | 'CAUTION' | 'UNSAFE';

export interface Finding {
  id: string;
  type: FindingType;
  severity: Severity;
  message: string;
  file: string;
  line: number;
  column?: number;
  pattern: string;
  codeSnippet?: string;
}

export interface ScoreFactors {
  execRisk: number;
  fsRisk: number;
  networkRisk: number;
  obfuscationRisk: number;
  credentialRisk: number;
}

export interface ScanMetadata {
  hasSkillMd: boolean;
  hasPackageJson: boolean;
  filesScanned: number;
  linesOfCode: number;
}

export interface ScanResult {
  meta: {
    skillPath: string;
    skillName: string;
    scannedAt: string;
    scannerVersion: string;
    skillVersion?: string;
  };
  score: {
    value: number;
    grade: Grade;
    factors: ScoreFactors;
  };
  findings: Finding[];
  permissions: string[];
  recommendation: string;
  metadata: ScanMetadata;
}

export interface Pattern {
  id: string;
  regex: RegExp;
  type: FindingType;
  severity: Severity;
  deduction: number;
  message: string;
  permission?: string;
}

export interface ScanOptions {
  verbose?: boolean;
  noColor?: boolean;
  quiet?: boolean;
  format?: 'json' | 'markdown';
  output?: string;
}

export interface ProgressUpdate {
  phase: 'init' | 'scanning' | 'scoring' | 'done' | 'error';
  current: number;
  total: number;
  message: string;
  findings: number;
}
