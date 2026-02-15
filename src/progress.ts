// Progress bar component
import pc from 'picocolors';

export interface ProgressBarOptions {
  width?: number;
  noColor?: boolean;
  quiet?: boolean;
}

export class ProgressBar {
  private width: number;
  private noColor: boolean;
  private quiet: boolean;
  private lastUpdate: number = 0;
  private updateInterval: number = 200; // 200ms minimum between updates
  
  constructor(options: ProgressBarOptions = {}) {
    this.width = options.width ?? 30;
    this.noColor = options.noColor ?? false;
    this.quiet = options.quiet ?? false;
  }
  
  update(current: number, total: number, message: string, findings: number = 0): void {
    if (this.quiet) return;
    
    const now = Date.now();
    if (now - this.lastUpdate < this.updateInterval && current < total) {
      return; // Rate limit updates
    }
    this.lastUpdate = now;
    
    const percent = Math.min(100, Math.round((current / total) * 100));
    const filled = Math.round((this.width * percent) / 100);
    const empty = this.width - filled;
    
    const bar = '█'.repeat(filled) + '░'.repeat(empty);
    const percentStr = `${percent}%`.padStart(4);
    
    let output = `[${bar}] ${percentStr} | ${message}`;
    if (findings > 0) {
      output += ` | Found: ${findings}`;
    }
    
    // Clear line and write
    process.stdout.write(`\r${output}`);
    
    if (current >= total) {
      process.stdout.write('\n');
    }
  }
  
  done(message: string = 'Done'): void {
    if (this.quiet) return;
    this.update(1, 1, message);
  }
  
  error(message: string): void {
    if (this.quiet) return;
    const bar = '❌'.repeat(this.width / 2);
    process.stdout.write(`\r[${bar}] Error: ${message}\n`);
  }
}
