import type { UserRepository } from '../repositories/user.repository.js';

/**
 * Stub implementation of UserRepository
 *
 * This throws "Not implemented" errors.
 * Replace with actual implementation in Phase 3.
 *
 * For tests, use vi.fn() mock instead of this stub.
 */
export const stubUserRepository: UserRepository = {
  findById: async () => { throw new Error('Not implemented'); },
  findByEmail: async () => { throw new Error('Not implemented'); },
  findAll: async () => { throw new Error('Not implemented'); },
  create: async () => { throw new Error('Not implemented'); },
  update: async () => { throw new Error('Not implemented'); },
  delete: async () => { throw new Error('Not implemented'); },
};
