// Perpustakaan format Reels harian (soft selling). Setiap format = cerita kecil dengan makna terselubung,
// 2-4 shot (8 dtk) yang masing-masing punya komposisi, SATU gerak kamera, resep cahaya, aksi, emosi, dan narasi.
// Aturan isi: narasi <= 15 kata, tanpa harga/promo; orang hanya dari belakang/siluet; clubhouse & kolam hanya Nagoya.
import type { PersonaCode } from '../../src/lib/kb/playbook-v1-2-knowledge';
import type { Cluster } from './bible';
import type { FrameId, LightId, MoveId } from './cinematography';

export type Funnel = 'TOFU' | 'MOFU' | 'BOFU';

export interface ShotSpec {
  frame: FrameId;
  move: MoveId;
  light: LightId;
  /** Aksi/subjek dalam bahasa Inggris untuk prompt Flow. */
  action: string;
  /** Emosi yang ingin dirasakan penonton (EN, singkat). */
  emotion: string;
  /** Narasi Omni (ID, <= 15 kata) — benih; boleh dipoles LLM dengan batas yang sama. */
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
  shots: ShotSpec[];
}

const S = (frame: FrameId, move: MoveId, light: LightId, action: string, emotion: string, vo: string): ShotSpec => ({ frame, move, light, action, emotion, vo });
const ALL: 'ALL' = 'ALL';

