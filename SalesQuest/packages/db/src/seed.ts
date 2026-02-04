/**
 * SalesQuest Database Seed
 *
 * Creates initial data required for system operation:
 * - Roles (Admin, Manager, User, Viewer)
 * - Permissions (all API permissions)
 * - Role-Permission mappings
 * - Opportunity phases (8-phase pipeline)
 * - Admin user (loginId: admin)
 * - Demo sectors and classes
 * - Demo member linked to admin
 */

import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const SALT_ROUNDS = 12;

// ============================================
// Permission definitions
// ============================================
const PERMISSION_DEFS: { code: string; name: string; screenId: string; action: string }[] = [
  // Account
  { code: 'account:read', name: '取引先参照', screenId: 'account', action: 'read' },
  { code: 'account:create', name: '取引先作成', screenId: 'account', action: 'create' },
  { code: 'account:update', name: '取引先更新', screenId: 'account', action: 'update' },
  { code: 'account:delete', name: '取引先削除', screenId: 'account', action: 'delete' },
  // Lead
  { code: 'lead:read', name: 'リード参照', screenId: 'lead', action: 'read' },
  { code: 'lead:create', name: 'リード作成', screenId: 'lead', action: 'create' },
  { code: 'lead:update', name: 'リード更新', screenId: 'lead', action: 'update' },
  { code: 'lead:delete', name: 'リード削除', screenId: 'lead', action: 'delete' },
  // Opportunity
  { code: 'opportunity:read', name: '商談参照', screenId: 'opportunity', action: 'read' },
  { code: 'opportunity:create', name: '商談作成', screenId: 'opportunity', action: 'create' },
  { code: 'opportunity:update', name: '商談更新', screenId: 'opportunity', action: 'update' },
  { code: 'opportunity:delete', name: '商談削除', screenId: 'opportunity', action: 'delete' },
  // Project
  { code: 'project:read', name: '案件参照', screenId: 'project', action: 'read' },
  { code: 'project:create', name: '案件作成', screenId: 'project', action: 'create' },
  { code: 'project:update', name: '案件更新', screenId: 'project', action: 'update' },
  { code: 'project:delete', name: '案件削除', screenId: 'project', action: 'delete' },
  // Member
  { code: 'member:read', name: 'メンバー参照', screenId: 'member', action: 'read' },
  { code: 'member:create', name: 'メンバー作成', screenId: 'member', action: 'create' },
  { code: 'member:update', name: 'メンバー更新', screenId: 'member', action: 'update' },
  { code: 'member:delete', name: 'メンバー削除', screenId: 'member', action: 'delete' },
  // Dashboard
  { code: 'dashboard:read', name: 'ダッシュボード参照', screenId: 'dashboard', action: 'read' },
  // Sales Target
  { code: 'sales-target:read', name: '売上目標参照', screenId: 'sales-target', action: 'read' },
  { code: 'sales-target:create', name: '売上目標作成', screenId: 'sales-target', action: 'create' },
  { code: 'sales-target:update', name: '売上目標更新', screenId: 'sales-target', action: 'update' },
  { code: 'sales-target:delete', name: '売上目標削除', screenId: 'sales-target', action: 'delete' },
  // Action Log
  { code: 'action-log:read', name: 'アクションログ参照', screenId: 'action-log', action: 'read' },
  { code: 'action-log:create', name: 'アクションログ作成', screenId: 'action-log', action: 'create' },
  // Master
  { code: 'master:read', name: 'マスタ参照', screenId: 'master', action: 'read' },
  { code: 'master:create', name: 'マスタ作成', screenId: 'master', action: 'create' },
  { code: 'master:update', name: 'マスタ更新', screenId: 'master', action: 'update' },
  { code: 'master:delete', name: 'マスタ削除', screenId: 'master', action: 'delete' },
  // Role
  { code: 'role:read', name: 'ロール参照', screenId: 'role', action: 'read' },
  { code: 'role:create', name: 'ロール作成', screenId: 'role', action: 'create' },
  { code: 'role:update', name: 'ロール更新', screenId: 'role', action: 'update' },
  { code: 'role:delete', name: 'ロール削除', screenId: 'role', action: 'delete' },
  // User
  { code: 'user:read', name: 'ユーザー参照', screenId: 'user', action: 'read' },
  { code: 'user:create', name: 'ユーザー作成', screenId: 'user', action: 'create' },
  { code: 'user:update', name: 'ユーザー更新', screenId: 'user', action: 'update' },
  { code: 'user:delete', name: 'ユーザー削除', screenId: 'user', action: 'delete' },
];

