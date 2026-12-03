// Perpustakaan format Reels harian (soft selling). Setiap format = cerita kecil dengan makna terselubung,
// 2-4 shot (8 dtk) yang masing-masing punya komposisi, SATU gerak kamera, resep cahaya, aksi, emosi, dan narasi.
// Aturan isi: narasi <= 12 kata, tanpa harga/promo; orang hanya dari belakang/siluet; clubhouse & kolam hanya Nagoya.
// Interior HANYA siang (semua render arsitek interior siang, P-198); cerita senja/malam ditutup di luar rumah.
// Narasi klip terakhir menjawab hook klip 1 dan menutup dengan ajakan lembut tanpa harga (keputusan user 2026-12-03).
import type { PersonaCode } from '../../src/lib/kb/playbook-v1-2-knowledge';
import type { Cluster } from './bible';
import type { FrameId, LightId, MoveId } from './cinematography';

export type Funnel = 'TOFU' | 'MOFU' | 'BOFU';

/** Jenis hook narasi pembuka (riset 2026-12-03): diputar agar pembuka tidak monoton. */
export type HookType = 'POV' | 'PERTANYAAN' | 'PENASARAN' | 'PERSONA' | 'TRANSFORMASI' | 'KONTRAS';

export interface ShotSpec {
  frame: FrameId;
  move: MoveId;
  light: LightId;
  /** Aksi/subjek dalam bahasa Inggris untuk prompt Flow. */
  action: string;
  /** Emosi yang ingin dirasakan penonton (EN, singkat). */
  emotion: string;
  /** Narasi Omni (ID, <= 12 kata) — benih; boleh dipoles LLM dengan batas yang sama. */
  vo: string;
}

export interface VideoFormat {
  id: string;
  title: string;
  /** Makna terselubung yang ingin ditanam (soft selling). */
  meaning: string;
  clusters: Cluster[] | 'ALL';
  personas: PersonaCode[];
  funnels: Funnel[];
  /** Jenis hook (rotasi). Hook = gambar pembuka + narasi klip 1 (diucapkan & jadi subtitle), bukan teks terpisah. */
  hookType: HookType;
  shots: ShotSpec[];
}

const S = (frame: FrameId, move: MoveId, light: LightId, action: string, emotion: string, vo: string): ShotSpec => ({ frame, move, light, action, emotion, vo });
const ALL: 'ALL' = 'ALL';

