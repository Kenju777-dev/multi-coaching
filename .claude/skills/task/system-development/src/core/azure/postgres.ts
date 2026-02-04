/**
 * PostgreSQL ユーチE��リチE��
 *
 * Azure PostgreSQL Flexible Server との連携
 * pg モジュールを使用�E�Esql 不要E��E
 */

import { spawnSync } from 'node:child_process';
import pg from 'pg';
import type { MeshConfig } from '../../types/config.js';

const { Client } = pg;

// ============================================================
// Types
// ============================================================

export interface ConnectionTestResult {
  success: boolean;
  message: string;
}

export interface SchemaInfo {
  exists: boolean;
  tables: string[];
}

export interface SchemaCreateResult {
  success: boolean;
  created: boolean;
  error?: string;
}

// ============================================================
// Connection Testing
// ============================================================

/**
 * チE�Eタベ�Eス接続をチE��ト！Eg モジュール使用�E�E
 */
export async function testConnection(databaseUrl: string): Promise<ConnectionTestResult> {
  const client = new Client({ connectionString: databaseUrl });

  try {
    await client.connect();
    await client.query('SELECT 1');
    return {
      success: true,
      message: 'Connection successful',
    };
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);

    if (error.includes('authentication failed') || error.includes('password authentication')) {
      return {
        success: false,
        message: 'Authentication failed. Check username/password.',
      };
    }

    if (error.includes('ECONNREFUSED') || error.includes('connect ETIMEDOUT')) {
      return {
        success: false,
        message: 'Could not connect to server. Check host/port.',
      };
    }

    if (error.includes('does not exist')) {
      return {
        success: false,
        message: 'Database does not exist.',
      };
    }

    return {
      success: false,
      message: error,
    };
  } finally {
    await client.end().catch(() => {});
  }
}

/**
 * PostgreSQL スキーマが存在するか確誁E
 */
export async function checkSchema(
  databaseUrl: string,
  schemaName: string,
): Promise<SchemaInfo> {
  const client = new Client({ connectionString: databaseUrl });

  try {
    await client.connect();
    const result = await client.query(
      'SELECT table_name FROM information_schema.tables WHERE table_schema = $1',
      [schemaName],
    );

    const tables = result.rows.map((row) => row.table_name as string);
    return {
      exists: tables.length > 0,
      tables,
    };
  } catch {
    return { exists: false, tables: [] };
  } finally {
    await client.end().catch(() => {});
  }
}

/**
 * PostgreSQL スキーマが存在するか確認（テーブル有無関係なく！E
 */
export async function schemaExists(
  databaseUrl: string,
  schemaName: string,
): Promise<boolean> {
  const client = new Client({ connectionString: databaseUrl });

  try {
    await client.connect();
    const result = await client.query(
      'SELECT schema_name FROM information_schema.schemata WHERE schema_name = $1',
      [schemaName],
    );
    return result.rows.length > 0;
  } catch {
    return false;
  } finally {
    await client.end().catch(() => {});
  }
}

/**
 * PostgreSQL スキーマを作�E
 */
export async function createSchema(
  databaseUrl: string,
  schemaName: string,
): Promise<SchemaCreateResult> {
  // 既に存在するかチェチE��
  if (await schemaExists(databaseUrl, schemaName)) {
    return { success: true, created: false };
  }

  const client = new Client({ connectionString: databaseUrl });

  try {
    await client.connect();
    // schemaName はパラメータ化できなぁE�Eで、バリチE�Eションして直接埋め込む
    if (!/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(schemaName)) {
      return {
        success: false,
        created: false,
        error: 'Invalid schema name',
      };
    }
    await client.query(`CREATE SCHEMA IF NOT EXISTS "${schemaName}"`);
    return { success: true, created: true };
  } catch (err) {
    return {
      success: false,
      created: false,
      error: err instanceof Error ? err.message : String(err),
    };
  } finally {
    await client.end().catch(() => {});
  }
}

/**
 * Demo 環墁E��: スキーマを確認�E作�E
 */
export async function ensureDemoSchema(
  databaseUrl: string,
  schemaName: string,
): Promise<SchemaCreateResult> {
  console.log(`  Checking schema: ${schemaName}...`);

  const result = await createSchema(databaseUrl, schemaName);

  if (result.success) {
    if (result.created) {
      console.log(`  ✁ESchema created: ${schemaName}`);
    } else {
      console.log(`  ✁ESchema exists: ${schemaName}`);
    }
  } else {
    console.log(`  ❁EFailed to create schema: ${result.error}`);
  }

  return result;
}

// ============================================================
// URL Building
// ============================================================

/**
 * DATABASE_URL を構篁E
 */
export function buildDatabaseUrl(
  host: string,
  database: string,
  user: string,
  password: string,
  schema: string,
  sslmode: 'require' | 'disable' = 'require',
): string {
  const encodedPassword = encodeURIComponent(password);
  return `postgresql://${user}:${encodedPassword}@${host}:5432/${database}?schema=${schema}&sslmode=${sslmode}`;
}

/**
 * MeshConfig から DATABASE_URL を構篁E
 */
export function buildDatabaseUrlFromConfig(
  config: MeshConfig,
  password: string,
): string {
  if (!config.azure) {
    throw new Error('Azure configuration is required');
  }

  const { postgres } = config.azure;
  const { schema } = config.project;

  return buildDatabaseUrl(
    postgres.host,
    postgres.database,
    postgres.user,
    password,
    schema,
  );
}

// ============================================================
// Drizzle Commands
// ============================================================

