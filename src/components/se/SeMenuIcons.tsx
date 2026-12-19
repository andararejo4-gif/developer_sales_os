import React from 'react';
import type { MobileNavTab } from '../mobile/MobileBottomNav';

export const SeNavIcon: React.FC<{ tab: MobileNavTab; active: boolean; className?: string }> = ({
  tab,
  active,
  className = 'size-[22px]',
}) => {
  const ink = 'currentColor';
  const accent = active ? '#86EFAC' : '#BBF7D0';

  switch (tab) {
    case 'dashboard':
    case 'today':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {active ? (
            <>
              <rect x="3" y="3" width="8.5" height="9.5" rx="2.8" fill={ink} />
              <rect x="13" y="3" width="8" height="5.5" rx="2.2" fill={accent} />
              <rect x="13" y="10" width="8" height="11" rx="2.8" fill={ink} />
              <rect x="3" y="14" width="8.5" height="7" rx="2.4" fill={accent} />
            </>
          ) : (
            <>
              <rect x="3.5" y="3.5" width="7.5" height="8.5" rx="2.2" fill="#DCFCE7" stroke={ink} strokeWidth="1.65" />
              <rect x="13" y="3.5" width="7.5" height="5" rx="2" stroke={ink} strokeWidth="1.65" />
              <rect x="13" y="10.5" width="7.5" height="10" rx="2.2" fill="#DCFCE7" stroke={ink} strokeWidth="1.65" />
              <rect x="3.5" y="14" width="7.5" height="6.5" rx="2" stroke={ink} strokeWidth="1.65" />
            </>
          )}
        </svg>
      );

    case 'pipeline':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {active ? (
            <>
              <circle cx="9" cy="8.5" r="3.6" fill={ink} />
              <path d="M3 19.2C3 15.8 5.7 13.5 9 13.5C12.3 13.5 15 15.8 15 19.2V20H3V19.2Z" fill={ink} />
              <circle cx="16.8" cy="9.5" r="2.6" fill={accent} />
              <path d="M15.4 14.5C18.2 14.8 20.5 16.5 21 19.2V20H16.2V19.2C16.2 17.4 15.9 15.8 15.4 14.5Z" fill={accent} />
            </>
          ) : (
            <>
              <circle cx="9" cy="8.5" r="3.3" fill="#DCFCE7" stroke={ink} strokeWidth="1.65" />
              <path d="M3.5 19.2C3.5 16.1 6 13.9 9 13.9C12 13.9 14.5 16.1 14.5 19.2" stroke={ink} strokeWidth="1.65" strokeLinecap="round" />
              <circle cx="16.8" cy="9.6" r="2.3" stroke={ink} strokeWidth="1.6" />
              <path d="M16.5 14.5C18.7 15 20.3 16.7 20.6 19" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
            </>
          )}
        </svg>
      );

    case 'rute':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {active ? (
            <>
              <path d="M12 2.8C8.1 2.8 5 5.9 5 9.8C5 14.7 12 21.2 12 21.2C12 21.2 19 14.7 19 9.8C19 5.9 15.9 2.8 12 2.8Z" fill={ink} />
              <circle cx="12" cy="9.7" r="3.2" fill={accent} />
            </>
          ) : (
            <>
              <path d="M12 3.2C8.4 3.2 5.4 6.1 5.4 9.7C5.4 14.3 12 20.5 12 20.5C12 20.5 18.6 14.3 18.6 9.7C18.6 6.1 15.6 3.2 12 3.2Z" fill="#DCFCE7" stroke={ink} strokeWidth="1.65" strokeLinejoin="round" />
              <circle cx="12" cy="9.7" r="2.6" stroke={ink} strokeWidth="1.65" />
            </>
          )}
        </svg>
      );

    case 'lapangan':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {active ? (
            <>
              <path d="M6.4 3.5H9.5L11 7.6L8.8 9.2C9.8 11.4 11.6 13.2 13.8 14.2L15.4 12L19.5 13.5V16.6C19.5 18.3 18.1 19.6 16.4 19.5C9.6 18.9 4.1 13.4 3.5 6.6C3.4 4.9 4.7 3.5 6.4 3.5Z" fill={ink} />
              <circle cx="17.8" cy="6.4" r="3" fill={accent} />
              <path d="M16.6 6.4L17.5 7.3L19.2 5.5" stroke="#143321" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : (
            <>
              <path d="M6.5 4H9.3L10.7 7.6L8.7 9.1C9.7 11.3 11.5 13.1 13.7 14.1L15.2 12.1L18.8 13.5V16.3C18.8 17.8 17.6 19 16.1 18.9C9.8 18.3 4.8 13.3 4.2 7C4.1 5.4 5.1 4 6.5 4Z" fill="#DCFCE7" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M15 5.2C16.8 5.2 18.3 6.7 18.3 8.5" stroke={ink} strokeWidth="1.6" strokeLinecap="round" />
            </>
          )}
        </svg>
      );

    case 'kinerja_se':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {active ? (
            <>
              <rect x="3.5" y="13" width="4.4" height="7.5" rx="1.6" fill={accent} />
              <rect x="9.8" y="8.5" width="4.4" height="12" rx="1.6" fill={ink} />
              <rect x="16.1" y="4" width="4.4" height="16.5" rx="1.6" fill={ink} />
            </>
          ) : (
            <>
              <rect x="3.8" y="13.2" width="4" height="7" rx="1.4" fill="#DCFCE7" stroke={ink} strokeWidth="1.6" />
              <rect x="10" y="9" width="4" height="11.2" rx="1.4" stroke={ink} strokeWidth="1.6" />
              <rect x="16.2" y="4.5" width="4" height="15.7" rx="1.4" fill="#DCFCE7" stroke={ink} strokeWidth="1.6" />
            </>
          )}
        </svg>
      );

    case 'jalur':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {active ? (
            <>
              <path d="M12 3L21 7.8L12 12.6L3 7.8L12 3Z" fill={ink} />
              <path d="M3.5 12.2L12 16.6L20.5 12.2" stroke={accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M3.5 16.4L12 20.8L20.5 16.4" stroke={ink} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : (
            <>
              <path d="M12 3.5L20.5 8L12 12.5L3.5 8L12 3.5Z" fill="#DCFCE7" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
              <path d="M4 12.3L12 16.5L20 12.3" stroke={ink} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M4 16.4L12 20.5L20 16.4" stroke={ink} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
            </>
          )}
        </svg>
      );

    case 'riset':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {active ? (
            <>
              <circle cx="12" cy="12" r="9" fill={ink} />
              <path d="M15.6 8.4L13.5 13.5L8.4 15.6L10.5 10.5L15.6 8.4Z" fill={accent} />
            </>
          ) : (
            <>
              <circle cx="12" cy="12" r="8.6" fill="#DCFCE7" stroke={ink} strokeWidth="1.65" />
              <path d="M15.2 8.8L13.3 13.3L8.8 15.2L10.7 10.7L15.2 8.8Z" stroke={ink} strokeWidth="1.6" strokeLinejoin="round" />
            </>
          )}
        </svg>
      );

    case 'unit_park':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {active ? (
            <>
              <path d="M3.5 11.2L12 4L20.5 11.2V19.5C20.5 20.3 19.8 21 19 21H5C4.2 21 3.5 20.3 3.5 19.5V11.2Z" fill={ink} />
              <rect x="9.5" y="13.5" width="5" height="7.5" rx="1.2" fill={accent} />
            </>
          ) : (
            <>
              <path d="M4 11L12 4.3L20 11V19.3C20 20 19.4 20.5 18.8 20.5H5.2C4.6 20.5 4 20 4 19.3V11Z" fill="#DCFCE7" stroke={ink} strokeWidth="1.65" strokeLinejoin="round" />
              <rect x="9.8" y="14" width="4.4" height="6.5" rx="1" stroke={ink} strokeWidth="1.5" />
            </>
          )}
        </svg>
      );

    case 'superadmin_panel':
    case 'it_hierarchy':
    case 'org_users':
    case 'control_tower':
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {active ? (
            <>
              <path d="M12 2.8L20 6V12.2C20 17.1 16.5 20.7 12 22C7.5 20.7 4 17.1 4 12.2V6L12 2.8Z" fill={ink} />
              <path d="M8.8 12.2L11 14.4L15.4 9.8" stroke={accent} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </>
          ) : (
            <>
              <path d="M12 3.2L19.5 6.2V12C19.5 16.7 16.2 20.1 12 21.4C7.8 20.1 4.5 16.7 4.5 12V6.2L12 3.2Z" fill="#DCFCE7" stroke={ink} strokeWidth="1.65" strokeLinejoin="round" />
              <path d="M9 12.2L11 14.2L15.2 9.8" stroke={ink} strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" />
            </>
          )}
        </svg>
      );

    case 'lainnya':
    default:
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          {active ? (
            <>
              <circle cx="6.2" cy="12" r="2.2" fill={ink} />
              <circle cx="12" cy="12" r="2.2" fill={accent} />
              <circle cx="17.8" cy="12" r="2.2" fill={ink} />
            </>
          ) : (
            <>
              <rect x="4" y="4" width="6.5" height="6.5" rx="2" fill="#DCFCE7" stroke={ink} strokeWidth="1.6" />
              <rect x="13.5" y="4" width="6.5" height="6.5" rx="2" stroke={ink} strokeWidth="1.6" />
              <rect x="4" y="13.5" width="6.5" height="6.5" rx="2" stroke={ink} strokeWidth="1.6" />
              <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="2" fill="#DCFCE7" stroke={ink} strokeWidth="1.6" />
            </>
          )}
        </svg>
      );
  }
};