export const VIDEO_FORMATS: VideoFormat[] = [
  {
    id: 'POV_PULANG', title: 'POV Pulang Kerja', meaning: 'setiap hari ada tempat yang menyambut', clusters: ALL, personas: ['P1', 'P2', 'P3'], funnels: ['TOFU', 'MOFU'],
    hookType: 'POV',
    shots: [
      S('GATE', 'POV_WALK', 'BLUE_HOUR', 'the viewer arrives at the cluster gate, the barrier lifts calmly', 'relief', 'Capek seharian? Bayangkan pulang lewat gerbang setenang ini.'),
      S('GARAGE_ENTRY', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'a car rolls slowly into the warm-lit indoor garage', 'ease', 'Tanpa kehujanan, tanpa terburu-buru.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'BLUE_HOUR', 'the camera pulls back from the glowing doorway to reveal the whole house lit warm at blue hour', 'belonging', 'Setiap sore, pulang seperti ini. Datang dan rasakan sendiri.'),
    ],
  },
  {
    id: 'PAGI_PERTAMA', title: 'Pagi Pertama', meaning: 'awal baru yang terasa ringan', clusters: ALL, personas: ['P1', 'P3', 'P6'], funnels: ['TOFU'],
    hookType: 'PENASARAN',
    shots: [
      S('INTERIOR_BEDROOM', 'LOCKED_OFF', 'SOFT_MORNING', 'morning sunlight slowly fills the bedroom through the slanted window, the sheer curtain sways', 'hope', 'Pernah bangun tanpa suara bising di luar jendela?'),
      S('INTERIOR_KITCHEN', 'LATERAL_TRACK', 'SOFT_MORNING', 'steam rises from a coffee cup on the teak table in a beam of light', 'calm', 'Ruang yang tenang membuat hari lebih ringan.'),
      S('FACADE_HERO', 'TILT_UP', 'GOLDEN_HOUR', 'the facade glows warm in the late afternoon light as the calm day comes full circle', 'pride', 'Pagi tenang, sore pun hangat. Datang dan rasakan sendiri.'),
    ],
  },
  {
    id: 'GOLDEN_KE_BLUE', title: 'Dari Senja ke Malam', meaning: 'rumah yang hidup saat lampu menyala', clusters: ALL, personas: ['P2', 'P5', 'P3'], funnels: ['TOFU', 'MOFU'],
    hookType: 'TRANSFORMASI',
    shots: [
      S('FACADE_HERO', 'SLOW_DOLLY_IN', 'GOLDEN_HOUR', 'golden sunlight grazes the facade as the warm windows begin to glow', 'awe', 'Coba lihat apa yang terjadi saat matahari mulai turun.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'BLUE_HOUR', 'the windows along the whole row turn warm amber one by one as dusk falls, passing behind pink tabebuia branches', 'wonder', 'Saat lampu menyala, rumah terasa hidup.'),
      S('GARAGE_ENTRY', 'SLOW_ORBIT', 'BLUE_HOUR', 'the house front glows warm at blue hour, warm light spilling from the open wooden door and every window', 'belonging', 'Setiap senja seindah ini. Lihat sendiri, rasakan pulangnya.'),
    ],
  },
  {
    id: 'DETAIL_SENSORIK', title: 'Detail yang Terasa', meaning: 'kualitas yang bisa dirasakan', clusters: ALL, personas: ['P2', 'P3', 'P6'], funnels: ['MOFU'],
    hookType: 'PENASARAN',
    shots: [
      S('DETAIL', 'MACRO_SLIDE', 'BRIGHT_INTERIOR', 'a hand glides slowly along the warm teak surface in soft daylight', 'tactile pleasure', 'Rumah yang baik terasa dari hal kecil yang kamu sentuh.'),
      S('INTERIOR_LIVING', 'CRANE_UP', 'BRIGHT_INTERIOR', 'daylight pours into the double-height living room, the camera rises toward the pendant lights', 'openness', 'Kayu hangat, cahaya lembut, ruang yang lega.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'the camera pulls back to reveal the whole house glowing at golden hour', 'pride', 'Semua terasa lebih nyata saat kamu datang sendiri.'),
    ],
  },
  {
    id: 'ANAK_BERSEPEDA', title: 'Jalan Depan yang Aman', meaning: 'anak tumbuh di lingkungan aman', clusters: ALL, personas: ['P1', 'P6'], funnels: ['TOFU', 'MOFU'],
    hookType: 'PERSONA',
    shots: [
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'a child rides a bicycle along the quiet lane, seen from behind', 'freedom', 'Kapan terakhir anakmu bebas main sepeda di depan rumah?'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'a parent and child walk hand in hand to the front door, seen from behind', 'love', 'Rumah tempat mereka selalu ingin pulang.'),
      S('GARAGE_ENTRY', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'a small bicycle leans by the glowing garage as the windows light up at dusk', 'safety', 'Ruang aman untuk mereka tumbuh. Datang, lihat sendiri jalannya.'),
    ],
  },
  {
    id: 'SORE_CLUBHOUSE', title: 'Sore di Clubhouse', meaning: 'akhir pekan tidak perlu jauh', clusters: ['Nagoya'], personas: ['P1', 'P5', 'P2'], funnels: ['TOFU', 'MOFU'],
    hookType: 'PERTANYAAN',
    shots: [
      S('CLUBHOUSE', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'the clubhouse pool water ripples beside empty sun loungers', 'leisure', 'Akhir pekan tanpa macet, tanpa perlu pergi jauh.'),
      S('FACADE_HERO', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'a family arrives home at the glowing townhouse facade at dusk, seen from behind', 'joy', 'Cukup beberapa langkah, lalu pulang.'),
      S('STREET_ROW', 'CRANE_UP', 'BLUE_HOUR', 'rising over the townhouse rows next to the clubhouse', 'contentment', 'Liburan dekat rumah, setiap minggu. Datang dan rasakan sendiri.'),
    ],
  },
  {
    id: 'REVEAL_KORIDOR', title: 'Dekat Kota, Tenang di Dalam', meaning: 'lokasi memudahkan hidup', clusters: ['Osaka', 'Tokyo'], personas: ['P2', 'P4', 'P3'], funnels: ['TOFU', 'MOFU'],
    hookType: 'KONTRAS',
    shots: [
      S('AERIAL', 'AERIAL_DESCEND', 'GOLDEN_HOUR', 'aerial reveal of the townhouse rows along the main city corridor', 'clarity', 'Di luar ramai kota. Begitu masuk, semuanya melambat.'),
      S('GATE', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'the calm single gate leading into the quiet inner lane of identical townhouses', 'calm', 'Semua yang penting terasa dekat.'),
      S('FACADE_HERO', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'one facade glowing warmly at dusk', 'confidence', 'Dekat ke mana saja, tenang saat pulang. Rasakan sendiri.'),
    ],
  },
  {
    id: 'MALAM_TENANG', title: 'Malam yang Tenang', meaning: 'rasa aman sepanjang malam', clusters: ALL, personas: ['P5', 'P4', 'P1'], funnels: ['MOFU'],
    hookType: 'PERTANYAAN',
    shots: [
      S('STREET_ROW', 'LATERAL_TRACK', 'BLUE_HOUR', 'the lane lights switch on one by one along the quiet townhouse row', 'calm', 'Bisakah kamu tidur nyenyak tanpa memikirkan pintu pagar?'),
      S('FACADE_HERO', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'warm amber light glows from every window as dusk settles, a silhouette moves softly behind the sheer curtain', 'safety', 'Lampu jalan menyala, lingkungan tetap terjaga.'),
      S('GATE', 'LOCKED_OFF', 'NIGHT_AMBIENT', 'the calm gate stands lit through the night, the barrier closed', 'peace', 'Satu gerbang, terjaga sepanjang malam. Rasakan sendiri tenangnya.'),
    ],
  },
  {
    id: 'HUJAN_SORE', title: 'Hujan Sore', meaning: 'nyaman apa pun cuacanya', clusters: ALL, personas: ['P3', 'P5', 'P1'], funnels: ['TOFU'],
    hookType: 'PENASARAN',
    shots: [
      S('FACADE_HERO', 'LOCKED_OFF', 'RAIN_OVERCAST', 'rain falls softly past the teak louvers and the deep roof overhang', 'coziness', 'Hujan deras sore ini? Di sini justru jadi waktu favorit.'),
      S('STREET_ROW', 'SLOW_DOLLY_IN', 'RAIN_OVERCAST', 'a car turns calmly into its dry indoor garage on the rainy lane', 'relief', 'Masuk rumah tanpa basah kuyup.'),
      S('GARAGE_ENTRY', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'soft rain falls on the paving while the garage and windows glow warm and dry', 'comfort', 'Hujan di luar, hangat di rumah. Rasakan sendiri suasananya.'),
    ],
  },
  {
    id: 'KONTRAS_HALUS', title: 'Ruang yang Akhirnya Cukup', meaning: 'dari sempit ke lapang', clusters: ALL, personas: ['P1', 'P4'], funnels: ['TOFU'],
    hookType: 'PERTANYAAN',
    shots: [
      S('DETAIL', 'LOCKED_OFF', 'SOFT_MORNING', 'a stack of plain moving boxes in a cramped corner, a hand rests on top', 'longing', 'Pernah merasa rumahmu terlalu sempit untuk mimpi keluarga?'),
      S('INTERIOR_LIVING', 'GIMBAL_WALK', 'BRIGHT_INTERIOR', 'moving into the spacious bright living room', 'release', 'Bayangkan ruang yang akhirnya cukup.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'the full facade revealed in golden light', 'hope', 'Ruang lega untuk mimpi besar. Datang dan lihat sendiri.'),
    ],
  },
  {
    id: 'RUANG_KERJA', title: 'Kerja dari Rumah', meaning: 'produktif tanpa kehilangan ketenangan', clusters: ALL, personas: ['P2', 'P3'], funnels: ['MOFU'],
    hookType: 'PERSONA',
    shots: [
      S('INTERIOR_BEDROOM', 'SLOW_DOLLY_IN', 'SOFT_MORNING', 'a tidy study desk by the slanted window with a laptop and a plant', 'focus', 'Kerja dari rumah tapi selalu terganggu bising tetangga?'),
      S('DETAIL', 'MACRO_SLIDE', 'SOFT_MORNING', 'a coffee cup and an open notebook on teak wood', 'clarity', 'Fokus lebih mudah saat rumah tenang.'),
      S('FACADE_HERO', 'TILT_UP', 'GOLDEN_HOUR', 'the facade in late afternoon light', 'satisfaction', 'Fokus di rumah yang tenang. Datang dan rasakan sendiri.'),
    ],
  },
  {
    id: 'MAKAN_MALAM', title: 'Meja Makan Keluarga', meaning: 'kebersamaan sederhana', clusters: ALL, personas: ['P1', 'P5'], funnels: ['TOFU', 'MOFU'],
    hookType: 'PENASARAN',
    shots: [
      S('INTERIOR_KITCHEN', 'LATERAL_TRACK', 'BRIGHT_INTERIOR', 'afternoon light falls on the teak dining table being set for the family', 'anticipation', 'Kapan terakhir semua anggota keluarga makan malam bersama?'),
      S('INTERIOR_LIVING', 'SLOW_DOLLY_IN', 'BRIGHT_INTERIOR', 'cushions are arranged in the living room as the light softens', 'warmth', 'Meja disiapkan, rumah mulai hangat.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'BLUE_HOUR', 'warm amber light glows from every window as dusk settles, a silhouette moves softly behind the sheer curtain', 'togetherness', 'Datang, bayangkan keluargamu berkumpul di sini.'),
    ],
  },
  {
    id: 'CUCU_BERKUNJUNG', title: 'Akhir Pekan Ramai', meaning: 'rumah tempat keluarga berkumpul', clusters: ALL, personas: ['P5'], funnels: ['TOFU', 'MOFU'],
    hookType: 'PERSONA',
    shots: [
      S('INTERIOR_LIVING', 'SLOW_DOLLY_IN', 'BRIGHT_INTERIOR', 'afternoon sun on the living room rug with small toys waiting', 'anticipation', 'Akhir pekan, cucu datang, dan rumah kembali ramai.'),
      S('GARAGE_ENTRY', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'a car rolls into the carport, family figures step out seen from behind', 'joy', 'Parkir lega, langsung disambut pelukan.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'BLUE_HOUR', 'children play softly on the quiet lane as the house lights come on', 'belonging', 'Rumah yang selalu siap untuk keluarga. Datang dan rasakan.'),
    ],
  },
  {
    id: 'PULANG_KAMPUNG', title: 'Pulang Kampung', meaning: 'orang tua aman, rumah siap saat pulang', clusters: ALL, personas: ['P4'], funnels: ['TOFU', 'MOFU'],
    hookType: 'PERSONA',
    shots: [
      S('AERIAL', 'AERIAL_DESCEND', 'GOLDEN_HOUR', 'descending toward the townhouse rows of the home town', 'nostalgia', 'Merantau jauh, tapi selalu kepikiran orang tua di rumah?'),
      S('GATE', 'POV_WALK', 'GOLDEN_HOUR', 'walking through the calm single gate toward home', 'reassurance', 'Orang tua tinggal di lingkungan yang terjaga.'),
      S('FACADE_HERO', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'the house waits with warm windows glowing at dusk', 'reassurance', 'Rumah yang tenang untuk orang tua. Lihat langsung suasananya.'),
    ],
  },
  {
    id: 'KUNCI_PERTAMA', title: 'Kunci Pertama', meaning: 'babak baru yang dinanti', clusters: ALL, personas: ['P1', 'P6'], funnels: ['MOFU', 'BOFU'],
    hookType: 'PENASARAN',
    shots: [
      S('DETAIL', 'MACRO_SLIDE', 'BRIGHT_INTERIOR', 'a hand places a new house key on the warm teak counter in daylight', 'anticipation', 'Bayangkan rasanya memegang kunci rumahmu sendiri.'),
      S('INTERIOR_LIVING', 'GIMBAL_WALK', 'BRIGHT_INTERIOR', 'the camera walks into the sunlit double-height living room for the first time', 'wonder', 'Pintu terbuka, dan semuanya terasa milikmu.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'the camera pulls back from the house glowing at golden hour', 'pride', 'Selamat datang di rumahmu. Datang dan rasakan sendiri.'),
    ],
  },
  {
    id: 'ARSITEKTUR_HERO', title: 'Garis dan Material', meaning: 'desain yang dibanggakan', clusters: ALL, personas: ['P2', 'P6'], funnels: ['TOFU'],
    hookType: 'KONTRAS',
    shots: [
      S('FACADE_HERO', 'TILT_UP', 'GOLDEN_HOUR', 'from charcoal stone cladding up to the teak soffit and roofline', 'admiration', 'Perhatikan garis atapnya, lalu rasakan hangat materialnya.'),
      S('GARAGE_ENTRY', 'SLOW_ORBIT', 'GOLDEN_HOUR', 'golden light grazes the teak soffit, the wooden door and the garage', 'admiration', 'Kayu jati, garis tegas, cahaya yang jatuh sempurna.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'BLUE_HOUR', 'the whole row lights up together at blue hour', 'pride', 'Rumah yang bangga ditinggali. Lihat sendiri detailnya.'),
    ],
  },
  {
    id: 'CAHAYA_MASUK', title: 'Rumah yang Bernapas', meaning: 'terang alami, hati lapang', clusters: ALL, personas: ['P3', 'P2'], funnels: ['TOFU'],
    hookType: 'PENASARAN',
    shots: [
      S('INTERIOR_LIVING', 'LOCKED_OFF', 'SOFT_MORNING', 'a beam of sunlight slowly moves across the floor and the sofa', 'serenity', 'Pernah tinggal di rumah yang gelap walau siang hari?'),
      S('INTERIOR_BEDROOM', 'SLOW_DOLLY_IN', 'BRIGHT_INTERIOR', 'toward the big slanted window full of daylight', 'openness', 'Jendela besar, hati lebih lapang.'),
      S('FACADE_HERO', 'TILT_UP', 'GOLDEN_HOUR', 'the facade and its tall slanted windows glowing in the afternoon sun', 'freshness', 'Terang alami setiap hari. Datang dan rasakan cahayanya.'),
    ],
  },
  {
    id: 'SEPEDA_PAGI', title: 'Akhir Pekan Dimulai di Depan Rumah', meaning: 'hidup aktif & tertata', clusters: ALL, personas: ['P1', 'P3'], funnels: ['TOFU'],
    hookType: 'POV',
    shots: [
      S('INTERIOR_KITCHEN', 'SLOW_DOLLY_IN', 'BRIGHT_INTERIOR', 'a child fills a water bottle on the teak counter, a small bicycle helmet beside it, seen from behind', 'anticipation', 'Minggu sore, si kecil sudah siap dengan sepedanya.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'a parent and child ride bicycles slowly down the quiet lane, seen from behind', 'freedom', 'Jalan depan rumah tenang, aman untuk mereka.'),
      S('GARAGE_ENTRY', 'PULL_BACK_REVEAL', 'BLUE_HOUR', 'two bicycles rest by the glowing garage as the windows light up', 'contentment', 'Pulang saat lampu menyala. Datang dan rasakan sendiri.'),
    ],
  },
  {
    id: 'GARASI_LAPANG', title: 'Ruang untuk Semua Kendaraan', meaning: 'lapang untuk keluarga besar', clusters: ALL, personas: ['P2'], funnels: ['MOFU'],
    hookType: 'PERTANYAAN',
    shots: [
      S('GARAGE_ENTRY', 'SLOW_DOLLY_IN', 'GOLDEN_HOUR', 'two cars parked inside the wide indoor garage bay', 'ease', 'Masih bingung parkir mobil kedua setiap pulang?'),
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'cars parked neatly in each carport along the wide quiet lane', 'pride', 'Lapang dari depan sampai dalam.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'BLUE_HOUR', 'both cars rest in the carport while the house glows warm at dusk', 'relief', 'Dua mobil, tetap lega. Lihat sendiri garasinya.'),
    ],
  },
  {
    id: 'SMART_LIVING', title: 'Rumah yang Mengerti', meaning: 'praktis tanpa kehilangan kehangatan', clusters: ALL, personas: ['P2', 'P3'], funnels: ['MOFU'],
    hookType: 'PENASARAN',
    shots: [
      S('GARAGE_ENTRY', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'hands full of shopping bags, seen from behind, the wooden door opens with one touch', 'ease', 'Tangan penuh belanjaan? Pintunya terbuka dengan satu sentuhan.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'BLUE_HOUR', 'the lane lights switch on by themselves along the quiet row', 'confidence', 'Gerbang terjaga, lampu menyala, semua terasa mudah.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'BLUE_HOUR', 'warm amber light glows from every window as dusk settles, a silhouette moves softly behind the sheer curtain', 'comfort', 'Praktis setiap hari, hangat setiap malam. Coba rasakan sendiri.'),
    ],
  },
  {
    id: 'SUNYI_DI_KOTA', title: 'Sunyi di Tengah Kota', meaning: 'ketenangan yang langka', clusters: ['Osaka', 'Tokyo'], personas: ['P3', 'P2'], funnels: ['TOFU'],
    hookType: 'KONTRAS',
    shots: [
      S('AERIAL', 'CRANE_UP', 'GOLDEN_HOUR', 'rising above the townhouse rows near the city corridor', 'perspective', 'Dekat pusat kota, tapi malamnya tetap sunyi.'),
      S('FACADE_HERO', 'SLOW_DOLLY_IN', 'GOLDEN_HOUR', 'the quiet house front glows at sunset, only leaves moving', 'calm', 'Begitu masuk, suara kota tertinggal di luar.'),
      S('GATE', 'LOCKED_OFF', 'BLUE_HOUR', 'the calm gate at dusk, lights on, the barrier lowered', 'peace', 'Sunyi yang jarang ada di kota. Datang dan rasakan.'),
    ],
  },
  {
    id: 'ANAK_MANDIRI', title: 'Langkah Mandiri Anak', meaning: 'anak mandiri yang tetap terlindungi', clusters: ALL, personas: ['P6'], funnels: ['TOFU', 'MOFU'],
    hookType: 'PERSONA',
    shots: [
      S('INTERIOR_BEDROOM', 'SLOW_DOLLY_IN', 'SOFT_MORNING', 'a study desk with books and a lamp by the window', 'focus', 'Anakmu mulai mandiri, tapi kamu tetap ingin dia aman.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'a young person walks to the front door, seen from behind', 'pride', 'Rumah pertama untuk masa depannya.'),
      S('GATE', 'LOCKED_OFF', 'NIGHT_AMBIENT', 'the lit security post at night', 'reassurance', 'Anak mandiri, orang tua tetap tenang. Rasakan sendiri.'),
    ],
  },
  {
    id: 'TERAS_KOPI', title: 'Kopi Sore di Teras', meaning: 'ritme hidup yang pelan', clusters: ALL, personas: ['P5', 'P3'], funnels: ['TOFU'],
    hookType: 'POV',
    shots: [
      S('TERRACE', 'LOCKED_OFF', 'GOLDEN_HOUR', 'a cup of coffee on a teak bench by the carport', 'stillness', 'Kapan terakhir kamu menikmati kopi sore tanpa terburu-buru?'),
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'the quiet tree-lined lane in warm light', 'peace', 'Lingkungan yang tenang untuk melambat.'),
      S('FACADE_HERO', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'warm amber light glows from every window as dusk settles, a silhouette moves softly behind the sheer curtain', 'contentment', 'Sore yang pelan, setiap hari. Datang dan rasakan sendiri.'),
    ],
  },
  {
    id: 'DUA_LANTAI', title: 'Dua Lantai, Dua Dunia', meaning: 'kebersamaan dan istirahat seimbang', clusters: ALL, personas: ['P1', 'P5'], funnels: ['MOFU'],
    hookType: 'KONTRAS',
    shots: [
      S('INTERIOR_LIVING', 'TILT_UP', 'BRIGHT_INTERIOR', 'from the living room up the warm teak staircase', 'curiosity', 'Satu rumah, dua suasana. Ini lantai untuk kebersamaan.'),
      S('INTERIOR_BEDROOM', 'SLOW_DOLLY_IN', 'BRIGHT_INTERIOR', 'the quiet upstairs bedroom', 'rest', 'Lantai atas untuk istirahat yang utuh.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'the whole two-storey facade', 'balance', 'Dua suasana dalam satu rumah. Datang dan lihat sendiri.'),
    ],
  },
  {
    id: 'KUMPUL_LEBARAN', title: 'Saat Semua Pulang', meaning: 'rumah cukup untuk semua', clusters: ALL, personas: ['P5', 'P4'], funnels: ['TOFU'],
    hookType: 'PERTANYAAN',
    shots: [
      S('INTERIOR_LIVING', 'SLOW_DOLLY_IN', 'BRIGHT_INTERIOR', 'the bright double-height living room fills with family, seen from behind', 'togetherness', 'Lebaran nanti, semua keluarga berkumpul di ruang yang lega.'),
      S('GARAGE_ENTRY', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'visiting family cars park easily in front of the house at sunset', 'relief', 'Tamu datang, parkir pun tanpa bingung.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'BLUE_HOUR', 'the lane glows at blue hour as guests stroll home', 'warmth', 'Rumah yang jadi tempat pulang keluarga. Rasakan sendiri.'),
    ],
  },
  {
    id: 'LARI_PAGI', title: 'Pagi yang Sehat', meaning: 'hidup sehat di lingkungan rapi', clusters: ALL, personas: ['P3', 'P2'], funnels: ['TOFU'],
    hookType: 'POV',
    shots: [
      S('INTERIOR_BEDROOM', 'LOCKED_OFF', 'BRIGHT_INTERIOR', 'running shoes are laced by the bright window, the sheer curtain sways', 'motivation', 'Mau mulai olahraga, tapi malas keluar kawasan?'),
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'a runner jogs down the quiet lane at sunset, seen from behind', 'energy', 'Jalan lingkungan cukup untuk lari santai sore.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'BLUE_HOUR', 'the runner walks back toward the house glowing warm at blue hour', 'renewal', 'Lalu pulang ke rumah yang hangat. Coba rasakan sendiri.'),
    ],
  },
  {
    id: 'SILUET_SENJA', title: 'Langit Paling Indah', meaning: 'pemandangan yang ingin dinikmati setiap hari', clusters: ALL, personas: ['P2', 'P6'], funnels: ['TOFU'],
    hookType: 'TRANSFORMASI',
    shots: [
      S('STREET_ROW', 'LOCKED_OFF', 'GOLDEN_HOUR', 'the parallel rooflines silhouetted against a glowing sunset', 'awe', 'Coba lihat langit di atas atap ini setiap sore.'),
      S('FACADE_HERO', 'SLOW_DOLLY_IN', 'GOLDEN_HOUR', 'the facade backlit by the setting sun', 'warmth', 'Pulang tepat saat langit paling indah.'),
      S('GATE', 'CRANE_UP', 'BLUE_HOUR', 'rising above the cluster gate as the first lights of the rows turn on', 'contentment', 'Langit seperti ini, setiap sore. Datang dan lihat sendiri.'),
    ],
  },
  {
    id: 'MOMEN_PASANGAN', title: 'Rumah Pertama Berdua', meaning: 'merencanakan masa depan bersama', clusters: ALL, personas: ['P1'], funnels: ['TOFU', 'MOFU'],
    hookType: 'PERSONA',
    shots: [
      S('INTERIOR_LIVING', 'SLOW_DOLLY_IN', 'BRIGHT_INTERIOR', 'a young couple, seen from behind, arranges cushions in the sunlit living room', 'tenderness', 'Baru menikah dan masih menumpang? Bayangkan rumah pertama kalian.'),
      S('INTERIOR_BEDROOM', 'LOCKED_OFF', 'BRIGHT_INTERIOR', 'sunlight moves across the calm bedroom, the sheer curtain sways', 'intimacy', 'Menata ruang sendiri, dengan cara kalian.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'the couple walks toward the house at sunset, seen from behind', 'hope', 'Tempat semua mimpi kalian dimulai. Datang dan rasakan.'),
    ],
  },
  {
    id: 'SATU_TARIKAN', title: 'Dari Gerbang ke Sofa', meaning: 'pulang yang mulus tanpa hambatan', clusters: ALL, personas: ['P3', 'P2'], funnels: ['MOFU'],
    hookType: 'POV',
    shots: [
      S('GATE', 'POV_WALK', 'GOLDEN_HOUR', 'first-person arrival through the calm gate', 'ease', 'Dari gerbang sampai rumah, tanpa macet, tanpa ribet.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'tracking beside the viewer walking along the lane past identical facades', 'calm', 'Jalan teduh menuju rumah.'),
      S('GARAGE_ENTRY', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'the car glides into the glowing garage, the wooden door lit warm', 'relief', 'Akhirnya, waktu untuk diri sendiri. Datang dan rasakan.'),
    ],
  },
  {
    id: 'KOLAM_PAGI', title: 'Pagi di Tepi Kolam', meaning: 'keseharian yang lebih sehat', clusters: ['Nagoya'], personas: ['P5', 'P1', 'P3'], funnels: ['TOFU'],
    hookType: 'POV',
    shots: [
      S('CLUBHOUSE', 'LOCKED_OFF', 'SOFT_MORNING', 'soft morning light on the calm clubhouse, leaves moving gently in the breeze', 'serenity', 'Bayangkan hari dimulai dengan suasana sehening ini.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'a resident with a towel over the shoulder walks home along the lane at sunset, seen from behind', 'vitality', 'Olahraga tanpa harus keluar kawasan.'),
      S('FACADE_HERO', 'CRANE_UP', 'BLUE_HOUR', 'rising along the facade as warm windows glow at blue hour', 'contentment', 'Hari yang lebih sehat, dekat rumah. Datang dan rasakan.'),
    ],
  },
  {
    id: 'MINI_GOLF', title: 'Santai Sejenak', meaning: 'fasilitas yang menyatu dengan rumah', clusters: ['Nagoya'], personas: ['P2', 'P5'], funnels: ['MOFU'],
    hookType: 'PERTANYAAN',
    shots: [
      S('CLUBHOUSE', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'a golf ball rolls slowly across the mini golf green into the hole', 'playfulness', 'Santai sejenak, cukup jalan kaki dari rumah.'),
      S('STREET_ROW', 'GIMBAL_WALK', 'GOLDEN_HOUR', 'residents stroll back along the tree-lined lane, seen from behind', 'exclusivity', 'Ruang bersama yang terasa eksklusif.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'the nearby townhouse facade in warm light', 'belonging', 'Fasilitas yang menyatu dengan rumah. Datang dan coba sendiri.'),
    ],
  },
  {
    id: 'MALAM_JENDELA', title: 'Kemewahan yang Sunyi', meaning: 'malam tenang adalah kemewahan', clusters: ALL, personas: ['P3', 'P1', 'P2'], funnels: ['TOFU'],
    hookType: 'KONTRAS',
    shots: [
      S('STREET_ROW', 'LATERAL_TRACK', 'BLUE_HOUR', 'windows light up one by one along the quiet row at dusk', 'wonder', 'Kemewahan sesungguhnya adalah malam yang benar-benar sunyi.'),
      S('FACADE_HERO', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'warm amber light glows from every window as dusk settles, a silhouette moves softly behind the sheer curtain', 'calm', 'Lampu menyala satu per satu, jalan tetap hening.'),
      S('GATE', 'LOCKED_OFF', 'NIGHT_AMBIENT', 'the calm gate glows softly through the night', 'peace', 'Malam yang selalu menunggumu pulang. Rasakan sendiri sunyinya.'),
    ],
  },
  {
    id: 'PERAYAAN_KECIL', title: 'Perayaan Kecil', meaning: 'kenangan tumbuh bersama rumah', clusters: ALL, personas: ['P1'], funnels: ['TOFU'],
    hookType: 'PENASARAN',
    shots: [
      S('INTERIOR_LIVING', 'SLOW_DOLLY_IN', 'BRIGHT_INTERIOR', 'pastel balloons float in the bright living room before a small party', 'joy', 'Ulang tahun anak berikutnya, rayakan di ruang yang lega.'),
      S('INTERIOR_KITCHEN', 'LATERAL_TRACK', 'BRIGHT_INTERIOR', 'a birthday cake waits on the teak dining table in soft light', 'warmth', 'Meja penuh tawa, dapur tetap rapi.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'BLUE_HOUR', 'warm amber light glows from every window as dusk settles, a silhouette moves softly behind the sheer curtain', 'nostalgia', 'Kenangan yang tumbuh bersama rumah. Datang dan bayangkan.'),
    ],
  },
  {
    id: 'TANAH_LEGA', title: 'Ruang yang Membebaskan', meaning: 'leluasa menata hidup', clusters: ['Osaka', 'Tokyo'], personas: ['P2', 'P5'], funnels: ['MOFU'],
    hookType: 'KONTRAS',
    shots: [
      S('AERIAL', 'AERIAL_DESCEND', 'GOLDEN_HOUR', 'descending toward the generous plots of the townhouse rows', 'freedom', 'Bosan rumah yang mepet kiri kanan?'),
      S('FACADE_HERO', 'TILT_UP', 'GOLDEN_HOUR', 'the wide facade from a low angle', 'confidence', 'Lebih leluasa menata hidup.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'BLUE_HOUR', 'the wide lane and roomy fronts glow at dusk', 'spaciousness', 'Lapang untuk sekarang dan nanti. Lihat sendiri luasnya.'),
    ],
  },
  {
    id: 'MUSIM_LIBUR', title: 'Libur Tanpa ke Mana-mana', meaning: 'rumah yang sudah terasa liburan', clusters: ['Nagoya'], personas: ['P1', 'P6'], funnels: ['TOFU'],
    hookType: 'PERTANYAAN',
    shots: [
      S('CLUBHOUSE', 'SLOW_DOLLY_IN', 'GOLDEN_HOUR', 'children’s splashes in the clubhouse pool, seen from a distance', 'joy', 'Libur sekolah tanpa harus pergi ke mana-mana.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'the lane with bicycles parked by the carports', 'freedom', 'Main di luar tanpa rasa cemas.'),
      S('FACADE_HERO', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'warm amber light glows from every window as dusk settles, a silhouette moves softly behind the sheer curtain', 'contentment', 'Libur yang dekat, setiap hari. Datang dan rasakan sendiri.'),
    ],
  },
  {
    id: 'UNDANGAN_SENJA', title: 'Undangan Melihat Langsung', meaning: 'saatnya merasakan sendiri', clusters: ALL, personas: ['P1', 'P2', 'P3'], funnels: ['BOFU'],
    hookType: 'PERTANYAAN',
    shots: [
      S('INTERIOR_LIVING', 'GIMBAL_WALK', 'BRIGHT_INTERIOR', 'the front door opens into the sunlit double-height living room', 'invitation', 'Pintunya sudah terbuka. Tinggal kamu datang melihatnya.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'the camera pulls back from the open door to the whole house at golden hour', 'longing', 'Ruangnya lapang, cahayanya hangat.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'BLUE_HOUR', 'the row lights up warmly at blue hour', 'anticipation', 'Mungkin ini saatnya melihatnya langsung, sore ini.'),
    ],
  },
  {
    id: 'BAYANGKAN_DI_SINI', title: 'Bayangkan di Sini', meaning: 'rumah yang sudah terasa milik sendiri', clusters: ALL, personas: ['P1', 'P6', 'P2'], funnels: ['BOFU'],
    hookType: 'PERSONA',
    shots: [
      S('DETAIL', 'MACRO_SLIDE', 'BRIGHT_INTERIOR', 'a hand slides along the warm teak entrance panel in daylight', 'ownership', 'Bayangkan namamu tertulis di pintu ini.'),
      S('INTERIOR_LIVING', 'CRANE_UP', 'BRIGHT_INTERIOR', 'the camera rises through the sunlit double-height living room', 'wonder', 'Setiap sudut menunggu ceritamu.'),
      S('GARAGE_ENTRY', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'the house front glows at golden hour, the wooden door warmly lit', 'belonging', 'Mungkin di sinilah cerita barumu dimulai. Datang dan rasakan.'),
    ],
  },
  {
    id: 'SURVEI_SORE', title: 'Sore untuk Datang Melihat', meaning: 'kunjungan yang meyakinkan', clusters: ALL, personas: ['P2', 'P3', 'P4'], funnels: ['BOFU'],
    hookType: 'POV',
    shots: [
      S('GATE', 'POV_WALK', 'GOLDEN_HOUR', 'first-person arrival through the calm cluster gate', 'curiosity', 'Sore ini, coba datang dan rasakan sendiri suasananya.'),
      S('FACADE_HERO', 'TILT_UP', 'GOLDEN_HOUR', 'stopping in front of the townhouse facade', 'admiration', 'Lihat sendiri garis dan materialnya dari dekat.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'BLUE_HOUR', 'the whole row lights up warmly as dusk falls', 'longing', 'Lalu bayangkan pulang ke sini setiap sore.'),
    ],
  },
  {
    id: 'KELUARGA_MEMILIH', title: 'Keputusan Bersama', meaning: 'memilih rumah adalah memilih masa depan', clusters: ALL, personas: ['P1', 'P5'], funnels: ['BOFU'],
    hookType: 'PERSONA',
    shots: [
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'a family walks along the lane together, seen from behind', 'hope', 'Sedang memilih rumah untuk keluarga? Mulai dari jalan ini.'),
      S('GARAGE_ENTRY', 'LOCKED_OFF', 'GOLDEN_HOUR', 'the family pauses at the entrance door, seen from behind', 'certainty', 'Ada yang langsung terasa pas sejak pertama.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'BLUE_HOUR', 'warm amber light glows from every window as dusk settles, a silhouette moves softly behind the sheer curtain', 'belonging', 'Tempat cerita keluargamu tinggal. Datang dan lihat langsung.'),
    ],
  },
  {
    id: 'MALAM_MILIKMU', title: 'Lampu yang Kamu Nyalakan', meaning: 'rumah yang hidup karena penghuninya', clusters: ALL, personas: ['P2', 'P3', 'P1'], funnels: ['BOFU'],
    hookType: 'TRANSFORMASI',
    shots: [
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'the lane glows at sunset as the first lights come on', 'anticipation', 'Bayangkan setiap malam lampu ini kamu yang menyalakan.'),
      S('GARAGE_ENTRY', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'the garage light switches on, warm light spilling onto the carport', 'ownership', 'Garasi menyala, rumah menyambut.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'BLUE_HOUR', 'warm amber light glows from every window as dusk settles, a silhouette moves softly behind the sheer curtain', 'peace', 'Tenang, terjaga, dan siap kamu tempati. Datang lihat langsung.'),
    ],
  },
  {
    id: 'BEKAL_MASA_DEPAN', title: 'Bekal Masa Depan', meaning: 'anak mandiri yang tetap terlindungi', clusters: ALL, personas: ['P6', 'P2'], funnels: ['BOFU'],
    hookType: 'PERSONA',
    shots: [
      S('INTERIOR_BEDROOM', 'LOCKED_OFF', 'SOFT_MORNING', 'morning light on a tidy study desk by the window', 'hope', 'Menyiapkan masa depan anak? Mulai dari ruang belajarnya.'),
      S('GATE', 'SLOW_DOLLY_IN', 'GOLDEN_HOUR', 'the calm guarded single gate in warm late afternoon light', 'assurance', 'Lingkungan satu gerbang yang ikut menjaganya.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'a young person walks to the front door, seen from behind', 'pride', 'Bekal terbaik untuk mereka. Datang dan lihat sendiri.'),
    ],
  },
  {
    id: 'PULANG_KE_SINI', title: 'Pulang ke Sini', meaning: 'hari yang benar-benar selesai', clusters: ALL, personas: ['P3', 'P2'], funnels: ['BOFU'],
    hookType: 'PERTANYAAN',
    shots: [
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'someone walks home slowly along the sunset lane, seen from behind', 'relief', 'Kapan terakhir kamu pulang tanpa terburu-buru?'),
      S('GARAGE_ENTRY', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'the garage and doorway glow warm as dusk deepens', 'welcome', 'Langkah melambat, rumah sudah menyala.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'BLUE_HOUR', 'warm amber light glows from every window as dusk settles, a silhouette moves softly behind the sheer curtain', 'belonging', 'Mungkin sudah waktunya kamu pulang ke sini.'),
    ],
  },
  {
    id: 'AKHIR_PEKAN_DEKAT', title: 'Akhir Pekan yang Dekat', meaning: 'fasilitas yang menyatu dengan rumah', clusters: ['Nagoya'], personas: ['P1', 'P5', 'P2'], funnels: ['BOFU'],
    hookType: 'POV',
    shots: [
      S('CLUBHOUSE', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'golden light over the clubhouse pool and garden', 'leisure', 'Akhir pekan keluarga cukup di sini, tanpa perjalanan jauh.'),
      S('FACADE_HERO', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'the townhouse facade glowing at dusk', 'pride', 'Pulang hanya beberapa langkah dari tempat santai.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'BLUE_HOUR', 'families stroll the glowing lane back from the clubhouse, seen from behind', 'contentment', 'Datang akhir pekan ini, rasakan sendiri suasananya.'),
    ],
  },
  {
    id: 'LEGA_DI_KORIDOR', title: 'Lega di Koridor Kota', meaning: 'ruang leluasa tanpa jauh dari kota', clusters: ['Osaka', 'Tokyo'], personas: ['P2', 'P5', 'P4'], funnels: ['BOFU'],
    hookType: 'KONTRAS',
    shots: [
      S('AERIAL', 'AERIAL_DESCEND', 'GOLDEN_HOUR', 'descending toward the generous plots along the city corridor', 'clarity', 'Cari lahan lega tanpa harus jauh dari kota?'),
      S('FACADE_HERO', 'TILT_UP', 'GOLDEN_HOUR', 'the wide facade from a low angle', 'confidence', 'Rumah yang tegap dengan ruang yang leluasa.'),
      S('GATE', 'LOCKED_OFF', 'BLUE_HOUR', 'the calm gate at dusk welcomes the evening, lights on', 'invitation', 'Lihat langsung, lalu rasakan sendiri bedanya.'),
    ],
  },
];

export const FORMAT_IDS = VIDEO_FORMATS.map((f) => f.id);
