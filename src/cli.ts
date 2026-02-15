#!/usr/bin/env node
// CLI entry point
import { Command } from 'commander';
import * as fs from 'fs';
import * as path from 'path';
import { scanSkill, getExitCode } from './scanner.js';
import { formatJson, formatMarkdown } from './formatters.js';
import { formatTerminal, formatError } from './output.js';
import { ProgressBar } from './progress.js';

const VERSION = '1.0.0';

const program = new Command();

program
  .name('trust-hub')
  .description('Security scanner for OpenClaw skills')
  .version(VERSION);

// Global options
program
  .option('-f, --format <format>', 'Output format (json or markdown)', 'markdown')
  .option('-o, --output <file>', 'Output file path')
  .option('-v, --verbose', 'Show detailed analysis', false)
  .option('--no-color', 'Disable colored output', false)
  .option('-q, --quiet', 'Suppress non-error output', false);

// Scan command
program
  .command('scan <path>')
  .description('Scan a single skill')
  .action(async (skillPath: string) => {
    const options = program.opts();
    
    const progress = new ProgressBar({ 
      noColor: options.noColor, 
      quiet: options.quiet 
    });
    
    // Show initial progress immediately
    progress.update(0, 100, 'Initializing...', 0);
    
    try {
      const result = await scanSkill(skillPath, {
        onProgress: (update) => {
          progress.update(update.current, update.total, update.message, update.findings);
        }
      });
      
      progress.done();
      
      // Output result
      let output: string;
      if (options.format === 'json') {
        output = formatJson(result);
      } else {
        output = formatTerminal(result, { noColor: options.noColor, verbose: options.verbose });
      }
      
      if (options.output) {
        fs.writeFileSync(options.output, output);
        if (!options.quiet) {
          console.log(`\nReport written to: ${options.output}`);
        }
      } else {
        console.log('\n' + output);
      }
      
      process.exit(getExitCode(result.score.grade));
    } catch (err) {
      progress.error((err as Error).message);
      console.error('\n' + formatError((err as Error).message, { noColor: options.noColor }));
      process.exit(2);
    }
  });

// Report command (alias for scan --verbose)
program
  .command('report <path>')
  .description('Generate detailed report (alias: scan --verbose)')
  .action(async (skillPath: string) => {
    const options = program.opts();
    options.verbose = true;
    
    const progress = new ProgressBar({ 
      noColor: options.noColor, 
      quiet: options.quiet 
    });
    
    progress.update(0, 100, 'Initializing...', 0);
    
    try {
      const result = await scanSkill(skillPath, {
        onProgress: (update) => {
          progress.update(update.current, update.total, update.message, update.findings);
        }
      });
      
      progress.done();
      
      let output: string;
      if (options.format === 'json') {
        output = formatJson(result);
      } else if (options.format === 'markdown') {
        output = formatMarkdown(result);
      } else {
        output = formatTerminal(result, { noColor: options.noColor, verbose: true });
      }
      
      if (options.output) {
        fs.writeFileSync(options.output, output);
        if (!options.quiet) {
          console.log(`\nReport written to: ${options.output}`);
        }
      } else {
        console.log('\n' + output);
      }
      
      process.exit(getExitCode(result.score.grade));
    } catch (err) {
      progress.error((err as Error).message);
      console.error('\n' + formatError((err as Error).message, { noColor: options.noColor }));
      process.exit(2);
    }
  });

// Scan-all command
program
  .command('scan-all <directory>')
  .description('Scan all skills in directory')
  .action(async (directory: string) => {
    const options = program.opts();
    
    const absoluteDir = path.resolve(directory);
    
    if (!fs.existsSync(absoluteDir)) {
      console.error(formatError(`Directory does not exist: ${directory}`, { noColor: options.noColor }));
      process.exit(2);
    }
    
    const stat = fs.statSync(absoluteDir);
    if (!stat.isDirectory()) {
      console.error(formatError(`Path is not a directory: ${directory}`, { noColor: options.noColor }));
      process.exit(2);
    }
    
    // Find all skill directories (directories containing SKILL.md)
    const entries = fs.readdirSync(absoluteDir, { withFileTypes: true });
    const skillDirs = entries
      .filter(e => e.isDirectory())
      .map(e => path.join(absoluteDir, e.name));
    
    if (skillDirs.length === 0) {
      console.error(formatError(`No skill directories found in: ${directory}`, { noColor: options.noColor }));
      process.exit(2);
    }
    
    const progress = new ProgressBar({ 
      noColor: options.noColor, 
      quiet: options.quiet 
    });
    
    const results: Array<{ name: string; grade: string; score: number }> = [];
    let anyUnsafe = false;
    
    for (let i = 0; i < skillDirs.length; i++) {
      const skillDir = skillDirs[i];
      const skillName = path.basename(skillDir);
      
      progress.update(i + 1, skillDirs.length, `Scanning: ${skillName}`, 0);
      
      try {
        const result = await scanSkill(skillDir);
        results.push({
          name: skillName,
          grade: result.score.grade,
          score: result.score.value,
        });
        
        if (result.score.grade === 'UNSAFE') {
          anyUnsafe = true;
        }
      } catch (err) {
        // Skip skills that fail to scan
        results.push({
          name: skillName,
          grade: 'ERROR',
          score: 0,
        });
      }
    }
    
    progress.done();
    
    // Output summary
    if (options.format === 'json') {
      console.log(JSON.stringify(results, null, 2));
    } else {
      console.log('\n' + '═'.repeat(60));
      console.log('SCAN RESULTS SUMMARY');
      console.log('═'.repeat(60) + '\n');
      
      for (const r of results) {
        const emoji = r.grade === 'SAFE' ? '✅' : r.grade === 'CAUTION' ? '⚠️' : r.grade === 'UNSAFE' ? '❌' : '❓';
        console.log(`${emoji} ${r.name.padEnd(30)} ${r.score}/100  [${r.grade}]`);
      }
      
      console.log('\n' + '═'.repeat(60));
      
      const safe = results.filter(r => r.grade === 'SAFE').length;
      const caution = results.filter(r => r.grade === 'CAUTION').length;
      const unsafe = results.filter(r => r.grade === 'UNSAFE').length;
      
      console.log(`Total: ${results.length} skills | ✅ SAFE: ${safe} | ⚠️ CAUTION: ${caution} | ❌ UNSAFE: ${unsafe}`);
    }
    
    process.exit(anyUnsafe ? 1 : 0);
  });

// Parse arguments
program.parse();
