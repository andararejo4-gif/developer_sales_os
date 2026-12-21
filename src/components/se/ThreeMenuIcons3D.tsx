import React, { useEffect, useState } from 'react';

export type ThreeIconKind =
  | 'dashboard'
  | 'pipeline'
  | 'rute'
  | 'lapangan'
  | 'kinerja'
  | 'kalender'
  | 'playbook'
  | 'brosur'
  | 'pricelist'
  | 'vault'
  | 'referral'
  | 'garansi'
  | 'kpr'
  | 'kso'
  | 'superadmin'
  | 'unit'
  | 'riset'
  | 'settings'
  | 'lainnya';

export type ThreeIconVariant = 'light' | 'dark' | 'on-dark-fab';

/** Maps any tab id, nav icon name, or Indonesian menu label to a 3D icon kind. */
export function resolveThreeIconKind(input: string): ThreeIconKind {
  const key = String(input || '').trim().toLowerCase();
  if (!key) return 'unit';

  if (key === 'dashboard' || key === 'today' || key === 'home' || key.includes('beranda') || key.includes('dasbor') || key.includes('dashboard') || key.includes('hari ini')) {
    return 'dashboard';
  }
  if (key === 'pipeline' || key.includes('pipeline') || key.includes('lead') || key.includes('crm') || key.includes('prospek')) {
    return 'pipeline';
  }
  if (key === 'rute' || key === 'map' || key.includes('rute') || key.includes('peta') || key.includes('lokasi')) {
    return 'rute';
  }
  if (key === 'lapangan' || key.includes('absen') || key.includes('lapangan') || key.includes('call') || key.includes('aktivitas')) {
    return 'lapangan';
  }
  if (key === 'kinerja_se' || key === 'chart' || key.includes('kinerja') || key.includes('laporan') || key.includes('kpi') || key.includes('target') || key.includes('analitik') || key.includes('scorecard') || key.includes('statistik')) {
    return 'kinerja';
  }
  if (key === 'kalender' || key === 'calendar' || key.includes('bank konten') || key.includes('kalender') || key.includes('konten') || key.includes('iklan') || key.includes('sosmed') || key.includes('video')) {
    return 'kalender';
  }
  if (key === 'kb' || key === 'book' || key.includes('playbook') || key.includes('panduan') || key.includes('script') || key.includes('knowledge')) {
    return 'playbook';
  }
  if (key === 'surat_cinta' || key.includes('brosur') || key.includes('materi') || key.includes('surat cinta') || key.includes('website') || key.includes('publik')) {
    return 'brosur';
  }
  if (key === 'pricelist' || key === 'komisi' || key === 'receipt' || key.includes('pricelist') || key.includes('harga') || key.includes('komisi') || key.includes('transaksi') || key.includes('invoice') || key.includes('pembayaran') || key.includes('keuangan') || key.includes('aic') || key.includes('top-up') || key.includes('tagihan')) {
    return 'pricelist';
  }
  if (key.includes('vault') || key.includes('dokumen') || key.includes('berkas') || key.includes('spkb') || key.includes('legal')) {
    return 'vault';
  }
  if (key === 'link' || key.includes('referral') || key.includes('mitra') || key.includes('partner') || key.includes('affiliate') || key.includes('clipper')) {
    return 'referral';
  }
  if (key === 'check' || key.includes('garansi') || key.includes('komplain') || key.includes('persetujuan') || key.includes('approval') || key.includes('eskalasi')) {
    return 'garansi';
  }
  if (key.includes('kpr') || key.includes('bank') || key.includes('rekening')) {
    return 'kpr';
  }
  if (key === 'handshake' || key.includes('kso') || key.includes('lahan') || key.includes('landowner')) {
    return 'kso';
  }
  if (key === 'superadmin_panel' || key === 'it_hierarchy' || key === 'control_tower' || key === 'database' || key.includes('superadmin') || key.includes('audit') || key.includes('permission') || key.includes('keamanan') || key.includes('hierarki') || key.includes('multi-tenant') || key.includes('sistem') || key.includes('rantai')) {
    return 'superadmin';
  }
  if (key === 'riset' || key.includes('riset') || key.includes('pasar') || key.includes('kompetitor')) {
    return 'riset';
  }
  if (key === 'lainnya') {
    return 'lainnya';
  }
  if (key === 'settings' || key.includes('pengaturan') || key.includes('mode lanjutan') || key.includes('atur') || key.includes('profil')) {
    return 'settings';
  }
  if (key === 'org_users' || key === 'users' || key.includes('tim') || key.includes('user') || key.includes('akun') || key.includes('se ')) {
    return 'pipeline';
  }
  return 'unit';
}

