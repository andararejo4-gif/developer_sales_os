import { describe, expect, it } from 'bun:test';
import {
  normalizePartnerSignupOrigin,
  parsePartnerSignupQuery,
} from '../src/lib/auth/partner-signup-query';
import { APK_DOWNLOAD_PATHS, isApkDownloadRequest } from '../server/apk-download';

describe('Query pendaftaran mitra dari website proyek', () => {
  it('membuka tab Mitra dan Sales Partner dari tautan brief', () => {
    const parsed = parsePartnerSignupQuery('?tab=mitra&jenis=sales&asal=the-park-townhouse');
    expect(parsed.tab).toBe('mitra');
    expect(parsed.partnerRole).toBe('SALES_PARTNER');
    expect(parsed.signupOrigin).toBe('the-park-townhouse');
  });

  it('memilih Referral Partner dari jenis=referral', () => {
    const parsed = parsePartnerSignupQuery('tab=mitra&jenis=referral&asal=the-park-townhouse');
    expect(parsed.partnerRole).toBe('REFERRAL_PARTNER');
  });

  it('mengabaikan jenis dan asal yang tidak dikenali', () => {
    const parsed = parsePartnerSignupQuery('?tab=mitra&jenis=asal-asalan&asal=proyek-palsu');
    expect(parsed.tab).toBe('mitra');
    expect(parsed.partnerRole).toBe('SALES_PARTNER');
    expect(parsed.signupOrigin).toBeNull();
    expect(normalizePartnerSignupOrigin('proyek-palsu')).toBeNull();
  });

  it('tanpa parameter tetap seperti login biasa', () => {
    const parsed = parsePartnerSignupQuery('');
    expect(parsed.tab).toBeNull();
    expect(parsed.partnerRole).toBe('SALES_PARTNER');
    expect(parsed.signupOrigin).toBeNull();
  });
});

describe('Path unduh APK', () => {
  it('mengenali path lama dan path brief', () => {
    expect(APK_DOWNLOAD_PATHS.has('/download/DeveloperSalesOS.apk')).toBe(true);
    expect(APK_DOWNLOAD_PATHS.has('/downloads/devsalesos.apk')).toBe(true);
    expect(isApkDownloadRequest('/download/DeveloperSalesOS.apk')).toBe(true);
    expect(isApkDownloadRequest('/downloads/tidak-ada.apk')).toBe(true);
    expect(isApkDownloadRequest('/login')).toBe(false);
  });
});
