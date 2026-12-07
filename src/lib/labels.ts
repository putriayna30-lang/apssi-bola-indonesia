export const orgKindLabel: Record<string, string> = {
  pssi: "PSSI",
  apssi: "APSSI",
  ssb: "SSB",
  club: "Klub",
  academy: "Akademi",
  eo: "Penyelenggara (EO)",
  venue: "Venue",
  partner: "Mitra",
};

export const idStatusLabel: Record<string, { label: string; tone: string }> = {
  pending: { label: "Menunggu verifikasi", tone: "bg-warning text-warning-foreground" },
  active: { label: "Aktif", tone: "bg-success text-success-foreground" },
  suspended: { label: "Ditangguhkan", tone: "bg-destructive text-destructive-foreground" },
  revoked: { label: "Dicabut", tone: "bg-destructive text-destructive-foreground" },
};

export const REGENCIES = [
  "Kota Makassar","Kota Parepare","Kota Palopo","Kab. Bantaeng","Kab. Barru","Kab. Bone","Kab. Bulukumba","Kab. Enrekang","Kab. Gowa","Kab. Jeneponto","Kab. Kepulauan Selayar","Kab. Luwu","Kab. Luwu Timur","Kab. Luwu Utara","Kab. Maros","Kab. Pangkajene dan Kepulauan","Kab. Pinrang","Kab. Sidenreng Rappang","Kab. Sinjai","Kab. Soppeng","Kab. Takalar","Kab. Tana Toraja","Kab. Toraja Utara","Kab. Wajo",
];