export const SeMoreIcon: React.FC<{ label: string; className?: string }> = ({
  label,
  className = 'size-7',
}) => {
  const key = label.toLowerCase();

  if (key.includes('bank konten') || key.includes('kalender')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <rect x="4" y="6" width="20" height="17" rx="4" fill="#DCFCE7" stroke="#143321" strokeWidth="1.8" />
        <path d="M4 11H24" stroke="#143321" strokeWidth="1.8" />
        <rect x="8.5" y="14.5" width="4.5" height="4.5" rx="1.2" fill="#16A34A" />
        <rect x="15.5" y="14.5" width="4.5" height="4.5" rx="1.2" fill="#86EFAC" stroke="#143321" strokeWidth="1.2" />
        <path d="M9.5 4V7.5M18.5 4V7.5" stroke="#143321" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    );
  }

  if (key.includes('rute')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="8" cy="20" r="3" fill="#86EFAC" stroke="#143321" strokeWidth="1.7" />
        <circle cx="20" cy="8" r="3.5" fill="#16A34A" stroke="#143321" strokeWidth="1.7" />
        <path d="M10.5 18.5C13.5 16.5 12.5 12 16.5 10" stroke="#143321" strokeWidth="1.8" strokeLinecap="round" strokeDasharray="2.5 2.5" />
      </svg>
    );
  }

  if (key.includes('playbook')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M5 6.5C5 5.4 5.9 4.5 7 4.5H14V22.5H7C5.9 22.5 5 21.6 5 20.5V6.5Z" fill="#DCFCE7" stroke="#143321" strokeWidth="1.8" />
        <path d="M14 4.5H21C22.1 4.5 23 5.4 23 6.5V20.5C23 21.6 22.1 22.5 21 22.5H14V4.5Z" fill="#86EFAC" stroke="#143321" strokeWidth="1.8" />
        <path d="M8.5 9.5H11.5M8.5 13H11.5M16.5 9.5H19.5" stroke="#143321" strokeWidth="1.6" strokeLinecap="round" />
      </svg>
    );
  }

  if (key.includes('absen')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <rect x="4.5" y="7" width="19" height="15" rx="4" fill="#DCFCE7" stroke="#143321" strokeWidth="1.8" />
        <circle cx="14" cy="14.5" r="4" fill="#86EFAC" stroke="#143321" strokeWidth="1.7" />
        <path d="M10 7L11.5 4.5H16.5L18 7" stroke="#143321" strokeWidth="1.8" strokeLinejoin="round" />
      </svg>
    );
  }

  if (key.includes('brosur') || key.includes('materi')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M14 3.5L23.5 8.5L14 13.5L4.5 8.5L14 3.5Z" fill="#86EFAC" stroke="#143321" strokeWidth="1.7" strokeLinejoin="round" />
        <path d="M5.5 14L14 18.5L22.5 14" stroke="#16A34A" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M5.5 19L14 23.5L22.5 19" stroke="#143321" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (key.includes('pricelist') || key.includes('harga')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M6.5 4.5H21.5V23.5L18 21.2L14 23.5L10 21.2L6.5 23.5V4.5Z" fill="#FEF3C7" stroke="#143321" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M10 10H18M10 14H15.5" stroke="#B45309" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="18" cy="14" r="1.4" fill="#B45309" />
      </svg>
    );
  }

  if (key.includes('vault')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <rect x="6" y="12" width="16" height="11.5" rx="3.2" fill="#DCFCE7" stroke="#143321" strokeWidth="1.8" />
        <path d="M9.5 12V9C9.5 6.5 11.5 4.5 14 4.5C16.5 4.5 18.5 6.5 18.5 9V12" stroke="#143321" strokeWidth="1.9" strokeLinecap="round" />
        <circle cx="14" cy="17.5" r="2.2" fill="#16A34A" />
      </svg>
    );
  }

  if (key.includes('referral')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="7.5" cy="14" r="3.2" fill="#86EFAC" stroke="#143321" strokeWidth="1.7" />
        <circle cx="20.5" cy="7.5" r="3" fill="#DCFCE7" stroke="#143321" strokeWidth="1.7" />
        <circle cx="20.5" cy="20.5" r="3" fill="#16A34A" stroke="#143321" strokeWidth="1.7" />
        <path d="M10.4 12.6L17.7 8.9M10.4 15.4L17.7 19.1" stroke="#143321" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    );
  }

  if (key.includes('garansi')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M14 3.5L22.5 7V13.5C22.5 18.8 18.8 22.8 14 24.5C9.2 22.8 5.5 18.8 5.5 13.5V7L14 3.5Z" fill="#FEF3C7" stroke="#143321" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M10.2 14L12.9 16.7L18 11.4" stroke="#B45309" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (key.includes('kpr') || key.includes('bank')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M4.5 11L14 5L23.5 11H4.5Z" fill="#86EFAC" stroke="#143321" strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="6" y="11" width="16" height="10" fill="#DCFCE7" stroke="#143321" strokeWidth="1.5" />
        <path d="M9.5 13.5V19M14 13.5V19M18.5 13.5V19M4.5 22.5H23.5" stroke="#143321" strokeWidth="1.9" strokeLinecap="round" />
      </svg>
    );
  }

  if (key.includes('kso') || key.includes('lahan')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M4.5 16.5L14 9L23.5 16.5" stroke="#143321" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M7.5 15V22.5H20.5V15" fill="#DCFCE7" stroke="#143321" strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="11.5" y="17.5" width="5" height="5" rx="1" fill="#16A34A" />
      </svg>
    );
  }

  if (key.includes('superadmin') || key.includes('audit') || key.includes('permission') || key.includes('keamanan') || key.includes('hierarki')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M14 3.5L22.5 7V13.5C22.5 18.8 18.8 22.8 14 24.5C9.2 22.8 5.5 18.8 5.5 13.5V7L14 3.5Z" fill="#DCFCE7" stroke="#143321" strokeWidth="1.8" strokeLinejoin="round" />
        <path d="M10.2 14L12.9 16.7L18 11.4" stroke="#16A34A" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  if (key.includes('tim') || key.includes('user') || key.includes('akun') || key.includes('mitra') || key.includes('pipeline')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <circle cx="11" cy="10.5" r="3.6" fill="#86EFAC" stroke="#143321" strokeWidth="1.7" />
        <path d="M4.8 22C4.8 18.4 7.6 16 11 16C14.4 16 17.2 18.4 17.2 22" fill="#DCFCE7" stroke="#143321" strokeWidth="1.8" strokeLinecap="round" />
        <circle cx="19.5" cy="11.5" r="2.6" fill="#16A34A" stroke="#143321" strokeWidth="1.4" />
        <path d="M18.2 16.8C21 17.2 23 19.2 23.4 22" stroke="#143321" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
    );
  }

  if (key.includes('unit') || key.includes('proyek') || key.includes('portofolio')) {
    return (
      <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
        <path d="M4.5 13L14 5L23.5 13V22.5C23.5 23.1 23 23.5 22.5 23.5H5.5C5 23.5 4.5 23.1 4.5 22.5V13Z" fill="#DCFCE7" stroke="#143321" strokeWidth="1.8" strokeLinejoin="round" />
        <rect x="11" y="15.5" width="6" height="8" rx="1.2" fill="#86EFAC" stroke="#143321" strokeWidth="1.5" />
      </svg>
    );
  }

  // KPI & Laporan (default)
  return (
    <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
      <rect x="4.5" y="15" width="5" height="8.5" rx="1.8" fill="#86EFAC" stroke="#143321" strokeWidth="1.6" />
      <rect x="11.5" y="10" width="5" height="13.5" rx="1.8" fill="#DCFCE7" stroke="#143321" strokeWidth="1.6" />
      <rect x="18.5" y="5" width="5" height="18.5" rx="1.8" fill="#16A34A" stroke="#143321" strokeWidth="1.6" />
    </svg>
  );
};