/* ============================================================================
   Single Shared Offscreen Three.js Studio Renderer + Memory Sprite Cache
   - Uses ONLY 1 WebGL context for the entire application (mobile Safari safe!)
   - Lazy-loads `three` on demand (0 KB on initial paint)
   - Zero continuous RAF loop (0% idle CPU/GPU)
   ============================================================================ */
type ThreeModule = typeof import('three');

const spriteCache = new Map<string, string>();
let threePromise: Promise<ThreeModule | null> | null = null;
let sharedRenderer: import('three').WebGLRenderer | null = null;
let webglUnavailable = false;

function loadThree(): Promise<ThreeModule | null> {
  if (webglUnavailable || typeof window === 'undefined') return Promise.resolve(null);
  if (!threePromise) {
    threePromise = import('three').catch(() => {
      webglUnavailable = true;
      return null;
    });
  }
  return threePromise;
}

function getSharedRenderer(THREE: ThreeModule): import('three').WebGLRenderer | null {
  if (webglUnavailable) return null;
  if (sharedRenderer) return sharedRenderer;
  try {
    const renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      powerPreference: 'low-power',
      preserveDrawingBuffer: true,
    });
    renderer.setPixelRatio(1);
    renderer.setSize(128, 128, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    sharedRenderer = renderer;
    return renderer;
  } catch {
    webglUnavailable = true;
    return null;
  }
}

interface Palette {
  primary: number;
  deep: number;
  mint: number;
  gold: number;
  ivory: number;
  coral: number;
  sky: number;
}

function getPalette(variant: ThreeIconVariant): Palette {
  if (variant === 'on-dark-fab') {
    return {
      primary: 0xf8fffb,
      deep: 0xd1fae5,
      mint: 0x86efac,
      gold: 0xfde047,
      ivory: 0xffffff,
      coral: 0xfda4af,
      sky: 0x7dd3fc,
    };
  }
  if (variant === 'dark') {
    return {
      primary: 0x34d399,
      deep: 0x15803d,
      mint: 0xa7f3d0,
      gold: 0xfbbf24,
      ivory: 0xf0fdf4,
      coral: 0xfb7185,
      sky: 0x38bdf8,
    };
  }
  return {
    primary: 0x16a34a,
    deep: 0x14532d,
    mint: 0x6ee7b7,
    gold: 0xf59e0b,
    ivory: 0xf7fef9,
    coral: 0xf43f5e,
    sky: 0x0ea5e9,
  };
}

function makeClayMat(THREE: ThreeModule, color: number, opts?: { metalness?: number; roughness?: number; emissive?: number; emissiveIntensity?: number }) {
  return new THREE.MeshPhysicalMaterial({
    color,
    roughness: opts?.roughness ?? 0.24,
    metalness: opts?.metalness ?? 0.08,
    clearcoat: 0.72,
    clearcoatRoughness: 0.16,
    reflectivity: 0.85,
    emissive: opts?.emissive ?? 0x000000,
    emissiveIntensity: opts?.emissiveIntensity ?? 0,
  });
}

function buildRoundedBox(THREE: ThreeModule, w: number, h: number, d: number, r = 0.12) {
  const shape = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const cr = Math.min(r, hw * 0.45, hh * 0.45);
  shape.moveTo(-hw + cr, -hh);
  shape.lineTo(hw - cr, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + cr);
  shape.lineTo(hw, hh - cr);
  shape.quadraticCurveTo(hw, hh, hw - cr, hh);
  shape.lineTo(-hw + cr, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - cr);
  shape.lineTo(-hw, -hh + cr);
  shape.quadraticCurveTo(-hw, -hh, -hw + cr, -hh);
  const geom = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.06, d - cr * 0.7),
    bevelEnabled: true,
    bevelThickness: cr * 0.5,
    bevelSize: cr * 0.45,
    bevelSegments: 3,
    curveSegments: 6,
  });
  geom.center();
  return geom;
}

