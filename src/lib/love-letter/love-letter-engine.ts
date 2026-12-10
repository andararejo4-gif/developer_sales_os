import { THE_PARK_99_POINTS, type LoveLetterPoint } from './points-data';
import { loadPersistedState, savePersistedState } from '../navigation/router';

export function getLoveLetterPoints(projectId: string): LoveLetterPoint[] | null {
  const isPark = projectId === 'the-park-sukoharjo' || projectId === 'proj-the-park-01';
  if (isPark) return THE_PARK_99_POINTS;

  const loaded = loadPersistedState<unknown>(`devos_loveletter_points_${projectId}`, null);
  return Array.isArray(loaded) ? (loaded as LoveLetterPoint[]) : null;
}

function localizeText(
  text: string,
  projectName: string,
  projectLocation: string,
): string {
  let out = text
    .replace(/The Park Townhouse Sukoharjo|The Park Townhouse/gi, projectName)
    .replace(/Solo Baru/gi, projectLocation);

  const isSukoharjo = /sukoharjo|solo baru/i.test(projectLocation);
  if (!isSukoharjo && projectLocation.trim()) {
    out = out
      .replace(/Alun-Alun Satya Negara/gi, `alun-alun pusat ${projectLocation}`)
      .replace(/The Park Mall,\s*Pakuwon Mall\s*Sukoharjo/gi, `pusat perbelanjaan utama di ${projectLocation}`)
      .replace(/The Park Mall/gi, `pusat perbelanjaan ${projectLocation}`)
      .replace(/Wonogiri,\s*Karanganyar,\s*maupun\s*Solo Kota/gi, `kawasan penyangga sekitar ${projectLocation}`)
      .replace(/Stasiun Sukoharjo/gi, `stasiun / simpul transportasi ${projectLocation}`)
      .replace(/Sukoharjo Kota/gi, `pusat ${projectLocation}`)
      .replace(/Sukoharjo/gi, projectLocation)
      .replace(/Kota Surakarta|Surakarta/gi, projectLocation);
  }
  return out;
}

export function initProjectLoveLetter(
  projectId: string,
  projectName: string,
  projectLocation: string = 'Lokasi Proyek',
  _projectType: string = 'Menengah'
): LoveLetterPoint[] {
  // Generate 99 poin faktual terkurasi khusus proyek dari template berstruktur 6 bab
  const points: LoveLetterPoint[] = THE_PARK_99_POINTS.map((pt) => ({
    ...pt,
    title: localizeText(pt.title, projectName, projectLocation),
    narrative: localizeText(pt.narrative, projectName, projectLocation),
  }));

  savePersistedState(`devos_loveletter_points_${projectId}`, points);
  return points;
}