export interface DrizzleResult {
  success: boolean;
  output: string;
  error: string;
}

/**
 * Drizzle generate を実行（�EイグレーションSQL生�E�E�E
 */
export function runDrizzleGenerate(cwd: string): DrizzleResult {
  const result = spawnSync('npx', ['drizzle-kit', 'generate'], {
    cwd,
    encoding: 'utf-8',
    shell: true,
  });

  return {
    success: result.status === 0,
    output: result.stdout ?? '',
    error: result.stderr ?? '',
  };
}

/**
 * Drizzle migrate を実行（本番用�E�E
 */
export function runDrizzleMigrate(cwd: string): DrizzleResult {
  const result = spawnSync('npx', ['drizzle-kit', 'migrate'], {
    cwd,
    encoding: 'utf-8',
    shell: true,
  });

  return {
    success: result.status === 0,
    output: result.stdout ?? '',
    error: result.stderr ?? '',
  };
}

/**
 * Drizzle push を実行（開発用、スキーマ同期！E
 */
export function runDrizzlePush(cwd: string): DrizzleResult {
  const result = spawnSync('npx', ['drizzle-kit', 'push'], {
    cwd,
    encoding: 'utf-8',
    shell: true,
  });

  return {
    success: result.status === 0,
    output: result.stdout ?? '',
    error: result.stderr ?? '',
  };
}

/**
 * Drizzle Studio を起動！EB GUI�E�E
 */
export function runDrizzleStudio(cwd: string): void {
  // 非同期で起動（ブロチE��しなぁE��E
  spawnSync('npx', ['drizzle-kit', 'studio'], {
    cwd,
    encoding: 'utf-8',
    shell: true,
    stdio: 'inherit',
  });
}

// ============================================================
// SQL File Execution
// ============================================================

export interface SqlExecResult {
  success: boolean;
  rowCount: number;
  message: string;
  error?: string;
}

/**
 * SQLファイルを実衁E
 */
export async function executeSqlFile(
  databaseUrl: string,
  filePath: string,
): Promise<SqlExecResult> {
  const fs = await import('node:fs');
  
  // ファイル存在確誁E
  if (!fs.existsSync(filePath)) {
    return {
      success: false,
      rowCount: 0,
      message: 'File not found',
      error: `SQL file not found: ${filePath}`,
    };
  }

  // SQLファイル読み込み
  const sql = fs.readFileSync(filePath, 'utf-8');

  if (!sql.trim()) {
    return {
      success: false,
      rowCount: 0,
      message: 'Empty file',
      error: 'SQL file is empty',
    };
  }

  const client = new Client({ connectionString: databaseUrl });

  try {
    await client.connect();

    // トランザクションで実衁E
    await client.query('BEGIN');

    try {
      const result = await client.query(sql);
      await client.query('COMMIT');

      const rowCount = Array.isArray(result)
        ? result.reduce((sum, r) => sum + (r.rowCount ?? 0), 0)
        : result.rowCount ?? 0;

      return {
        success: true,
        rowCount,
        message: `Executed successfully. Rows affected: ${rowCount}`,
      };
    } catch (queryErr) {
      await client.query('ROLLBACK');
      throw queryErr;
    }
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      rowCount: 0,
      message: 'Execution failed',
      error,
    };
  } finally {
    await client.end().catch(() => {});
  }
}

/**
 * SQL斁E���Eを直接実衁E
 */
export async function executeSql(
  databaseUrl: string,
  sql: string,
): Promise<SqlExecResult> {
  if (!sql.trim()) {
    return {
      success: false,
      rowCount: 0,
      message: 'Empty SQL',
      error: 'SQL string is empty',
    };
  }

  const client = new Client({ connectionString: databaseUrl });

  try {
    await client.connect();
    await client.query('BEGIN');

    try {
      const result = await client.query(sql);
      await client.query('COMMIT');

      const rowCount = Array.isArray(result)
        ? result.reduce((sum, r) => sum + (r.rowCount ?? 0), 0)
        : result.rowCount ?? 0;

      return {
        success: true,
        rowCount,
        message: `Executed successfully. Rows affected: ${rowCount}`,
      };
    } catch (queryErr) {
      await client.query('ROLLBACK');
      throw queryErr;
    }
  } catch (err) {
    const error = err instanceof Error ? err.message : String(err);
    return {
      success: false,
      rowCount: 0,
      message: 'Execution failed',
      error,
    };
  } finally {
    await client.end().catch(() => {});
  }
}

/**
 * チE��レクトリ冁E�ESQLファイルを頁E��実衁E
 */
export async function executeSqlDirectory(
  databaseUrl: string,
  dirPath: string,
): Promise<{ total: number; success: number; failed: string[] }> {
  const fs = await import('node:fs');
  
  if (!fs.existsSync(dirPath)) {
    return { total: 0, success: 0, failed: [`Directory not found: ${dirPath}`] };
  }

  const files = fs.readdirSync(dirPath)
    .filter((f: string) => f.endsWith('.sql'))
    .sort(); // ファイル名頁E��実衁E

  const failed: string[] = [];
  let successCount = 0;

  for (const file of files) {
    const filePath = path.join(dirPath, file);
    console.log(`  Executing: ${file}...`);

    const result = await executeSqlFile(databaseUrl, filePath);

    if (result.success) {
      console.log(`    ✁E${result.message}`);
      successCount++;
    } else {
      console.log(`    ❁E${result.error}`);
      failed.push(`${file}: ${result.error}`);
    }
  }

  return {
    total: files.length,
    success: successCount,
    failed,
  };
}