function buildSculpture(THREE: ThreeModule, kind: ThreeIconKind, variant: ThreeIconVariant) {
  const p = getPalette(variant);
  const g = new THREE.Group();

  const matPrimary = makeClayMat(THREE, p.primary);
  const matDeep = makeClayMat(THREE, p.deep, { roughness: 0.28 });
  const matMint = makeClayMat(THREE, p.mint, { roughness: 0.2 });
  const matGold = makeClayMat(THREE, p.gold, { metalness: 0.35, roughness: 0.2 });
  const matIvory = makeClayMat(THREE, p.ivory, { roughness: 0.22 });
  const matSky = makeClayMat(THREE, p.sky, { roughness: 0.18 });
  const matCoral = makeClayMat(THREE, p.coral, { roughness: 0.22 });

  switch (kind) {
    case 'dashboard': {
      // 3D floating bento dashboard tiles
      const t1 = new THREE.Mesh(buildRoundedBox(THREE, 0.72, 0.88, 0.26, 0.14), matPrimary);
      t1.position.set(-0.44, 0.22, 0.08);
      const t2 = new THREE.Mesh(buildRoundedBox(THREE, 0.72, 0.5, 0.26, 0.14), matGold);
      t2.position.set(0.44, 0.42, 0.16);
      const t3 = new THREE.Mesh(buildRoundedBox(THREE, 0.72, 0.88, 0.26, 0.14), matDeep);
      t3.position.set(0.44, -0.34, 0.05);
      const t4 = new THREE.Mesh(buildRoundedBox(THREE, 0.72, 0.5, 0.26, 0.14), matMint);
      t4.position.set(-0.44, -0.52, 0.14);
      g.add(t1, t2, t3, t4);
      g.rotation.set(0.18, -0.32, 0.04);
      break;
    }

    case 'pipeline': {
      // Dual 3D clay-glossy figures + warm gold spark sphere
      const head1 = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 24), matPrimary);
      head1.position.set(-0.24, 0.44, 0.14);
      const body1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.36, 12, 20), matDeep);
      body1.position.set(-0.24, -0.34, 0.12);
      body1.scale.set(1.25, 0.92, 0.88);

      const head2 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 20, 20), matGold);
      head2.position.set(0.46, 0.26, -0.1);
      const body2 = new THREE.Mesh(new THREE.CapsuleGeometry(0.26, 0.26, 10, 18), matMint);
      body2.position.set(0.46, -0.36, -0.1);
      body2.scale.set(1.2, 0.9, 0.85);

      g.add(head1, body1, head2, body2);
      g.rotation.set(0.12, -0.26, 0);
      break;
    }

    case 'rute': {
      // Sculpted 3D emerald map pin + floating gold pearl + curved route base
      const pinTop = new THREE.Mesh(new THREE.SphereGeometry(0.56, 26, 26), matPrimary);
      pinTop.position.set(0, 0.32, 0);
      pinTop.scale.set(1, 1, 0.78);
      const pinTip = new THREE.Mesh(new THREE.ConeGeometry(0.5, 0.82, 24), matDeep);
      pinTip.position.set(0, -0.34, 0);
      pinTip.rotation.x = Math.PI;
      pinTip.scale.set(1, 1, 0.78);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.25, 22, 22), matGold);
      core.position.set(0, 0.32, 0.34);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.08, 12, 32), matMint);
      ring.rotation.x = Math.PI / 2.2;
      ring.position.set(0, -0.76, 0);
      g.add(pinTop, pinTip, core, ring);
      g.rotation.set(0.16, -0.28, -0.05);
      break;
    }

    case 'lapangan': {
      // 3D glossy camera / check-in device with layered glass lens
      const body = new THREE.Mesh(buildRoundedBox(THREE, 1.48, 1.05, 0.44, 0.22), matPrimary);
      const topBump = new THREE.Mesh(buildRoundedBox(THREE, 0.54, 0.26, 0.34, 0.1), matDeep);
      topBump.position.set(-0.24, 0.56, 0);
      const lensOuter = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.28, 28), matIvory);
      lensOuter.rotation.x = Math.PI / 2;
      lensOuter.position.set(0.04, -0.02, 0.26);
      const lensGlass = new THREE.Mesh(new THREE.SphereGeometry(0.26, 22, 22), matSky);
      lensGlass.scale.set(1, 1, 0.45);
      lensGlass.position.set(0.04, -0.02, 0.38);
      const flash = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 16), matGold);
      flash.position.set(0.48, 0.32, 0.24);
      g.add(body, topBump, lensOuter, lensGlass, flash);
      g.rotation.set(0.16, -0.34, 0.04);
      break;
    }

    case 'kinerja': {
      // 3D rising emerald & gold chart bars on clay plinth
      const base = new THREE.Mesh(buildRoundedBox(THREE, 1.54, 0.2, 0.64, 0.08), matIvory);
      base.position.set(0, -0.68, 0);
      const b1 = new THREE.Mesh(buildRoundedBox(THREE, 0.34, 0.56, 0.34, 0.09), matMint);
      b1.position.set(-0.46, -0.32, 0);
      const b2 = new THREE.Mesh(buildRoundedBox(THREE, 0.34, 0.92, 0.34, 0.09), matPrimary);
      b2.position.set(0, -0.14, 0);
      const b3 = new THREE.Mesh(buildRoundedBox(THREE, 0.34, 1.32, 0.34, 0.09), matGold);
      b3.position.set(0.46, 0.06, 0);
      g.add(base, b1, b2, b3);
      g.rotation.set(0.2, -0.34, 0);
      break;
    }

    case 'kalender': {
      // 3D glossy calendar block + emerald top bar + gold rings + floating play/gem
      const page = new THREE.Mesh(buildRoundedBox(THREE, 1.4, 1.24, 0.32, 0.18), matIvory);
      page.position.set(0, -0.12, 0);
      const header = new THREE.Mesh(buildRoundedBox(THREE, 1.42, 0.42, 0.36, 0.14), matPrimary);
      header.position.set(0, 0.42, 0.02);
      const ringL = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.055, 10, 20), matGold);
      ringL.position.set(-0.36, 0.68, 0.06);
      ringL.rotation.y = Math.PI / 2;
      const ringR = ringL.clone();
      ringR.position.x = 0.36;
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.24, 0), matGold);
      gem.position.set(0.05, -0.24, 0.24);
      g.add(page, header, ringL, ringR, gem);
      g.rotation.set(0.18, -0.3, 0.03);
      break;
    }

    case 'playbook': {
      // 3D layered hardcover book with cream pages & gold ribbon
      const cover = new THREE.Mesh(buildRoundedBox(THREE, 1.18, 1.46, 0.44, 0.14), matPrimary);
      const pages = new THREE.Mesh(buildRoundedBox(THREE, 1.06, 1.32, 0.34, 0.08), matIvory);
      pages.position.set(0.1, 0, 0);
      const spine = new THREE.Mesh(buildRoundedBox(THREE, 0.28, 1.48, 0.48, 0.12), matDeep);
      spine.position.set(-0.5, 0, 0.02);
      const ribbon = new THREE.Mesh(buildRoundedBox(THREE, 0.22, 0.56, 0.1, 0.04), matGold);
      ribbon.position.set(0.24, 0.52, 0.24);
      g.add(cover, pages, spine, ribbon);
      g.rotation.set(0.2, -0.4, 0.06);
      break;
    }

    case 'brosur': {
      // 3D fanned tri-fold brochure sheets
      const back = new THREE.Mesh(buildRoundedBox(THREE, 1.06, 1.38, 0.14, 0.12), matMint);
      back.position.set(-0.22, 0.06, -0.18);
      back.rotation.z = 0.18;
      const mid = new THREE.Mesh(buildRoundedBox(THREE, 1.06, 1.38, 0.14, 0.12), matIvory);
      mid.position.set(0.18, -0.02, -0.02);
      mid.rotation.z = -0.12;
      const front = new THREE.Mesh(buildRoundedBox(THREE, 1.06, 1.38, 0.18, 0.14), matPrimary);
      front.position.set(0, -0.04, 0.16);
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 18), matGold);
      dot.position.set(0, 0.22, 0.3);
      g.add(back, mid, front, dot);
      g.rotation.set(0.16, -0.28, 0);
      break;
    }

    case 'pricelist': {
      // 3D angled emerald price tag + gleaming gold coin
      const tag = new THREE.Mesh(buildRoundedBox(THREE, 1.08, 1.32, 0.24, 0.18), matPrimary);
      tag.position.set(-0.14, 0.04, 0);
      tag.rotation.z = -0.22;
      const eyelet = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.05, 10, 20), matIvory);
      eyelet.position.set(-0.26, 0.44, 0.14);
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.18, 28), matGold);
      coin.rotation.x = Math.PI / 2;
      coin.position.set(0.42, -0.34, 0.26);
      g.add(tag, eyelet, coin);
      g.rotation.set(0.16, -0.26, 0);
      break;
    }

    case 'vault': {
      // 3D emerald & metallic gold security padlock
      const body = new THREE.Mesh(buildRoundedBox(THREE, 1.24, 1.0, 0.48, 0.22), matDeep);
      body.position.set(0, -0.28, 0);
      const shackle = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.11, 14, 28, Math.PI), matGold);
      shackle.position.set(0, 0.24, 0);
      const keyhole = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 18), matMint);
      keyhole.position.set(0, -0.24, 0.25);
      g.add(body, shackle, keyhole);
      g.rotation.set(0.16, -0.3, 0.03);
      break;
    }

    case 'referral': {
      // 3D interlocking glowing emerald & gold network rings + core orb
      const ringA = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.13, 14, 30), matPrimary);
      ringA.rotation.set(0.5, 0.4, 0);
      const ringB = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.12, 14, 30), matGold);
      ringB.rotation.set(-0.6, -0.5, 0.6);
      const node = new THREE.Mesh(new THREE.SphereGeometry(0.28, 22, 22), matMint);
      g.add(ringA, ringB, node);
      g.rotation.set(0.15, -0.22, 0);
      break;
    }

    case 'garansi': {
      // 3D faceted emerald shield + golden badge orb
      const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.5, 0.34, 6), matPrimary);
      shield.rotation.x = Math.PI / 2;
      shield.scale.set(0.95, 1.12, 1);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.08, 12, 24), matMint);
      rim.position.set(0, 0, 0.16);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), matGold);
      gem.position.set(0, 0, 0.28);
      g.add(shield, rim, gem);
      g.rotation.set(0.14, -0.3, 0);
      break;
    }

    case 'kpr': {
      // 3D miniature classical bank pavilion (pediment + ivory columns + emerald base)
      const base = new THREE.Mesh(buildRoundedBox(THREE, 1.48, 0.22, 0.74, 0.08), matDeep);
      base.position.set(0, -0.56, 0);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.96, 0.56, 4), matPrimary);
      roof.rotation.y = Math.PI / 4;
      roof.position.set(0, 0.46, 0);
      roof.scale.set(1.16, 1, 0.72);
      const colGeom = new THREE.CylinderGeometry(0.11, 0.12, 0.68, 16);
      const c1 = new THREE.Mesh(colGeom, matIvory);
      c1.position.set(-0.46, -0.1, 0.14);
      const c2 = new THREE.Mesh(colGeom, matIvory);
      c2.position.set(0, -0.1, 0.14);
      const c3 = new THREE.Mesh(colGeom, matIvory);
      c3.position.set(0.46, -0.1, 0.14);
      const emblem = new THREE.Mesh(new THREE.SphereGeometry(0.13, 16, 16), matGold);
      emblem.position.set(0, 0.36, 0.34);
      g.add(base, roof, c1, c2, c3, emblem);
      g.rotation.set(0.18, -0.32, 0);
      break;
    }

    case 'kso': {
      // 3D isometric layered emerald land plot + stacked modern blocks
      const plot = new THREE.Mesh(buildRoundedBox(THREE, 1.52, 0.24, 1.24, 0.1), matMint);
      plot.position.set(0, -0.46, 0);
      const vol1 = new THREE.Mesh(buildRoundedBox(THREE, 0.72, 0.64, 0.64, 0.12), matPrimary);
      vol1.position.set(-0.24, -0.02, -0.06);
      const vol2 = new THREE.Mesh(buildRoundedBox(THREE, 0.54, 0.44, 0.54, 0.1), matGold);
      vol2.position.set(0.32, -0.12, 0.18);
      g.add(plot, vol1, vol2);
      g.rotation.set(0.32, -0.45, 0);
      break;
    }

    case 'superadmin': {
      // 3D emerald crystal core inside metallic gold gyro ring
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.54, 0), matPrimary);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.1, 14, 32), matGold);
      ring.rotation.set(0.75, 0.4, 0);
      const crown = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 16), matMint);
      crown.position.set(0, 0.66, 0);
      g.add(crystal, ring, crown);
      g.rotation.set(0.14, -0.25, 0);
      break;
    }

    case 'riset': {
      // 3D glossy magnifying lens + emerald compass core
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.12, 16, 32), matPrimary);
      rim.position.set(-0.14, 0.16, 0);
      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 0.08, 28), matSky);
      glass.rotation.x = Math.PI / 2;
      glass.position.set(-0.14, 0.16, 0);
      const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.52, 8, 16), matGold);
      handle.position.set(0.38, -0.38, 0.04);
      handle.rotation.z = Math.PI / 4;
      g.add(rim, glass, handle);
      g.rotation.set(0.16, -0.3, 0);
      break;
    }

    case 'settings': {
      // 3D precision emerald gear ring + gold core
      const torus = new THREE.Mesh(new THREE.TorusGeometry(0.48, 0.17, 14, 28), matPrimary);
      const core = new THREE.Mesh(new THREE.SphereGeometry(0.24, 20, 20), matGold);
      g.add(torus, core);
      for (let i = 0; i < 6; i++) {
        const angle = (i * Math.PI) / 3;
        const tooth = new THREE.Mesh(buildRoundedBox(THREE, 0.24, 0.26, 0.24, 0.06), matDeep);
        tooth.position.set(Math.cos(angle) * 0.66, Math.sin(angle) * 0.66, 0);
        tooth.rotation.z = angle;
        g.add(tooth);
      }
      g.rotation.set(0.24, -0.32, 0.15);
      break;
    }

    case 'lainnya': {
      // 3D 2x2 floating glossy clay orbs / rounded cubes
      const cubeG = buildRoundedBox(THREE, 0.52, 0.52, 0.42, 0.16);
      const c1 = new THREE.Mesh(cubeG, matPrimary);
      c1.position.set(-0.38, 0.38, 0.08);
      const c2 = new THREE.Mesh(cubeG, matMint);
      c2.position.set(0.38, 0.38, -0.04);
      const c3 = new THREE.Mesh(cubeG, matDeep);
      c3.position.set(-0.38, -0.38, -0.04);
      const c4 = new THREE.Mesh(new THREE.SphereGeometry(0.3, 22, 22), matGold);
      c4.position.set(0.38, -0.38, 0.14);
      g.add(c1, c2, c3, c4);
      g.rotation.set(0.2, -0.34, 0.04);
      break;
    }

    case 'unit':
    default: {
      // 3D modern architectural house miniature (emerald roof, ivory walls, warm gold window)
      const walls = new THREE.Mesh(buildRoundedBox(THREE, 1.12, 0.84, 0.96, 0.14), matIvory);
      walls.position.set(0, -0.26, 0);
      const roof = new THREE.Mesh(new THREE.ConeGeometry(0.96, 0.66, 4), matPrimary);
      roof.rotation.y = Math.PI / 4;
      roof.position.set(0, 0.42, 0);
      roof.scale.set(1.12, 1, 1.02);
      const door = new THREE.Mesh(buildRoundedBox(THREE, 0.28, 0.44, 0.1, 0.06), matDeep);
      door.position.set(-0.18, -0.44, 0.48);
      const win = new THREE.Mesh(buildRoundedBox(THREE, 0.28, 0.28, 0.1, 0.06), matGold);
      win.position.set(0.24, -0.22, 0.48);
      const chimney = new THREE.Mesh(buildRoundedBox(THREE, 0.2, 0.36, 0.2, 0.05), matCoral);
      chimney.position.set(0.34, 0.46, -0.16);
      g.add(walls, roof, door, win, chimney);
      g.rotation.set(0.22, -0.42, 0);
      break;
    }
  }

  return g;
}

