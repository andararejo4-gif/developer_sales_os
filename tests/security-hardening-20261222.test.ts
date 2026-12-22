import { describe, expect, test } from 'bun:test';
import { isBankRequestAllowed } from '../server/bank-portal';
import { isLandownerRequestAllowed } from '../server/kso';
import { resolveProjectFilePath } from '../server/project-visual-kit';
import { calculateDeterministicQuote } from '../server/units-quotes';
import { encryptText, decryptText } from '../server/crypto-util';
import { validateSafeExternalUrl } from '../src/lib/security/guardrails';
import { escapeHtml } from '../src/lib/security/html-escape';
import { generateStandaloneHtml } from '../src/lib/website-generator/the-park-landing-data';

describe('Security Hardening Regression Suite (2026-12-22)', () => {
  test('SEC-001: resolveProjectFilePath blocks traversal and arbitrary absolute paths', () => {
    expect(resolveProjectFilePath('/etc/passwd')).toBe('');
    expect(resolveProjectFilePath('../../.env')).toBe('');
    expect(resolveProjectFilePath('public/brand/../../server/index.ts')).toBe('');
    expect(resolveProjectFilePath('public/brand/logo-the-park.png')).toContain('logo-the-park.png');
  });

  test('SEC-002: isBankRequestAllowed enforces default-deny for BANK_ADMIN / BANK_STAFF', () => {
    expect(isBankRequestAllowed('BANK_ADMIN', '/api/bank-portal/applications', 'GET')).toBe(true);
    expect(isBankRequestAllowed('BANK_STAFF', '/api/auth/me', 'GET')).toBe(true);
    expect(isBankRequestAllowed('BANK_ADMIN', '/api/auth/logout', 'POST')).toBe(true);
    expect(isBankRequestAllowed('BANK_ADMIN', '/api/projects/the-park-sukoharjo/brand-kit', 'PUT')).toBe(false);
    expect(isBankRequestAllowed('BANK_ADMIN', '/api/state', 'GET')).toBe(false);
    expect(isBankRequestAllowed('BANK_STAFF', '/api/pipeline/leads', 'POST')).toBe(false);
    expect(isBankRequestAllowed('DIREKSI', '/api/state', 'GET')).toBe(true);
  });

  test('SEC-029: isLandownerRequestAllowed prevents prefix escape on /api/tenant/projects/*', () => {
    expect(isLandownerRequestAllowed('LANDOWNER', '/api/tenant/projects', 'GET')).toBe(true);
    expect(isLandownerRequestAllowed('LANDOWNER', '/api/v2/kso/agreements', 'GET')).toBe(true);
    expect(isLandownerRequestAllowed('LANDOWNER', '/api/tenant/projects/documents', 'GET')).toBe(false);
    expect(isLandownerRequestAllowed('LANDOWNER', '/api/tenant/projects/pipeline-stages', 'GET')).toBe(false);
    expect(isLandownerRequestAllowed('LANDOWNER', '/api/tenant/projects', 'POST')).toBe(false);
  });

  test('SEC-021: calculateDeterministicQuote clamps dpPercent and interestRateAnnual', () => {
    const q = calculateDeterministicQuote({
      priceCash: 600_000_000,
      priceKpr: 650_000_000,
      scheme: 'KPR',
      dpPercent: -50,
      tenorYears: 100,
      interestRateAnnual: -10,
    });
    expect(q.dpPercent).toBe(5);
    expect(q.interestRateAnnual).toBe(1);
    expect(q.tenorMonths).toBe(360);
    expect(q.monthlyInstallment).toBeGreaterThan(0);
    expect(Number.isFinite(q.principalAmount)).toBe(true);
  });

  test('SEC-036: AES-256-GCM decryptText rejects truncated auth tags', () => {
    const enc = encryptText('rahasia-uji-keamanan');
    expect(decryptText(enc)).toBe('rahasia-uji-keamanan');
    const parts = enc.split('.');
    const badTag = Buffer.from(parts[1], 'base64').subarray(0, 8).toString('base64');
    expect(() => decryptText(`${parts[0]}.${badTag}.${parts[2]}`)).toThrow();
  });

  test('SEC-040: validateSafeExternalUrl blocks loopback, IPv6-mapped, ULA, link-local, CGNAT', () => {
    expect(validateSafeExternalUrl('http://127.0.0.1:3040/api/health').safe).toBe(false);
    expect(validateSafeExternalUrl('http://[::1]:8000/').safe).toBe(false);
    expect(validateSafeExternalUrl('http://[::ffff:127.0.0.1]/').safe).toBe(false);
    expect(validateSafeExternalUrl('http://[fe80::1]/').safe).toBe(false);
    expect(validateSafeExternalUrl('http://[fc00::1]/').safe).toBe(false);
    expect(validateSafeExternalUrl('http://100.64.0.1/').safe).toBe(false);
    expect(validateSafeExternalUrl('http://0.0.0.0/').safe).toBe(false);
    expect(validateSafeExternalUrl('https://www.youtube.com/watch?v=abc').safe).toBe(true);
  });

  test('SEC-024: escapeHtml & generateStandaloneHtml neutralize XSS payloads', () => {
    const xss = '<img src=x onerror="alert(1)">';
    expect(escapeHtml(xss)).not.toContain('<img');
    const html = generateStandaloneHtml({
      projectName: xss,
      developerName: 'Dev <script>alert(2)</script>',
      heroHeadline: xss,
      heroSubheadline: 'Aman',
      whatsappNumber: '08123456789',
      whatsappMessage: 'Halo',
      city: 'Solo',
      subdomain: 'demo-aman',
      units: [],
      faqs: [],
      advantages: [],
      gallery: [],
    } as any);
    expect(html).not.toContain('<img src=x onerror=');
    expect(html).not.toContain('<script>alert(2)</script>');
  });
});
