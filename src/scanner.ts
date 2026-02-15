// File scanner
import * as fs from 'fs';
import * as path from 'path';
import { glob } from 'glob';
import matter from 'gray-matter';
import type { Finding, Pattern, ScanResult, ScanMetadata, ScoreFactors, Grade, FindingType } from './types.js';
import { PATTERNS } from './patterns.js';

const SCANNER_VERSION = '1.0.0';
const MAX_FILE_SIZE = 1024 * 1024; // 1MB

// File extensions to scan
const CODE_EXTENSIONS = ['.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs'];
const CONFIG_EXTENSIONS = ['.json'];
const SKIP_DIRS = ['node_modules', 'dist', '.git', '__tests__', 'test', 'tests', 'fixtures'];

export interface ScanCallbacks {
  onProgress?: (update: { phase: string; current: number; total: number; message: string; findings: number }) => void;
}

export async function scanSkill(skillPath: string, callbacks?: ScanCallbacks): Promise<ScanResult> {
  const absolutePath = path.resolve(skillPath);
  const skillName = path.basename(absolutePath);
  const scannedAt = new Date().toISOString();
  
  callbacks?.onProgress?.({ phase: 'init', current: 0, total: 100, message: 'Initializing...', findings: 0 });
  
  // Check path exists
  if (!fs.existsSync(absolutePath)) {
    throw new Error(`Path does not exist: ${skillPath}`);
  }
  
  const stat = fs.statSync(absolutePath);
  if (!stat.isDirectory()) {
    throw new Error(`Path is not a directory: ${skillPath}`);
  }
  
  // Gather files to scan
  const files = await getFilesToScan(absolutePath);
  const total = files.length + 2; // +2 for init and scoring phases
  
  callbacks?.onProgress?.({ phase: 'scanning', current: 1, total, message: 'Scanning files...', findings: 0 });
  
  // Scan metadata
  const metadata = await scanMetadata(absolutePath);
  let skillVersion: string | undefined;
  
  if (metadata.hasSkillMd) {
    const skillMdPath = path.join(absolutePath, 'SKILL.md');
    try {
      const content = fs.readFileSync(skillMdPath, 'utf-8');
      const { data } = matter(content);
      skillVersion = data.version;
    } catch {
      // Ignore parse errors
    }
  }
  
  // Scan files for patterns
  const findings: Finding[] = [];
  const permissions = new Set<string>();
  let findingId = 0;
  let linesOfCode = 0;
  let current = 2;
  
  for (const file of files) {
    const relativeFile = path.relative(absolutePath, file);
    callbacks?.onProgress?.({ 
      phase: 'scanning', 
      current, 
      total, 
      message: `Scanning: ${relativeFile}`,
      findings: findings.length 
    });
    current++;
    
    try {
      const stat = fs.statSync(file);
      if (stat.size > MAX_FILE_SIZE) {
        continue; // Skip large files
      }
      
      // Skip binary files
      if (isBinaryFile(file)) {
        continue;
      }
      
      const content = fs.readFileSync(file, 'utf-8');
      linesOfCode += content.split('\n').length;
      
      const fileFindings = scanFileContent(file, absolutePath, content);
      for (const finding of fileFindings) {
        findings.push({ ...finding, id: `finding-${++findingId}` });
        if (getPermissionForType(finding.type)) {
          permissions.add(getPermissionForType(finding.type)!);
        }
      }
    } catch (err) {
      // Skip files that can't be read
    }
  }
  
  callbacks?.onProgress?.({ phase: 'scoring', current: total - 1, total, message: 'Calculating score...', findings: findings.length });
  
  // Calculate score
  const factors = calculateScoreFactors(findings);
  const score = calculateScore(factors);
  const grade = getGrade(score);
  const recommendation = getRecommendation(grade, findings);
  
  callbacks?.onProgress?.({ phase: 'done', current: total, total, message: 'Done', findings: findings.length });
  
  return {
    meta: {
      skillPath: skillPath,
      skillName,
      scannedAt,
      scannerVersion: SCANNER_VERSION,
      skillVersion,
    },
    score: {
      value: score,
      grade,
      factors,
    },
    findings,
    permissions: Array.from(permissions),
    recommendation,
    metadata: {
      ...metadata,
      filesScanned: files.length,
      linesOfCode,
    },
  };
}

async function getFilesToScan(dir: string): Promise<string[]> {
  const pattern = '**/*.{ts,tsx,js,jsx,mjs,cjs,json,md}';
  const files = await glob(pattern, {
    cwd: dir,
    ignore: SKIP_DIRS.map(d => `**/${d}/**`),
    nodir: true,
    absolute: true,
  });
  return files;
}

async function scanMetadata(dir: string): Promise<ScanMetadata> {
  const skillMdPath = path.join(dir, 'SKILL.md');
  const packageJsonPath = path.join(dir, 'package.json');
  
  return {
    hasSkillMd: fs.existsSync(skillMdPath),
    hasPackageJson: fs.existsSync(packageJsonPath),
    filesScanned: 0,
    linesOfCode: 0,
  };
}