export async function renderThreeIconDataUrl(
  kind: ThreeIconKind,
  variant: ThreeIconVariant
): Promise<string | null> {
  const cacheKey = `${kind}:${variant}`;
  const cached = spriteCache.get(cacheKey);
  if (cached) return cached;

  const THREE = await loadThree();
  if (!THREE) return null;
  const renderer = getSharedRenderer(THREE);
  if (!renderer) return null;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 20);
  camera.position.set(0, 0.12, 4.15);
  camera.lookAt(0, 0, 0);

  // Studio 3-point lighting for luscious clay-glossy 3D look
  const hemi = new THREE.HemisphereLight(
    variant === 'dark' ? 0xdcfce7 : 0xffffff,
    variant === 'dark' ? 0x0a2917 : 0x86efac,
    variant === 'on-dark-fab' ? 1.55 : 1.3
  );
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xfffbeb, variant === 'on-dark-fab' ? 2.1 : 1.9);
  keyLight.position.set(2.8, 3.6, 4.2);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0x86efac, 1.25);
  rimLight.position.set(-3.2, 1.4, -2.2);
  scene.add(rimLight);

  const sculpture = buildSculpture(THREE, kind, variant);
  scene.add(sculpture);

  renderer.clear();
  renderer.render(scene, camera);
  const url = renderer.domElement.toDataURL('image/png');

  // Dispose geometries & materials immediately to keep GPU memory near 0
  sculpture.traverse((obj) => {
    const mesh = obj as import('three').Mesh;
    if (mesh.geometry) mesh.geometry.dispose();
    if (mesh.material) {
      if (Array.isArray(mesh.material)) {
        mesh.material.forEach((m) => m.dispose());
      } else {
        mesh.material.dispose();
      }
    }
  });

  spriteCache.set(cacheKey, url);

  // Quietly pre-warm the opposite light/dark sprite during browser idle time so theme switch = 0ms WebGL work
  if (variant === 'light' || variant === 'dark') {
    const opposite: ThreeIconVariant = variant === 'light' ? 'dark' : 'light';
    const oppKey = `${kind}:${opposite}`;
    if (!spriteCache.has(oppKey) && typeof window !== 'undefined') {
      const scheduleIdle =
        (window as Window & { requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number })
          .requestIdleCallback;
      const runWarm = () => {
        if (!spriteCache.has(oppKey) && document.documentElement.dataset.themeTransitioning !== '1') {
          void renderThreeIconDataUrl(kind, opposite);
        }
      };
      if (typeof scheduleIdle === 'function') {
        scheduleIdle(runWarm, { timeout: 2500 });
      } else {
        window.setTimeout(runWarm, 900);
      }
    }
  }

  return url;
}