// All permission codes
const ALL_PERMISSIONS = PERMISSION_DEFS.map((p) => p.code);

// Role -> permission mappings
const ROLE_PERMISSIONS: Record<string, string[]> = {
  admin: ALL_PERMISSIONS,
  manager: ALL_PERMISSIONS.filter(
    (p) => !['role:create', 'role:delete', 'user:create', 'user:delete'].includes(p)
  ),
  user: ALL_PERMISSIONS.filter(
    (p) =>
      p.endsWith(':read') ||
      p.endsWith(':create') ||
      p.endsWith(':update') ||
      p === 'action-log:create'
  ).filter((p) => !p.startsWith('role:') && !p.startsWith('user:') && !p.startsWith('master:')).concat(['master:read']),
  viewer: ALL_PERMISSIONS.filter((p) => p.endsWith(':read')),
};

// ============================================
// Opportunity Phase definitions
// ============================================
const PHASES = [
  { code: 1, name: 'リード創出', probability: 10, displayOrder: 1, isClosed: false, isWon: null, isLost: false },
  { code: 2, name: 'サービス・会社紹介', probability: 20, displayOrder: 2, isClosed: false, isWon: null, isLost: false },
  { code: 3, name: 'ニーズ特定', probability: 30, displayOrder: 3, isClosed: false, isWon: null, isLost: false },
  { code: 4, name: '提案①', probability: 40, displayOrder: 4, isClosed: false, isWon: null, isLost: false },
  { code: 5, name: '提案②', probability: 50, displayOrder: 5, isClosed: false, isWon: null, isLost: false },
  { code: 6, name: '提案③', probability: 60, displayOrder: 6, isClosed: false, isWon: null, isLost: false },
  { code: 7, name: '口頭内示', probability: 80, displayOrder: 7, isClosed: false, isWon: null, isLost: false },
  { code: 8, name: '受注', probability: 100, displayOrder: 8, isClosed: true, isWon: true, isLost: false },
  { code: 98, name: '失注理由の記述', probability: 0, displayOrder: 9, isClosed: true, isWon: false, isLost: true },
  { code: 99, name: '失注のクロージング', probability: 0, displayOrder: 10, isClosed: true, isWon: false, isLost: true },
];

// ============================================
// Master data
// ============================================
const SECTORS = [
  { code: 'SE', name: 'SE', shortName: 'SE', displayOrder: 1 },
  { code: 'TI', name: 'TI', shortName: 'TI', displayOrder: 2 },
  { code: 'PSX', name: 'PSX', shortName: 'PSX', displayOrder: 3 },
  { code: 'FHRS', name: 'FHRS', shortName: 'FHRS', displayOrder: 4 },
  { code: 'CEEDs', name: 'CEEDs', shortName: 'CEEDs', displayOrder: 5 },
  { code: 'ISDX', name: 'ISDX', shortName: 'ISDX', displayOrder: 6 },
];

const CLASSES = [
  { code: 'SM', name: 'SM', level: 1, standardRate: 4000000 },
  { code: 'ASM', name: 'ASM', level: 2, standardRate: 4000000 },
  { code: 'M', name: 'M', level: 3, standardRate: 3000000 },
  { code: 'AM', name: 'AM', level: 4, standardRate: 3000000 },
  { code: 'SC', name: 'SC', level: 5, standardRate: 2200000 },
  { code: 'C', name: 'C', level: 6, standardRate: 1650000 },
  { code: 'A', name: 'A', level: 7, standardRate: 1650000 },
];

const TIERS = [
  { name: 'Tier 1', sortOrder: 1 },
  { name: 'Tier 2', sortOrder: 2 },
  { name: 'Tier 3', sortOrder: 3 },
];

const DEAL_TYPES = [
  { code: 'DT-NEW', name: '完全新規', sortOrder: 1 },
  { code: 'DT-EXNEW', name: '既存新規', sortOrder: 2 },
  { code: 'DT-EXIST', name: '既存案件', sortOrder: 3 },
];

