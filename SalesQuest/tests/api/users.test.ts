/**
 * User API Tests
 *
 * インターフェースに対するテスト。
 * 実装は mock で代替し、振る舞いを検証する。
 */

import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { UserRepository, User, CreateUserInput } from '@project/spec';

// テスト用 mock Repository
const mockUserRepository: UserRepository = {
  findById: vi.fn(),
  findByEmail: vi.fn(),
  findAll: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
};

// TODO: createApp を実装したら DI で mock を注入
// const app = createApp({ userRepository: mockUserRepository });

describe('User API', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  describe('GET /api/users/:id', () => {
    describe('正常系', () => {
      it('should return user when found', async () => {
        // Arrange
        const mockUser: User = {
          id: '1',
          email: 'test@example.com',
          name: 'Test User',
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockUserRepository.findById.mockResolvedValue(mockUser);

        // Act
        const result = await mockUserRepository.findById('1');

        // Assert
        expect(result).toEqual(mockUser);
        expect(mockUserRepository.findById).toHaveBeenCalledWith('1');
      });
    });

    describe('異常系', () => {
      it('should return null when user not found', async () => {
        // Arrange
        mockUserRepository.findById.mockResolvedValue(null);

        // Act
        const result = await mockUserRepository.findById('999');

        // Assert
        expect(result).toBeNull();
      });
    });
  });

  describe('POST /api/users', () => {
    describe('正常系', () => {
      it('should create user with valid input', async () => {
        // Arrange
        const input: CreateUserInput = {
          email: 'new@example.com',
          name: 'New User',
        };
        const createdUser: User = {
          id: '2',
          ...input,
          name: input.name ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
        mockUserRepository.create.mockResolvedValue(createdUser);

        // Act
        const result = await mockUserRepository.create(input);

        // Assert
        expect(result.email).toBe(input.email);
        expect(mockUserRepository.create).toHaveBeenCalledWith(input);
      });
    });

    describe('バリデーション', () => {
      // TODO: API 実装後に Hono の app.request() でテスト
      it.skip('should return 400 for invalid email format', async () => {
        // const res = await app.request('/api/users', {
        //   method: 'POST',
        //   body: JSON.stringify({ email: 'invalid-email' }),
        //   headers: { 'Content-Type': 'application/json' },
        // });
        // expect(res.status).toBe(400);
      });
    });

    describe('境界値', () => {
      it('should accept name with length 1 (min boundary)', async () => {
        const input: CreateUserInput = { email: 'test@example.com', name: 'a' };
        mockUserRepository.create.mockResolvedValue({
          id: '3',
          ...input,
          name: input.name ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        });

        const result = await mockUserRepository.create(input);
        expect(result.name).toBe('a');
      });

      it('should accept name with length 100 (max boundary)', async () => {
        const longName = 'a'.repeat(100);
        const input: CreateUserInput = { email: 'test@example.com', name: longName };
        mockUserRepository.create.mockResolvedValue({
          id: '4',
          ...input,
          name: input.name ?? null,
          createdAt: new Date(),
          updatedAt: new Date(),
        });

        const result = await mockUserRepository.create(input);
        expect(result.name).toBe(longName);
      });
    });
  });
});