function isBinaryFile(filepath: string): boolean {
  const ext = path.extname(filepath).toLowerCase();
  const binaryExts = ['.png', '.jpg', '.jpeg', '.gif', '.webp', '.svg', '.ico', '.woff', '.woff2', '.ttf', '.eot', '.pdf', '.zip'];
  return binaryExts.includes(ext);
}

function scanFileContent(filepath: string, basePath: string, content: string): Omit<Finding, 'id'>[] {
  const findings: Omit<Finding, 'id'>[] = [];
  const relativePath = path.relative(basePath, filepath);
  const lines = content.split('\n');
  
  // Skip test/fixture files
  if (isTestFile(relativePath)) {
    return findings;
  }
  
  for (const pattern of PATTERNS) {
    // Reset regex lastIndex
    pattern.regex.lastIndex = 0;
    
    let match;
    while ((match = pattern.regex.exec(content)) !== null) {
      const position = getLineAndColumn(content, match.index);
      
      // Skip if in comment
      if (isInComment(lines[position.line - 1] || '', position.column)) {
        continue;
      }
      
      findings.push({
        type: pattern.type,
        severity: pattern.severity,
        message: pattern.message,
        file: relativePath,
        line: position.line,
        column: position.column,
        pattern: pattern.id,
        codeSnippet: getSnippet(lines, position.line - 1),
      });
    }
  }
  
  return findings;
}

function isTestFile(filepath: string): boolean {
  const lower = filepath.toLowerCase();
  return lower.includes('__tests__') || 
         lower.includes('/test/') || 
         lower.includes('/tests/') ||
         lower.includes('.test.') ||
         lower.includes('.spec.');
}

function getLineAndColumn(content: string, index: number): { line: number; column: number } {
  const lines = content.substring(0, index).split('\n');
  return {
    line: lines.length,
    column: lines[lines.length - 1].length + 1,
  };
}

function isInComment(line: string, column: number): boolean {
  const beforeMatch = line.substring(0, column);
  return beforeMatch.includes('//') || beforeMatch.includes('/*') || beforeMatch.includes('*');
}

function getSnippet(lines: string[], lineIndex: number): string {
  return lines[lineIndex]?.trim() || '';
}

function calculateScoreFactors(findings: Finding[]): ScoreFactors {
  const factors: ScoreFactors = {
    execRisk: 0,
    fsRisk: 0,
    networkRisk: 0,
    obfuscationRisk: 0,
    credentialRisk: 0,
  };
  
  for (const finding of findings) {
    const pattern = PATTERNS.find(p => p.id === finding.pattern);
    if (!pattern) continue;
    
    switch (pattern.type) {
      case 'exec_pattern':
        factors.execRisk += pattern.deduction;
        break;
      case 'fs_operation':
        factors.fsRisk += pattern.deduction;
        break;
      case 'network_call':
        factors.networkRisk += pattern.deduction;
        break;
      case 'obfuscation':
        factors.obfuscationRisk += pattern.deduction;
        break;
      case 'credential':
        factors.credentialRisk += pattern.deduction;
        break;
    }
  }
  
  return factors;
}

function calculateScore(factors: ScoreFactors): number {
  const total = factors.execRisk + factors.fsRisk + factors.networkRisk + factors.obfuscationRisk + factors.credentialRisk;
  return Math.max(0, 100 - total);
}

function getGrade(score: number): Grade {
  if (score >= 80) return 'SAFE';
  if (score >= 50) return 'CAUTION';
  return 'UNSAFE';
}

function getRecommendation(grade: Grade, findings: Finding[]): string {
  const criticalCount = findings.filter(f => f.severity === 'critical').length;
  const highCount = findings.filter(f => f.severity === 'high').length;
  const mediumCount = findings.filter(f => f.severity === 'medium').length;
  
  if (grade === 'SAFE') {
    return 'Safe to use. This skill has minimal security concerns.';
  }
  
  if (grade === 'CAUTION') {
    if (highCount > 0) {
      return `Review recommended. This skill has ${highCount} high-severity finding(s) that should be evaluated.`;
    }
    return `Review recommended. This skill has ${mediumCount} medium-severity finding(s) worth investigating.`;
  }
  
  // UNSAFE
  if (criticalCount > 0) {
    return `Do not use. This skill has ${criticalCount} critical security issue(s) that pose significant risk.`;
  }
  return 'Do not use. This skill has multiple high-severity security issues.';
}

function getPermissionForType(type: FindingType): string | undefined {
  const mapping: Record<FindingType, string | undefined> = {
    exec_pattern: 'code:exec',
    fs_operation: 'filesystem:access',
    network_call: 'network:outbound',
    obfuscation: undefined,
    credential: 'credentials:access',
    metadata_permission: undefined,
  };
  return mapping[type];
}

export function getExitCode(grade: Grade, hasError: boolean = false): number {
  if (hasError) return 2;
  if (grade === 'UNSAFE') return 1;
  return 0;
}