const CONTRACT_TYPES = [
  { code: 'CT-TM', name: '準委任（T&M）', sortOrder: 1 },
  { code: 'CT-FP', name: '請負（固定価格）', sortOrder: 2 },
  { code: 'CT-AD', name: 'アドバイザリー', sortOrder: 3 },
];

const LOST_REASONS = [
  { name: '価格', sortOrder: 1 },
  { name: '競合負け', sortOrder: 2 },
  { name: '案件延期・中止', sortOrder: 3 },
  { name: 'リソース不足', sortOrder: 4 },
  { name: 'その他', sortOrder: 5 },
];

// ============================================
// Main seed function
// ============================================
async function main() {
  console.log('=== SalesQuest Database Seed ===');

  // Check if already seeded
  const existingRoles = await prisma.role.count();
  if (existingRoles > 0) {
    console.log('Database already seeded. Skipping.');
    return;
  }

  // 1. Create Roles
  console.log('[1/9] Creating roles...');
  const roles = await Promise.all([
    prisma.role.create({ data: { code: 'admin', name: '管理者', description: 'システム管理者。全権限を持つ' } }),
    prisma.role.create({ data: { code: 'manager', name: 'マネージャー', description: 'チームマネージャー。ほぼ全権限を持つ' } }),
    prisma.role.create({ data: { code: 'user', name: '一般ユーザー', description: '営業担当者。基本的な操作権限' } }),
    prisma.role.create({ data: { code: 'viewer', name: '閲覧者', description: '参照のみ。データの変更不可' } }),
  ]);
  const roleMap = Object.fromEntries(roles.map((r) => [r.code, r]));

  // 2. Create Permissions
  console.log('[2/9] Creating permissions...');
  const permissions = await Promise.all(
    PERMISSION_DEFS.map((p) =>
      prisma.permission.create({
        data: {
          code: p.code,
          name: p.name,
          screenId: p.screenId,
          action: p.action,
        },
      })
    )
  );
  const permMap = Object.fromEntries(permissions.map((p) => [p.code, p]));

  // 3. Create Role-Permission mappings
  console.log('[3/9] Creating role-permission mappings...');
  for (const [roleCode, permCodes] of Object.entries(ROLE_PERMISSIONS)) {
    const role = roleMap[roleCode];
    await Promise.all(
      permCodes.map((code) =>
        prisma.rolePermission.create({
          data: {
            roleId: role.id,
            permissionId: permMap[code].id,
          },
        })
      )
    );
  }

  // 4. Create Opportunity Phases
  console.log('[4/9] Creating opportunity phases...');
  await Promise.all(
    PHASES.map((phase) =>
      prisma.opportunityPhase.create({
        data: phase,
      })
    )
  );

  // 5. Create Admin User
  console.log('[5/9] Creating admin user...');
  const adminPassword = await bcrypt.hash('Admin123!', SALT_ROUNDS);
  const adminUser = await prisma.user.create({
    data: {
      loginId: 'admin',
      passwordHash: adminPassword,
      displayName: 'システム管理者',
      email: 'admin@example.com',
      roleId: roleMap['admin'].id,
      status: 'active',
    },
  });

  // Create demo users
  console.log('[5/9] Creating demo users...');
  const userPassword = await bcrypt.hash('User123!', SALT_ROUNDS);
  const demoManager = await prisma.user.create({
    data: {
      loginId: 'manager01',
      passwordHash: userPassword,
      displayName: '山田太郎',
      email: 'yamada@example.com',
      roleId: roleMap['manager'].id,
      status: 'active',
    },
  });
  const demoUser = await prisma.user.create({
    data: {
      loginId: 'user01',
      passwordHash: userPassword,
      displayName: '鈴木花子',
      email: 'suzuki@example.com',
      roleId: roleMap['user'].id,
      status: 'active',
    },
  });

  // 6. Create Sectors
  console.log('[6/9] Creating sectors...');
  const sectors = await Promise.all(
    SECTORS.map((s) =>
      prisma.sector.create({ data: s })
    )
  );

  // 7. Create Classes
  console.log('[7/9] Creating classes...');
  const classes = await Promise.all(
    CLASSES.map((c) =>
      prisma.class.create({ data: c })
    )
  );

  // 8. Create other masters
  console.log('[8/9] Creating master data (tiers, deal types, contract types, lost reasons)...');
  await Promise.all(TIERS.map((t) => prisma.tier.create({ data: t })));
  await Promise.all(DEAL_TYPES.map((d) => prisma.dealType.create({ data: d })));
  await Promise.all(CONTRACT_TYPES.map((c) => prisma.contractType.create({ data: c })));
  await Promise.all(LOST_REASONS.map((l) => prisma.lostReason.create({ data: l })));

  // 9. Create Members linked to users
  console.log('[9/9] Creating members...');
  await prisma.member.create({
    data: {
      memberCode: 'MBR-001',
      name: 'システム管理者',
      email: 'admin@example.com',
      sectorId: sectors[0].id,
      classId: classes[0].id,
      employmentType: 'regular',
      employmentStatus: 'active',
      standardRate: 4000000,
      userId: adminUser.id,
    },
  });
  await prisma.member.create({
    data: {
      memberCode: 'MBR-002',
      name: '山田太郎',
      email: 'yamada@example.com',
      sectorId: sectors[0].id,
      classId: classes[1].id,
      employmentType: 'regular',
      employmentStatus: 'active',
      standardRate: 4000000,
      userId: demoManager.id,
    },
  });
  await prisma.member.create({
    data: {
      memberCode: 'MBR-003',
      name: '鈴木花子',
      email: 'suzuki@example.com',
      sectorId: sectors[1].id,
      classId: classes[2].id,
      employmentType: 'regular',
      employmentStatus: 'active',
      standardRate: 3000000,
      userId: demoUser.id,
    },
  });

  // Create a demo account for testing
  await prisma.account.create({
    data: {
      accountCode: 'ACC-0001',
      name: 'テスト株式会社',
      isActive: true,
      createdBy: adminUser.id,
      updatedBy: adminUser.id,
    },
  });
  await prisma.account.create({
    data: {
      accountCode: 'ACC-0002',
      name: 'サンプル商事株式会社',
      isActive: true,
      createdBy: adminUser.id,
      updatedBy: adminUser.id,
    },
  });

  // 10. Create Sector Prices (sector x class price matrix)
  console.log('[10/10] Creating sector prices...');
  const sectorPriceData: { sectorId: string; classId: string; targetPrice: number; rr: number }[] = [];
  for (const sector of sectors) {
    for (const cls of classes) {
      sectorPriceData.push({
        sectorId: sector.id,
        classId: cls.id,
        targetPrice: cls.standardRate ? Number(cls.standardRate) : 0,
        rr: 1.00,
      });
    }
  }
  await Promise.all(
    sectorPriceData.map((sp) =>
      prisma.sectorPrice.create({ data: sp })
    )
  );

  console.log('');
  console.log('=== Seed completed successfully ===');
  console.log('');
  console.log('Login accounts:');
  console.log('  Admin:   loginId=admin      password=Admin123!');
  console.log('  Manager: loginId=manager01  password=User123!');
  console.log('  User:    loginId=user01     password=User123!');
  console.log('');
}

// ============================================
// Ensure SectorPrice data exists (idempotent)
// ============================================
async function ensureSectorPrices() {
  const count = await prisma.sectorPrice.count();
  if (count > 0) return;

  console.log('Adding missing SectorPrice data...');
  const sectors = await prisma.sector.findMany();
  const classes = await prisma.class.findMany();
  if (sectors.length === 0 || classes.length === 0) return;

  for (const sector of sectors) {
    for (const cls of classes) {
      await prisma.sectorPrice.create({
        data: {
          sectorId: sector.id,
          classId: cls.id,
          targetPrice: cls.standardRate ? Number(cls.standardRate) : 0,
          rr: 1.00,
        },
      });
    }
  }
  console.log(`Created ${sectors.length * classes.length} SectorPrice records.`);
}

main()
  .then(() => ensureSectorPrices())
  .catch((e) => {
    console.error('Seed failed:', e);
    process.exit(1);
  })
  .finally(() => {
    prisma.$disconnect();
  });
