// Non-blocking push bridge dari Developer Sales OS ke Andara ERP (/api/ingestion)
const ERP_BASE_URL = (process.env.ANDARA_ERP_URL || "http://127.0.0.1:3050").replace(/\/+$/, "");
const ERP_SYNC_SECRET =
  process.env.SALES_OS_WEBHOOK_SECRET ||
  (process.env.NODE_ENV === "production" ? "" : "andara-sales-os-sync-2026");

export function pushSalesEventToErp(params: {
  emailKaryawan: string;
  jenis: string;
  judul: string;
  durasiMenit?: number;
  metadata?: Record<string, unknown>;
}) {
  if (!params.emailKaryawan || !ERP_SYNC_SECRET) return;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4000);

  fetch(`${ERP_BASE_URL}/api/ingestion`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-andara-sync-secret": ERP_SYNC_SECRET,
    },
    body: JSON.stringify({
      emailKaryawan: params.emailKaryawan,
      sumber: "OTOMATIS",
      konektorKode: "SALES_OS_API",
      jenis: params.jenis,
      judul: params.judul,
      durasiMenit: params.durasiMenit ?? 15,
      lembur: false,
      metadata: params.metadata || {},
    }),
    signal: controller.signal,
  })
    .catch(() => {
      // Non-blocking: kegagalan koneksi ERP tidak mengganggu operasional Sales OS
    })
    .finally(() => clearTimeout(timer));
}
