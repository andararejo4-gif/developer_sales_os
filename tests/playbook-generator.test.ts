import { describe, expect, test } from 'bun:test';
import {
  exportProjectPlaybooks,
  getPlaybook,
  importProjectPlaybooks,
  initProjectPlaybook,
} from '../src/lib/playbook/playbook-generator';

describe('playbook stage persistence', () => {
  test('exports and imports all 5 role plans', () => {
    const source = 'test-playbook-source';
    const target = 'test-playbook-target';
    initProjectPlaybook(source);

    const plans = exportProjectPlaybooks(source);
    expect(Object.keys(plans).sort()).toEqual(
      ['ADMIN', 'DIGITAL_MARKETING', 'SE', 'SM', 'TL'].sort()
    );

    importProjectPlaybooks(target, plans);
    const imported = exportProjectPlaybooks(target);
    expect(Object.keys(imported).sort()).toEqual(Object.keys(plans).sort());
    expect(getPlaybook(target, 'SE')?.role).toBe('SE');
  });

  test('ignores empty or invalid import payloads', () => {
    const target = 'test-playbook-empty';
    importProjectPlaybooks(target, null);
    importProjectPlaybooks(target, {});
    expect(exportProjectPlaybooks(target)).toEqual({});
  });
});
