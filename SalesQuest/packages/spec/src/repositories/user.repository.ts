import type { User, CreateUserInput, UpdateUserInput } from '../types/user.js';

/**
 * User Repository interface
 *
 * Implementation:
 * - Test: Use mock (vi.fn())
 * - Production: Use DrizzleUserRepository
 */
export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  findAll(): Promise<User[]>;
  create(data: CreateUserInput): Promise<User>;
  update(id: string, data: UpdateUserInput): Promise<User>;
  delete(id: string): Promise<void>;
}