export const VIDEO_FORMATS: VideoFormat[] = [
  {
    id: 'POV_PULANG', title: 'POV Pulang Kerja', meaning: 'setiap hari ada tempat yang menyambut', clusters: ALL, personas: ['P1', 'P2', 'P3'], funnels: ['TOFU', 'MOFU'],
    shots: [
      S('GATE', 'POV_WALK', 'BLUE_HOUR', 'the viewer arrives at the cluster gate, the barrier lifts calmly', 'relief', 'Setiap hari ada yang menunggu kepulanganmu.'),
      S('GARAGE_ENTRY', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'a car rolls slowly into the warm-lit indoor garage', 'ease', 'Tanpa kehujanan, tanpa terburu-buru.'),
      S('INTERIOR_LIVING', 'GIMBAL_WALK', 'WARM_EVENING', 'the door opens to the warm living room, keys placed gently on the teak console', 'comfort', 'Di sinilah hari benar-benar selesai.'),
    ],
  },
  {
    id: 'PAGI_PERTAMA', title: 'Pagi Pertama', meaning: 'awal baru yang terasa ringan', clusters: ALL, personas: ['P1', 'P3', 'P6'], funnels: ['TOFU'],
    shots: [
      S('INTERIOR_BEDROOM', 'LOCKED_OFF', 'SOFT_MORNING', 'morning sunlight slowly fills the bedroom through the slanted window, the sheer curtain sways', 'hope', 'Pagi pertama yang terasa berbeda.'),
      S('INTERIOR_KITCHEN', 'LATERAL_TRACK', 'SOFT_MORNING', 'steam rises from a coffee cup on the teak table in a beam of light', 'calm', 'Ruang yang tenang membuat hari lebih ringan.'),
      S('FACADE_HERO', 'TILT_UP', 'SOFT_MORNING', 'the fresh facade glows in the morning light', 'pride', 'Awal yang baru, di rumah sendiri.'),
    ],
  },
  {
    id: 'GOLDEN_KE_BLUE', title: 'Dari Senja ke Malam', meaning: 'rumah yang hidup saat lampu menyala', clusters: ALL, personas: ['P2', 'P5', 'P3'], funnels: ['TOFU', 'MOFU'],
    shots: [
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'golden light washes across the row of identical townhouses', 'warmth', 'Sore selalu punya cara pulang yang indah.'),
      S('FACADE_HERO', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'the windows turn warm amber one by one as dusk falls', 'wonder', 'Saat lampu menyala, rumah terasa hidup.'),
      S('STREET_ROW', 'CRANE_UP', 'NIGHT_AMBIENT', 'the quiet lane under warm street lamps, every window glowing', 'safety', 'Tenang, terjaga, dan milik keluarga sendiri.'),
    ],
  },
  {
    id: 'DETAIL_SENSORIK', title: 'Detail yang Terasa', meaning: 'kualitas yang bisa dirasakan', clusters: ALL, personas: ['P2', 'P3', 'P6'], funnels: ['MOFU'],
    shots: [
      S('DETAIL', 'MACRO_SLIDE', 'GOLDEN_HOUR', 'fingertips glide slowly over the warm teak louvers casting stripes of light', 'tactile delight', 'Detail kecil yang membuat betah.'),
      S('DETAIL', 'LOCKED_OFF', 'WARM_EVENING', 'a hand touches the smart door lock, it glows softly and the door clicks open', 'ease', 'Satu sentuhan, rumah menyambutmu.'),
      S('INTERIOR_LIVING', 'SLOW_DOLLY_IN', 'WARM_EVENING', 'warm light reveals the calm living room', 'belonging', 'Dibuat untuk dirasakan, bukan sekadar dilihat.'),
    ],
  },
  {
    id: 'ANAK_BERSEPEDA', title: 'Jalan Depan yang Aman', meaning: 'anak tumbuh di lingkungan aman', clusters: ALL, personas: ['P1', 'P6'], funnels: ['TOFU', 'MOFU'],
    shots: [
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'a child rides a bicycle along the quiet lane, seen from behind', 'freedom', 'Jalan depan rumah yang aman untuk tumbuh.'),
      S('INTERIOR_LIVING', 'LOCKED_OFF', 'BRIGHT_INTERIOR', 'small shoes by the door and toys on the rug, afternoon light', 'tenderness', 'Ruang untuk cerita-cerita kecil setiap hari.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'a parent and child walk hand in hand to the front door, seen from behind', 'love', 'Rumah tempat mereka selalu ingin pulang.'),
    ],
  },
  {
    id: 'SORE_CLUBHOUSE', title: 'Sore di Clubhouse', meaning: 'akhir pekan tidak perlu jauh', clusters: ['Nagoya'], personas: ['P1', 'P5', 'P2'], funnels: ['TOFU', 'MOFU'],
    shots: [
      S('CLUBHOUSE', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'the clubhouse pool water ripples beside empty sun loungers', 'leisure', 'Akhir pekan tidak perlu pergi jauh.'),
      S('CLUBHOUSE', 'SLOW_DOLLY_IN', 'GOLDEN_HOUR', 'a family relaxes by the pool, silhouettes seen from behind', 'joy', 'Cukup beberapa langkah dari rumah.'),
      S('STREET_ROW', 'CRANE_UP', 'BLUE_HOUR', 'rising over the townhouse rows next to the clubhouse', 'contentment', 'Tempat santai yang jadi bagian keseharian.'),
    ],
  },
  {
    id: 'REVEAL_KORIDOR', title: 'Dekat Kota, Tenang di Dalam', meaning: 'lokasi memudahkan hidup', clusters: ['Osaka', 'Tokyo'], personas: ['P2', 'P4', 'P3'], funnels: ['TOFU', 'MOFU'],
    shots: [
      S('AERIAL', 'AERIAL_DESCEND', 'GOLDEN_HOUR', 'aerial reveal of the townhouse rows along the main city corridor', 'clarity', 'Dekat pusat kota, tetap tenang di dalam.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'the quiet inner lane lined with identical townhouses', 'calm', 'Semua yang penting terasa dekat.'),
      S('FACADE_HERO', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'one facade glowing warmly at dusk', 'confidence', 'Lokasi yang memudahkan setiap rencana.'),
    ],
  },
  {
    id: 'MALAM_TENANG', title: 'Malam yang Tenang', meaning: 'rasa aman sepanjang malam', clusters: ALL, personas: ['P5', 'P4', 'P1'], funnels: ['MOFU'],
    shots: [
      S('GATE', 'LOCKED_OFF', 'NIGHT_AMBIENT', 'the calm lit security post at the single cluster gate', 'security', 'Malam yang tenang dimulai dari rasa aman.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'NIGHT_AMBIENT', 'the empty lit lane, warm glowing windows', 'peace', 'Lingkungan yang terjaga sepanjang malam.'),
      S('INTERIOR_BEDROOM', 'LOCKED_OFF', 'WARM_EVENING', 'a warm bedside lamp beside a neatly made bed', 'rest', 'Tidur nyenyak tanpa rasa khawatir.'),
    ],
  },
  {
    id: 'HUJAN_SORE', title: 'Hujan Sore', meaning: 'nyaman apa pun cuacanya', clusters: ALL, personas: ['P3', 'P5', 'P1'], funnels: ['TOFU'],
    shots: [
      S('FACADE_HERO', 'LOCKED_OFF', 'RAIN_OVERCAST', 'rain falls softly past the teak louvers and the deep roof overhang', 'coziness', 'Hujan sore justru jadi waktu favorit.'),
      S('GARAGE_ENTRY', 'SLOW_DOLLY_IN', 'RAIN_OVERCAST', 'the car rests dry inside the indoor garage while rain falls outside', 'relief', 'Masuk rumah tanpa basah kuyup.'),
      S('INTERIOR_LIVING', 'LOCKED_OFF', 'WARM_EVENING', 'steam from a cup of tea, raindrops on the big window', 'warmth', 'Hangat di dalam, apa pun cuaca di luar.'),
    ],
  },
  {
    id: 'KONTRAS_HALUS', title: 'Ruang yang Akhirnya Cukup', meaning: 'dari sempit ke lapang', clusters: ALL, personas: ['P1', 'P4'], funnels: ['TOFU'],
    shots: [
      S('DETAIL', 'LOCKED_OFF', 'WARM_EVENING', 'a stack of plain moving boxes in soft dim light, a hand rests on top', 'longing', 'Pernah merasa ruang terlalu sempit untuk mimpi?'),
      S('INTERIOR_LIVING', 'GIMBAL_WALK', 'BRIGHT_INTERIOR', 'moving into the spacious bright living room', 'release', 'Bayangkan ruang yang akhirnya cukup.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'the full facade revealed in golden light', 'hope', 'Langkah besar itu bisa dimulai dari sini.'),
    ],
  },
  {
    id: 'RUANG_KERJA', title: 'Kerja dari Rumah', meaning: 'produktif tanpa kehilangan ketenangan', clusters: ALL, personas: ['P2', 'P3'], funnels: ['MOFU'],
    shots: [
      S('INTERIOR_BEDROOM', 'SLOW_DOLLY_IN', 'SOFT_MORNING', 'a tidy study desk by the slanted window with a laptop and a plant', 'focus', 'Ruang kerja dengan cahaya yang menyemangati.'),
      S('DETAIL', 'MACRO_SLIDE', 'SOFT_MORNING', 'a coffee cup and an open notebook on teak wood', 'clarity', 'Fokus lebih mudah saat rumah tenang.'),
      S('FACADE_HERO', 'TILT_UP', 'GOLDEN_HOUR', 'the facade in late afternoon light', 'satisfaction', 'Kerja dari rumah terasa lebih bermakna.'),
    ],
  },
  {
    id: 'MAKAN_MALAM', title: 'Meja Makan Keluarga', meaning: 'kebersamaan sederhana', clusters: ALL, personas: ['P1', 'P5'], funnels: ['TOFU', 'MOFU'],
    shots: [
      S('INTERIOR_KITCHEN', 'LATERAL_TRACK', 'WARM_EVENING', 'hands pass a steaming bowl across a set dinner table', 'togetherness', 'Meja makan yang selalu ramai cerita.'),
      S('INTERIOR_LIVING', 'LOCKED_OFF', 'WARM_EVENING', 'family silhouettes laughing on the sofa, seen from behind', 'joy', 'Momen sederhana yang paling diingat.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'BLUE_HOUR', 'the warm windows glowing from the lane at dusk', 'warmth', 'Kehangatan yang terlihat dari luar.'),
    ],
  },
  {
    id: 'CUCU_BERKUNJUNG', title: 'Akhir Pekan Ramai', meaning: 'rumah tempat keluarga berkumpul', clusters: ALL, personas: ['P5'], funnels: ['TOFU', 'MOFU'],
    shots: [
      S('GARAGE_ENTRY', 'LOCKED_OFF', 'GOLDEN_HOUR', 'a car arrives and small children step out running to the door, seen from behind', 'delight', 'Akhir pekan, rumah kembali ramai.'),
      S('INTERIOR_LIVING', 'GIMBAL_WALK', 'BRIGHT_INTERIOR', 'a comfortable armchair and a child’s drawing on the table', 'tenderness', 'Lantai bawah yang nyaman untuk semua.'),
      S('STREET_ROW', 'CRANE_UP', 'GOLDEN_HOUR', 'rising over the quiet lane at sunset', 'contentment', 'Rumah yang membuat keluarga betah berkumpul.'),
    ],
  },
  {
    id: 'PULANG_KAMPUNG', title: 'Pulang Kampung', meaning: 'orang tua aman, rumah siap saat pulang', clusters: ALL, personas: ['P4'], funnels: ['TOFU', 'MOFU'],
    shots: [
      S('AERIAL', 'AERIAL_DESCEND', 'GOLDEN_HOUR', 'descending toward the townhouse rows of the home town', 'nostalgia', 'Sejauh apa pun merantau, pulang tetap ke sini.'),
      S('GATE', 'POV_WALK', 'GOLDEN_HOUR', 'walking through the calm single gate toward home', 'reassurance', 'Orang tua tinggal di lingkungan yang terjaga.'),
      S('INTERIOR_LIVING', 'SLOW_DOLLY_IN', 'WARM_EVENING', 'the living room waiting with warm lamps on', 'peace of mind', 'Tenang di perantauan, rumah sudah siap.'),
    ],
  },
  {
    id: 'KUNCI_PERTAMA', title: 'Kunci Pertama', meaning: 'babak baru yang dinanti', clusters: ALL, personas: ['P1', 'P6'], funnels: ['MOFU', 'BOFU'],
    shots: [
      S('DETAIL', 'MACRO_SLIDE', 'GOLDEN_HOUR', 'a hand gently receives a set of house keys without any logo', 'anticipation', 'Ada rasa yang tak tergantikan dari kunci pertama.'),
      S('GARAGE_ENTRY', 'SLOW_DOLLY_IN', 'GOLDEN_HOUR', 'the wood-and-glass front door opens slowly', 'excitement', 'Pintu yang membuka babak baru.'),
      S('INTERIOR_LIVING', 'PULL_BACK_REVEAL', 'BRIGHT_INTERIOR', 'the empty bright living room ready to be lived in', 'joy', 'Selamat datang di rumahmu sendiri.'),
    ],
  },
  {
    id: 'ARSITEKTUR_HERO', title: 'Garis dan Material', meaning: 'desain yang dibanggakan', clusters: ALL, personas: ['P2', 'P6'], funnels: ['TOFU'],
    shots: [
      S('FACADE_HERO', 'TILT_UP', 'GOLDEN_HOUR', 'from charcoal stone cladding up to the teak soffit and roofline', 'admiration', 'Garis yang tegas, material yang hangat.'),
      S('DETAIL', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'shadow stripes of the teak louvers moving across ivory stucco', 'calm', 'Japandi yang tenang dan tidak lekang waktu.'),
      S('STREET_ROW', 'SLOW_ORBIT', 'BLUE_HOUR', 'the row of identical facades glowing at twilight', 'pride', 'Rumah yang bangga untuk ditinggali.'),
    ],
  },
  {
    id: 'CAHAYA_MASUK', title: 'Rumah yang Bernapas', meaning: 'terang alami, hati lapang', clusters: ALL, personas: ['P3', 'P2'], funnels: ['TOFU'],
    shots: [
      S('INTERIOR_LIVING', 'LOCKED_OFF', 'SOFT_MORNING', 'a beam of sunlight slowly moves across the floor and the sofa', 'serenity', 'Rumah yang bernapas bersama cahaya.'),
      S('INTERIOR_BEDROOM', 'SLOW_DOLLY_IN', 'BRIGHT_INTERIOR', 'toward the big slanted window full of daylight', 'openness', 'Jendela besar, hati lebih lapang.'),
      S('INTERIOR_KITCHEN', 'LATERAL_TRACK', 'BRIGHT_INTERIOR', 'the open kitchen bright with natural light', 'freshness', 'Terang alami sepanjang hari.'),
    ],
  },
  {
    id: 'SEPEDA_PAGI', title: 'Akhir Pekan Dimulai di Depan Rumah', meaning: 'hidup aktif & tertata', clusters: ALL, personas: ['P1', 'P3'], funnels: ['TOFU'],
    shots: [
      S('STREET_ROW', 'LATERAL_TRACK', 'SOFT_MORNING', 'a family cycles slowly along the lane, seen from behind', 'joy', 'Akhir pekan dimulai di depan rumah.'),
      S('GATE', 'LOCKED_OFF', 'SOFT_MORNING', 'the tidy single gate in soft morning light', 'order', 'Lingkungan satu gerbang yang tertata.'),
      S('INTERIOR_KITCHEN', 'LOCKED_OFF', 'SOFT_MORNING', 'breakfast set on the teak table, steam from the pan', 'warmth', 'Lalu sarapan bersama tanpa terburu-buru.'),
    ],
  },
  {
    id: 'GARASI_LAPANG', title: 'Ruang untuk Semua Kendaraan', meaning: 'lapang untuk keluarga besar', clusters: ALL, personas: ['P2'], funnels: ['MOFU'],
    shots: [
      S('GARAGE_ENTRY', 'SLOW_DOLLY_IN', 'GOLDEN_HOUR', 'two cars parked inside the wide indoor garage bay', 'ease', 'Ruang untuk semua kendaraan keluarga.'),
      S('FACADE_HERO', 'TILT_UP', 'GOLDEN_HOUR', 'the wide facade from a low angle', 'pride', 'Lapang dari depan sampai dalam.'),
      S('INTERIOR_LIVING', 'GIMBAL_WALK', 'BRIGHT_INTERIOR', 'walking through the spacious living room', 'comfort', 'Luas terasa, tetap hangat.'),
    ],
  },
  {
    id: 'SMART_LIVING', title: 'Rumah yang Mengerti', meaning: 'praktis tanpa kehilangan kehangatan', clusters: ALL, personas: ['P2', 'P3'], funnels: ['MOFU'],
    shots: [
      S('DETAIL', 'LOCKED_OFF', 'WARM_EVENING', 'a phone with a blank screen is held near the door and the smart lock glows', 'ease', 'Rumah yang mengerti caramu hidup.'),
      S('GATE', 'LOCKED_OFF', 'BLUE_HOUR', 'the barrier at the single gate lifts smoothly for a car', 'security', 'Akses yang rapi dan terjaga.'),
      S('INTERIOR_LIVING', 'SLOW_DOLLY_IN', 'WARM_EVENING', 'pendant lights warm the calm living room', 'comfort', 'Praktis tanpa kehilangan kehangatan.'),
    ],
  },
  {
    id: 'SUNYI_DI_KOTA', title: 'Sunyi di Tengah Kota', meaning: 'ketenangan yang langka', clusters: ['Osaka', 'Tokyo'], personas: ['P3', 'P2'], funnels: ['TOFU'],
    shots: [
      S('AERIAL', 'CRANE_UP', 'GOLDEN_HOUR', 'rising above the townhouse rows near the city corridor', 'perspective', 'Kota tetap dekat, bisingnya tertinggal.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'BLUE_HOUR', 'the quiet inner lane at twilight', 'calm', 'Pulang ke jalan yang tenang.'),
      S('INTERIOR_BEDROOM', 'LOCKED_OFF', 'NIGHT_AMBIENT', 'a dim calm bedroom with a soft city glow beyond the window', 'rest', 'Sunyi yang jarang ditemukan di kota.'),
    ],
  },
  {
    id: 'ANAK_MANDIRI', title: 'Langkah Mandiri Anak', meaning: 'anak mandiri yang tetap terlindungi', clusters: ALL, personas: ['P6'], funnels: ['TOFU', 'MOFU'],
    shots: [
      S('INTERIOR_BEDROOM', 'SLOW_DOLLY_IN', 'SOFT_MORNING', 'a study desk with books and a lamp by the window', 'focus', 'Tempat belajar mandiri dengan tenang.'),
      S('GATE', 'LOCKED_OFF', 'NIGHT_AMBIENT', 'the lit security post at night', 'reassurance', 'Orang tua pun bisa tidur tenang.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'a young person walks to the front door, seen from behind', 'pride', 'Rumah pertama untuk masa depannya.'),
    ],
  },
  {
    id: 'TERAS_KOPI', title: 'Kopi Sore di Teras', meaning: 'ritme hidup yang pelan', clusters: ALL, personas: ['P5', 'P3'], funnels: ['TOFU'],
    shots: [
      S('TERRACE', 'LOCKED_OFF', 'GOLDEN_HOUR', 'a cup of coffee on a teak bench by the carport', 'stillness', 'Sore yang pelan, secangkir kopi di teras.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'the quiet tree-lined lane in warm light', 'peace', 'Lingkungan yang tenang untuk melambat.'),
      S('INTERIOR_LIVING', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'lamps switch on inside the living room', 'contentment', 'Hari ditutup dengan tenang.'),
    ],
  },
  {
    id: 'DUA_LANTAI', title: 'Dua Lantai, Dua Dunia', meaning: 'kebersamaan dan istirahat seimbang', clusters: ALL, personas: ['P1', 'P5'], funnels: ['MOFU'],
    shots: [
      S('INTERIOR_LIVING', 'TILT_UP', 'BRIGHT_INTERIOR', 'from the living room up the warm teak staircase', 'curiosity', 'Lantai bawah untuk kebersamaan.'),
      S('INTERIOR_BEDROOM', 'SLOW_DOLLY_IN', 'SOFT_MORNING', 'the quiet upstairs bedroom', 'rest', 'Lantai atas untuk istirahat yang utuh.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'the whole two-storey facade', 'balance', 'Dua lantai, dua dunia yang seimbang.'),
    ],
  },
  {
    id: 'KUMPUL_LEBARAN', title: 'Saat Semua Pulang', meaning: 'rumah cukup untuk semua', clusters: ALL, personas: ['P5', 'P4'], funnels: ['TOFU'],
    shots: [
      S('INTERIOR_LIVING', 'GIMBAL_WALK', 'WARM_EVENING', 'shoes lined up at the door and a festive table, family seen from behind', 'belonging', 'Saat semua pulang, rumah cukup untuk semua.'),
      S('GARAGE_ENTRY', 'LOCKED_OFF', 'GOLDEN_HOUR', 'cars arriving calmly at the carport', 'welcome', 'Tamu datang tanpa bingung parkir.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'BLUE_HOUR', 'the glowing facade full of life', 'warmth', 'Rumah yang jadi tempat berkumpul.'),
    ],
  },
  {
    id: 'LARI_PAGI', title: 'Pagi yang Sehat', meaning: 'hidup sehat di lingkungan rapi', clusters: ALL, personas: ['P3', 'P2'], funnels: ['TOFU'],
    shots: [
      S('STREET_ROW', 'LATERAL_TRACK', 'SOFT_MORNING', 'a runner jogs along the quiet lane, seen from behind', 'energy', 'Pagi yang sehat dimulai dari lingkungan rapi.'),
      S('GATE', 'LOCKED_OFF', 'SOFT_MORNING', 'the calm gate at dawn', 'safety', 'Aman untuk bergerak sejak subuh.'),
      S('INTERIOR_KITCHEN', 'LOCKED_OFF', 'BRIGHT_INTERIOR', 'a glass of water and fresh fruit on the counter', 'freshness', 'Lalu kembali ke rumah yang segar.'),
    ],
  },
  {
    id: 'SILUET_SENJA', title: 'Langit Paling Indah', meaning: 'pemandangan yang ingin dinikmati setiap hari', clusters: ALL, personas: ['P2', 'P6'], funnels: ['TOFU'],
    shots: [
      S('STREET_ROW', 'LOCKED_OFF', 'GOLDEN_HOUR', 'the parallel rooflines silhouetted against a glowing sunset', 'awe', 'Ada langit yang ingin dinikmati setiap hari.'),
      S('FACADE_HERO', 'SLOW_DOLLY_IN', 'GOLDEN_HOUR', 'the facade backlit by the setting sun', 'warmth', 'Pulang tepat saat langit paling indah.'),
      S('AERIAL', 'CRANE_UP', 'BLUE_HOUR', 'rising above the rows as the first lights turn on', 'contentment', 'Lingkungan yang membuatmu betah lebih lama.'),
    ],
  },
  {
    id: 'MOMEN_PASANGAN', title: 'Rumah Pertama Berdua', meaning: 'merencanakan masa depan bersama', clusters: ALL, personas: ['P1'], funnels: ['TOFU', 'MOFU'],
    shots: [
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'a young couple walks hand in hand toward the door, seen from behind', 'romance', 'Rumah pertama selalu punya cerita sendiri.'),
      S('INTERIOR_LIVING', 'LOCKED_OFF', 'WARM_EVENING', 'two cups on the coffee table, the couple’s silhouettes on the sofa', 'intimacy', 'Merencanakan masa depan dari ruang ini.'),
      S('INTERIOR_BEDROOM', 'SLOW_DOLLY_IN', 'NIGHT_AMBIENT', 'a calm bedroom with a soft lamp', 'hope', 'Tempat semua mimpi dimulai.'),
    ],
  },
  {
    id: 'SATU_TARIKAN', title: 'Dari Gerbang ke Sofa', meaning: 'pulang yang mulus tanpa hambatan', clusters: ALL, personas: ['P3', 'P2'], funnels: ['MOFU'],
    shots: [
      S('GATE', 'POV_WALK', 'GOLDEN_HOUR', 'first-person arrival through the calm gate', 'ease', 'Gerbang terbuka, hari mulai melambat.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'tracking beside the viewer walking along the lane past identical facades', 'calm', 'Jalan pulang yang selalu tenang.'),
      S('GARAGE_ENTRY', 'SLOW_DOLLY_IN', 'BLUE_HOUR', 'slow approach to the warm-lit front door as it opens', 'anticipation', 'Pintu yang selalu menyambut.'),
      S('INTERIOR_LIVING', 'POV_WALK', 'WARM_EVENING', 'first-person entering the living room and sinking toward the sofa', 'relief', 'Akhirnya, waktu untuk diri sendiri.'),
    ],
  },
  {
    id: 'KOLAM_PAGI', title: 'Pagi di Tepi Kolam', meaning: 'keseharian yang lebih sehat', clusters: ['Nagoya'], personas: ['P5', 'P1', 'P3'], funnels: ['TOFU'],
    shots: [
      S('CLUBHOUSE', 'LOCKED_OFF', 'SOFT_MORNING', 'mist floats over the still clubhouse pool at sunrise', 'serenity', 'Pagi yang hening, dekat dari rumah.'),
      S('CLUBHOUSE', 'LATERAL_TRACK', 'SOFT_MORNING', 'a swimmer glides through the water in the distance', 'vitality', 'Olahraga tanpa harus keluar kawasan.'),
      S('STREET_ROW', 'CRANE_UP', 'SOFT_MORNING', 'rising over the townhouse rows in morning light', 'contentment', 'Keseharian yang lebih sehat dan tenang.'),
    ],
  },
  {
    id: 'MINI_GOLF', title: 'Santai Sejenak', meaning: 'fasilitas yang menyatu dengan rumah', clusters: ['Nagoya'], personas: ['P2', 'P5'], funnels: ['MOFU'],
    shots: [
      S('CLUBHOUSE', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'a golf ball rolls slowly across the mini golf green into the hole', 'playfulness', 'Santai sejenak, tanpa jauh dari rumah.'),
      S('CLUBHOUSE', 'LOCKED_OFF', 'GOLDEN_HOUR', 'calm lounge chairs and garden by the clubhouse', 'exclusivity', 'Ruang bersama yang terasa eksklusif.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'GOLDEN_HOUR', 'the nearby townhouse facade in warm light', 'belonging', 'Fasilitas yang menyatu dengan rumah.'),
    ],
  },
  {
    id: 'MALAM_JENDELA', title: 'Kemewahan yang Sunyi', meaning: 'malam tenang adalah kemewahan', clusters: ALL, personas: ['P3', 'P1', 'P2'], funnels: ['TOFU'],
    shots: [
      S('INTERIOR_BEDROOM', 'LOCKED_OFF', 'NIGHT_AMBIENT', 'a calm bedroom, curtains moving slightly, soft glow outside the window', 'rest', 'Malam yang tenang adalah kemewahan.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'NIGHT_AMBIENT', 'street lamps along the silent lane', 'safety', 'Lampu jalan, sunyi, dan rasa aman.'),
      S('FACADE_HERO', 'SLOW_DOLLY_IN', 'NIGHT_AMBIENT', 'the facade glowing warmly at night', 'belonging', 'Rumah yang selalu menunggumu pulang.'),
    ],
  },
  {
    id: 'PERAYAAN_KECIL', title: 'Perayaan Kecil', meaning: 'kenangan tumbuh bersama rumah', clusters: ALL, personas: ['P1'], funnels: ['TOFU'],
    shots: [
      S('INTERIOR_LIVING', 'LOCKED_OFF', 'WARM_EVENING', 'balloons and a cake with candles, children seen from behind', 'joy', 'Setiap perayaan butuh ruang yang cukup.'),
      S('INTERIOR_KITCHEN', 'LATERAL_TRACK', 'WARM_EVENING', 'the open kitchen prepared for a celebration', 'warmth', 'Dapur yang siap untuk momen istimewa.'),
      S('FACADE_HERO', 'PULL_BACK_REVEAL', 'BLUE_HOUR', 'the glowing facade at dusk', 'nostalgia', 'Kenangan yang tumbuh bersama rumah.'),
    ],
  },
  {
    id: 'TANAH_LEGA', title: 'Ruang yang Membebaskan', meaning: 'leluasa menata hidup', clusters: ['Osaka', 'Tokyo'], personas: ['P2', 'P5'], funnels: ['MOFU'],
    shots: [
      S('AERIAL', 'AERIAL_DESCEND', 'GOLDEN_HOUR', 'descending toward the generous plots of the townhouse rows', 'freedom', 'Ruang yang lega memberi kebebasan.'),
      S('FACADE_HERO', 'TILT_UP', 'GOLDEN_HOUR', 'the wide facade from a low angle', 'confidence', 'Lebih leluasa menata hidup.'),
      S('INTERIOR_LIVING', 'GIMBAL_WALK', 'BRIGHT_INTERIOR', 'walking through the open living space', 'openness', 'Lapang untuk sekarang dan nanti.'),
    ],
  },
  {
    id: 'MUSIM_LIBUR', title: 'Libur Tanpa ke Mana-mana', meaning: 'rumah yang sudah terasa liburan', clusters: ['Nagoya'], personas: ['P1', 'P6'], funnels: ['TOFU'],
    shots: [
      S('CLUBHOUSE', 'SLOW_DOLLY_IN', 'GOLDEN_HOUR', 'children’s splashes in the clubhouse pool, seen from a distance', 'joy', 'Liburan terasa dekat setiap hari.'),
      S('STREET_ROW', 'LATERAL_TRACK', 'GOLDEN_HOUR', 'the lane with bicycles parked by the carports', 'freedom', 'Main di luar tanpa rasa cemas.'),
      S('INTERIOR_LIVING', 'LOCKED_OFF', 'WARM_EVENING', 'towels and snacks on the sofa after swimming', 'contentment', 'Pulang sebentar, lanjut cerita esok.'),
    ],
  },
];

export const FORMAT_IDS = VIDEO_FORMATS.map((f) => f.id);
