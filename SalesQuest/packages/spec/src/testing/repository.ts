/**
 * Repository標準テストヘルパー
 *
 * Repository パターンの共通テストケースを提供
 */

import { describe, it, expect, vi } from 'vitest';

export interface RepositoryTestConfig<T, TCreate> {
  name: string;
  repository: {
    findById: (id: string) => Promise<T | null>;
    findAll?: () => Promise<T[]>;
    create?: (data: TCreate) => Promise<T>;
    update?: (id: string, data: Partial<TCreate>) => Promise<T>;
    delete?: (id: string) => Promise<void>;
  };
  validData: TCreate;
  invalidId?: string;
}

/**
 * Repository findById の 404 テスト
 */
export function testRepositoryNotFound<T>(
  findById: (id: string) => Promise<T | null>,
  invalidId: string = 'non-existent-id'
): () => Promise<void> {
  return async () => {
    const result = await findById(invalidId);
    expect(result).toBeNull();
  };
}

/**
 * Repository 標準テストスイートを生成
 *
 * @example
 * repositoryTestSuite({
 *   name: 'UserRepository',
 *   repository: mockUserRepository,
 *   validData: { email: 'test@example.com', name: 'Test' },
 * });
 */
export function repositoryTestSuite<T, TCreate>(
  config: RepositoryTestConfig<T, TCreate>
): void {
  const { name, repository, invalidId = 'non-existent-id' } = config;

  describe(`${name} standard tests`, () => {
    describe('findById', () => {
      it('returns null for non-existent id', async () => {
        const result = await repository.findById(invalidId);
        expect(result).toBeNull();
      });
    });

    if (repository.findAll) {
      describe('findAll', () => {
        it('returns array', async () => {
          const result = await repository.findAll!();
          expect(Array.isArray(result)).toBe(true);
        });
      });
    }
  });
}

/**
 * Mock Repository を生成するヘルパー
 *
 * @example
 * const mockRepo = createMockRepository<User, CreateUserInput>({
 *   findById: vi.fn().mockResolvedValue(null),
 *   create: vi.fn().mockResolvedValue({ id: '1', ...input }),
 * });
 */
export function createMockRepository<T, TCreate>(
  overrides: Partial<{
    findById: ReturnType<typeof vi.fn>;
    findByEmail?: ReturnType<typeof vi.fn>;
    findAll: ReturnType<typeof vi.fn>;
    create: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
    delete: ReturnType<typeof vi.fn>;
  }> = {}
): {
  findById: ReturnType<typeof vi.fn>;
  findByEmail?: ReturnType<typeof vi.fn>;
  findAll: ReturnType<typeof vi.fn>;
  create: ReturnType<typeof vi.fn>;
  update: ReturnType<typeof vi.fn>;
  delete: ReturnType<typeof vi.fn>;
} {
  return {
    findById: vi.fn().mockResolvedValue(null),
    findAll: vi.fn().mockResolvedValue([]),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}
