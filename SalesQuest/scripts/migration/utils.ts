/**
 * Data Migration Utilities
 * CSV/Excel読み込み、データ変換ユーティリティ
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';

// Logger utility
export interface Logger {
  info: (message: string) => void;
  warn: (message: string) => void;
  error: (message: string) => void;
  success: (message: string) => void;
}

export function createLogger(prefix: string): Logger {
  const timestamp = () => new Date().toISOString();
  return {
    info: (message: string) => console.log(`[${timestamp()}] [INFO] [${prefix}] ${message}`),
    warn: (message: string) => console.warn(`[${timestamp()}] [WARN] [${prefix}] ${message}`),
    error: (message: string) => console.error(`[${timestamp()}] [ERROR] [${prefix}] ${message}`),
    success: (message: string) => console.log(`[${timestamp()}] [SUCCESS] [${prefix}] ${message}`),
  };
}

// CSV Parser
export interface CsvParseOptions {
  encoding?: BufferEncoding;
  delimiter?: string;
  skipHeader?: boolean;
}

export function parseCsv(filePath: string, options: CsvParseOptions = {}): Record<string, string>[] {
  const { encoding = 'utf-8', delimiter = ',', skipHeader = false } = options;

  let content = fs.readFileSync(filePath, encoding);

  // Remove BOM if present
  if (content.charCodeAt(0) === 0xFEFF) {
    content = content.slice(1);
  }

  const lines = content.split(/\r?\n/).filter(line => line.trim() !== '');

  if (lines.length === 0) {
    return [];
  }

  // Parse header
  const headers = parseCsvLine(lines[0], delimiter);

  // Parse data rows
  const startIndex = skipHeader ? 1 : 1; // Always skip first line as header
  const results: Record<string, string>[] = [];

  for (let i = startIndex; i < lines.length; i++) {
    const values = parseCsvLine(lines[i], delimiter);
    const row: Record<string, string> = {};

    for (let j = 0; j < headers.length; j++) {
      row[headers[j]] = values[j] ?? '';
    }

    results.push(row);
  }

  return results;
}

// Parse a single CSV line handling quoted fields with embedded delimiters and newlines
function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        // Escaped quote
        current += '"';
        i++;
      } else if (char === '"') {
        // End of quoted field
        inQuotes = false;
      } else {
        current += char;
      }
    } else {
      if (char === '"') {
        // Start of quoted field
        inQuotes = true;
      } else if (char === delimiter) {
        result.push(current.trim());
        current = '';
      } else {
        current += char;
      }
    }
  }

  result.push(current.trim());
  return result;
}

// Parse Japanese currency format (e.g., "\1,650,000" -> 1650000)
export function parseJapaneseCurrency(value: string | undefined | null): number | null {
  if (!value || value.trim() === '') {
    return null;
  }

  // Remove currency symbol, backslashes, commas, and whitespace
  const cleaned = value.replace(/[\\¥,\s]/g, '');

  // Handle negative values
  const isNegative = cleaned.startsWith('-');
  const numStr = cleaned.replace(/^-/, '');

  const num = parseInt(numStr, 10);

  if (isNaN(num)) {
    return null;
  }

  return isNegative ? -num : num;
}

// Parse percentage (e.g., "59%" -> 59, "0.59" -> 59)
export function parsePercentage(value: string | undefined | null): number | null {
  if (!value || value.trim() === '') {
    return null;
  }

  const cleaned = value.replace('%', '').trim();

  // Handle special values
  if (cleaned.toLowerCase() === 'infinity' || cleaned === 'Infinity') {
    return null;
  }

  const num = parseFloat(cleaned);

  if (isNaN(num) || !isFinite(num)) {
    return null;
  }

  // If value is less than 1, assume it's a decimal (0.59 -> 59%)
  if (num > 0 && num < 1) {
    return Math.round(num * 100);
  }

  return Math.round(num);
}

// Parse date in YYYY-MM format
export function parseYearMonth(value: string | undefined | null): string | null {
  if (!value || value.trim() === '') {
    return null;
  }

  const match = value.match(/^(\d{4})-(\d{2})$/);
  if (match) {
    return value;
  }

  return null;
}

// Parse boolean from checkbox-like values
export function parseBoolean(value: string | undefined | null): boolean {
  if (!value || value.trim() === '') {
    return false;
  }

  const lower = value.toLowerCase().trim();
  return lower === 'checked' || lower === 'true' || lower === '1' || lower === 'yes';
}

// Parse contract status
export function parseContractStatus(value: string | undefined | null): string | null {
  if (!value || value.trim() === '') {
    return null;
  }

  const normalized = value.trim();

  // Map Japanese statuses to standardized values
  const statusMap: Record<string, string> = {
    '締結済み': 'contracted',
    '未締結': 'not_contracted',
    '締結中': 'in_progress',
  };

  return statusMap[normalized] ?? normalized;
}

// Parse employment status
export function parseEmploymentStatus(value: string | undefined | null): string {
  if (!value || value.trim() === '') {
    return 'active';
  }

  const normalized = value.trim();

  const statusMap: Record<string, string> = {
    '在籍': 'active',
    '退職': 'resigned',
    '休職': 'on_leave',
  };

  return statusMap[normalized] ?? 'active';
}

// Generate unique ID for records
export function generateId(): string {
  return crypto.randomUUID();
}

// Generate account code from existing ID
export function normalizeAccountCode(value: string | undefined | null): string {
  if (!value || value.trim() === '') {
    throw new Error('Account code cannot be empty');
  }

  return value.trim();
}

// Generate project number
let projectCounter = 1;
export function generateProjectNo(accountName: string, projectName: string): string {
  const prefix = 'PJ';
  const num = String(projectCounter++).padStart(5, '0');
  return `${prefix}${num}`;
}

// Reset project counter (for testing)
export function resetProjectCounter(): void {
  projectCounter = 1;
}

// Generate opportunity number
let opportunityCounter = 1;
export function generateOpportunityNo(): string {
  const prefix = 'OP';
  const num = String(opportunityCounter++).padStart(5, '0');
  return `${prefix}${num}`;
}

// Reset opportunity counter (for testing)
export function resetOpportunityCounter(): void {
  opportunityCounter = 1;
}

// Map class code from Japanese abbreviation
export function mapClassCode(value: string | undefined | null): string | null {
  if (!value || value.trim() === '') {
    return null;
  }

  const classMap: Record<string, string> = {
    'P': 'P',      // Partner
    'SM': 'SM',    // Senior Manager
    'M': 'M',      // Manager
    'AM': 'AM',    // Assistant Manager
    'SC': 'SC',    // Senior Consultant
    'C': 'C',      // Consultant
    'A': 'A',      // Associate
  };

  return classMap[value.trim()] ?? value.trim();
}

// Map sector name to code
export function mapSectorCode(sectorName: string | undefined | null): string | null {
  if (!sectorName || sectorName.trim() === '') {
    return null;
  }

  const sectorMap: Record<string, string> = {
    'Finance&Human Resource Stragegy(FHRS)': 'FHRS',
    'Strategy Edge': 'SE',
    'Tech Ignition': 'TI',
    'IT Strategy&Delivery Excellence(ISDX)': 'ISDX',
    'Customer Engagement&Experience Designs': 'CEED',
  };

  return sectorMap[sectorName.trim()] ?? sectorName.trim();
}

// Dry run mode flag
export interface MigrationOptions {
  dryRun: boolean;
  verbose: boolean;
  sourcePath?: string;
}

export function parseArgs(): MigrationOptions {
  const args = process.argv.slice(2);
  let sourcePath: string | undefined;

  // Parse --source-path argument
  const sourcePathIndex = args.findIndex(arg => arg.startsWith('--source-path='));
  if (sourcePathIndex !== -1) {
    sourcePath = args[sourcePathIndex].split('=')[1];
  } else {
    const sourceIndex = args.indexOf('--source-path');
    if (sourceIndex !== -1 && args[sourceIndex + 1]) {
      sourcePath = args[sourceIndex + 1];
    }
  }

  return {
    dryRun: args.includes('--dry-run'),
    verbose: args.includes('--verbose') || args.includes('-v'),
    sourcePath,
  };
}

// Get source data directory path
export function getSourceDataPath(): string {
  // Check environment variable first
  if (process.env.MIGRATION_SOURCE_PATH) {
    return process.env.MIGRATION_SOURCE_PATH;
  }

  // Default path (adjust as needed for your environment)
  return path.resolve(__dirname, '../../../プロジェクト/phase0-初期インプット/参考ドキュメント/移行元データ');
}

// Migration result tracking
export interface MigrationResult {
  success: number;
  failed: number;
  skipped: number;
  errors: Array<{ row: number; field?: string; message: string }>;
}

export function createMigrationResult(): MigrationResult {
  return {
    success: 0,
    failed: 0,
    skipped: 0,
    errors: [],
  };
}

export function printMigrationSummary(result: MigrationResult, entityName: string, logger: Logger): void {
  logger.info('='.repeat(50));
  logger.info(`Migration Summary for ${entityName}`);
  logger.info(`  Success: ${result.success}`);
  logger.info(`  Failed: ${result.failed}`);
  logger.info(`  Skipped: ${result.skipped}`);

  if (result.errors.length > 0) {
    logger.info(`  Errors:`);
    result.errors.slice(0, 10).forEach(err => {
      logger.error(`    Row ${err.row}${err.field ? ` (${err.field})` : ''}: ${err.message}`);
    });
    if (result.errors.length > 10) {
      logger.warn(`    ... and ${result.errors.length - 10} more errors`);
    }
  }
  logger.info('='.repeat(50));
}

// Validation helpers
export function validateRequired(value: unknown, fieldName: string): void {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) {
    throw new Error(`${fieldName} is required`);
  }
}

export function validateMaxLength(value: string | undefined | null, maxLength: number, fieldName: string): void {
  if (value && value.length > maxLength) {
    throw new Error(`${fieldName} exceeds maximum length of ${maxLength}`);
  }
}

// Deduplicate records by key
export function deduplicateByKey<T>(records: T[], keyFn: (record: T) => string): T[] {
  const seen = new Set<string>();
  return records.filter(record => {
    const key = keyFn(record);
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}
