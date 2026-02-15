// Terminal output formatter
import pc from 'picocolors';
import type { ScanResult, Severity, Grade } from './types.js';

// Color function interface
interface ColorFunctions {
  green: (s: string) => string;
  yellow: (s: string) => string;
  red: (s: string) => string;
  blue: (s: string) => string;
  gray: (s: string) => string;
  bold: (s: string) => string;
  dim: (s: string) => string;
}

export function formatTerminal(result: ScanResult, options: { noColor?: boolean; verbose?: boolean } = {}): string {
  const { noColor = false, verbose = false } = options;
  const lines: string[] = [];
  
  // Apply color functions
  const color: ColorFunctions = noColor ? {
    green: (s: string) => s,
    yellow: (s: string) => s,
    red: (s: string) => s,
    blue: (s: string) => s,
    gray: (s: string) => s,
    bold: (s: string) => s,
    dim: (s: string) => s,
  } : pc as ColorFunctions;
  
  // Header
  lines.push(color.blue('🔍') + ` Scanning skill: ${result.meta.skillName}`);
  lines.push('');
  
  // Score header
  const scoreEmoji = result.score.grade === 'SAFE' ? '✅' : result.score.grade === 'CAUTION' ? '⚠️' : '❌';
  const scoreColor = result.score.grade === 'SAFE' ? color.green : result.score.grade === 'CAUTION' ? color.yellow : color.red;
  lines.push(scoreEmoji + ` Trust Score: ${scoreColor(`${result.score.value}/100`)} — ${scoreColor(result.score.grade)}`);
  lines.push('');
  
  // Category table
  lines.push('  ┌────────────┬──────────┬────────────────────────────────┐');
  lines.push('  │ Category   │ Risk     │ Details                        │');
  lines.push('  ├────────────┼──────────┼────────────────────────────────┤');
  lines.push(`  │ Exec       │ ${formatRiskBadge(result.score.factors.execRisk, color)} │ ${formatRiskDetails('exec', result).padEnd(30)}│`);
  lines.push(`  │ FileSystem │ ${formatRiskBadge(result.score.factors.fsRisk, color)} │ ${formatRiskDetails('fs', result).padEnd(30)}│`);
  lines.push(`  │ Network    │ ${formatRiskBadge(result.score.factors.networkRisk, color)} │ ${formatRiskDetails('network', result).padEnd(30)}│`);
  lines.push(`  │ Obfuscation│ ${formatRiskBadge(result.score.factors.obfuscationRisk, color)} │ ${formatRiskDetails('obfuscation', result).padEnd(30)}│`);
  lines.push(`  │ Credentials│ ${formatRiskBadge(result.score.factors.credentialRisk, color)} │ ${formatRiskDetails('credential', result).padEnd(30)}│`);
  lines.push('  └────────────┴──────────┴────────────────────────────────┘');
  lines.push('');
  
  // Findings summary
  const criticalCount = result.findings.filter(f => f.severity === 'critical').length;
  const highCount = result.findings.filter(f => f.severity === 'high').length;
  const mediumCount = result.findings.filter(f => f.severity === 'medium').length;
  const lowCount = result.findings.filter(f => f.severity === 'low').length;
  
  lines.push(`Found ${result.findings.length} findings (${lowCount} low, ${mediumCount} medium, ${highCount} high, ${criticalCount} critical)`);
  lines.push(`View full report: trust-hub report ./${result.meta.skillName}`);
  
  // Verbose output
  if (verbose && result.findings.length > 0) {
    lines.push('');
    lines.push(color.bold('Detailed Findings:'));
    
    for (const finding of result.findings) {
      const sevColor = finding.severity === 'critical' || finding.severity === 'high' ? color.red :
                       finding.severity === 'medium' ? color.yellow : color.gray;
      lines.push(`  ${sevColor(`[${finding.severity.toUpperCase()}]`)} ${finding.file}:${finding.line}`);
      lines.push(`    ${finding.message}`);
      if (finding.codeSnippet) {
        lines.push(`    ${color.dim(finding.codeSnippet)}`);
      }
    }
  }
  
  return lines.join('\n');
}

function formatRiskBadge(risk: number, color: ColorFunctions): string {
  if (risk === 0) return color.green('✅ None ');
  if (risk <= 10) return color.yellow('⚠️ Low  ');
  if (risk <= 25) return color.yellow('🔶 Med  ');
  if (risk <= 40) return color.red('🔴 High ');
  return color.red('🔴 Crit ');
}

function formatRiskDetails(category: string, result: ScanResult): string {
  const typeMap: Record<string, string> = {
    exec: 'exec_pattern',
    fs: 'fs_operation',
    network: 'network_call',
    obfuscation: 'obfuscation',
    credential: 'credential',
  };
  
  const findings = result.findings.filter(f => f.type === typeMap[category]);
  if (findings.length === 0) {
    const messages: Record<string, string> = {
      exec: 'No exec/eval patterns',
      fs: 'No file system operations',
      network: 'No network calls',
      obfuscation: 'Clear code',
      credential: 'No hardcoded secrets',
    };
    return messages[category];
  }
  
  const critical = findings.filter(f => f.severity === 'critical').length;
  const high = findings.filter(f => f.severity === 'high').length;
  const medium = findings.filter(f => f.severity === 'medium').length;
  const low = findings.filter(f => f.severity === 'low').length;
  
  if (critical > 0) return `${critical} critical pattern${critical > 1 ? 's' : ''} detected`;
  if (high > 0) return `${high} high-risk pattern${high > 1 ? 's' : ''}`;
  if (medium > 0) return `${medium} medium-risk pattern${medium > 1 ? 's' : ''}`;
  return `${low} low-risk pattern${low > 1 ? 's' : ''}`;
}

export function formatError(message: string, options: { noColor?: boolean } = {}): string {
  const color = options.noColor ? { red: (s: string) => s, gray: (s: string) => s } : pc;
  const lines: string[] = [];
  
  lines.push(color.red('❌ Error: ') + message);
  lines.push('');
  lines.push(color.gray('Usage: trust-hub scan <path>'));
  lines.push(color.gray('       trust-hub scan-all <directory>'));
  
  return lines.join('\n');
}
