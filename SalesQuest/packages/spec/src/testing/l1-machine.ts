/**
 * L1 Machine Existence テストヘルパー
 *
 * canon-design.md 11節準拠
 * XState machine の __canon export を検証
 */

import { describe, it, expect } from 'vitest';

export interface MachineCanon {
  states: readonly string[];
  events: readonly string[];
}

export interface MachineExistenceTestCase {
  name: string;
  type: 'states' | 'events';
  expected: string[];
}

/**
 * L1 Machine Existence テストケースを生成
 *
 * @param machineId machine の識別子
 * @param expectedStates spec に定義された states
 * @param expectedEvents spec に定義された events
 *
 * @example
 * const cases = machineExistenceTests('OrderState', ['DRAFT', 'PENDING', 'PAID'], ['SUBMIT', 'CANCEL']);
 */
export function machineExistenceTests(
  machineId: string,
  expectedStates: string[],
  expectedEvents: string[]
): MachineExistenceTestCase[] {
  return [
    {
      name: `${machineId}: __canon.states matches spec`,
      type: 'states',
      expected: expectedStates,
    },
    {
      name: `${machineId}: __canon.events matches spec`,
      type: 'events',
      expected: expectedEvents,
    },
  ];
}

/**
 * L1 Machine テストスイートを生成
 *
 * @param machineId machine の識別子
 * @param canon machine から export された __canon
 * @param expectedStates spec に定義された states
 * @param expectedEvents spec に定義された events
 *
 * @example
 * import { __canon } from '../src/machines/OrderState';
 *
 * machineExistenceTestSuite('OrderState', __canon, ['DRAFT', 'PENDING', 'PAID'], ['SUBMIT', 'CANCEL']);
 */
export function machineExistenceTestSuite(
  machineId: string,
  canon: MachineCanon,
  expectedStates: string[],
  expectedEvents: string[]
): void {
  describe(`${machineId} L1: existence`, () => {
    describe('__canon.states', () => {
      it('should contain all expected states', () => {
        for (const state of expectedStates) {
          expect(canon.states).toContain(state);
        }
      });

      it('should not have unexpected states', () => {
        for (const state of canon.states) {
          expect(expectedStates).toContain(state);
        }
      });
    });

    describe('__canon.events', () => {
      it('should contain all expected events', () => {
        for (const event of expectedEvents) {
          expect(canon.events).toContain(event);
        }
      });

      it('should not have unexpected events', () => {
        for (const event of canon.events) {
          expect(expectedEvents).toContain(event);
        }
      });
    });
  });
}

/**
 * __canon export が存在することを検証
 */
export function expectCanonExport(canon: unknown): asserts canon is MachineCanon {
  expect(canon).toBeDefined();
  expect(canon).toHaveProperty('states');
  expect(canon).toHaveProperty('events');
  expect(Array.isArray((canon as MachineCanon).states)).toBe(true);
  expect(Array.isArray((canon as MachineCanon).events)).toBe(true);
}