function useIsDarkTheme(): boolean {
  const [dark, setDark] = useState<boolean>(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  useEffect(() => {
    if (typeof document === 'undefined') return;
    const root = document.documentElement;
    const sync = () => setDark(root.classList.contains('dark'));
    sync();
    const mo = new MutationObserver(sync);
    mo.observe(root, { attributes: true, attributeFilter: ['class'] });
    return () => mo.disconnect();
  }, []);
  return dark;
}

interface ThreeMenuIcon3DProps {
  /** Tab ID, nav icon key, or Indonesian label */
  name: string;
  /** Optional explicit override variant */
  variant?: ThreeIconVariant;
  className?: string;
  fallback?: React.ReactNode;
}

export const ThreeMenuIcon3D: React.FC<ThreeMenuIcon3DProps> = ({
  name,
  variant,
  className = 'size-7',
  fallback,
}) => {
  const isDark = useIsDarkTheme();
  const kind = resolveThreeIconKind(name);
  const effectiveVariant: ThreeIconVariant = variant ?? (isDark ? 'dark' : 'light');
  const cacheKey = `${kind}:${effectiveVariant}`;

  const [src, setSrc] = useState<string | null>(() => spriteCache.get(cacheKey) ?? null);

  useEffect(() => {
    let active = true;
    const existing = spriteCache.get(cacheKey);
    if (existing) {
      setSrc(existing);
      return;
    }
    // Never run WebGL render synchronously while the theme ripple ViewTransition is playing
    const delay =
      typeof document !== 'undefined' && document.documentElement.dataset.themeTransitioning === '1'
        ? 660
        : 0;
    const timer = window.setTimeout(() => {
      void renderThreeIconDataUrl(kind, effectiveVariant).then((url) => {
        if (active && url) setSrc(url);
      });
    }, delay);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [kind, effectiveVariant, cacheKey]);

  if (!src) {
    return <>{fallback ?? null}</>;
  }

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`three-icon-3d select-none object-contain drop-shadow-[0_3px_5px_rgba(14,52,29,0.22)] dark:drop-shadow-[0_3px_6px_rgba(0,0,0,0.48)] ${className}`}
    />
  );
};
