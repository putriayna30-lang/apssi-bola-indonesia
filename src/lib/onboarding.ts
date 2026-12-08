import type { Database } from "@/integrations/supabase/types";

type AppRole = Database["public"]["Enums"]["app_role"];

export type OnboardingPersona = "player" | "parent_guardian" | "club_manager" | "coach" | "referee";

export interface PersonaOption {
  key: OnboardingPersona;
  role: AppRole;
  title: string;
  badge: string;
  description: string;
  targetPath: string;
  actionLabel: string;
  requirements: string[];
}

export const ONBOARDING_PERSONAS: PersonaOption[] = [
  {
    key: "player",
    role: "player",
    title: "Pemain / Atlet Mandiri",
    badge: "Atlet Dewasa",
    description: "Untuk atlet berusia 18 tahun ke atas yang mengelola profil, riwayat klub, dan Football ID secara mandiri.",
    targetPath: "\/verifikasi-identitas",
    actionLabel: "Verifikasi Identitas KTP",
    requirements: ["KTP Asli & Foto Selfie", "Berusia >= 18 tahun"],
  },
  {
    key: "parent_guardian",
    role: "parent_guardian",
    title: "Orang Tua / Wali Atlet",
    badge: "Safeguarding Anak",
    description: "Untuk orang tua atau wali sah yang mendampingi dan mengelola data atlet junior di bawah usia 18 tahun.",
    targetPath: "\/profil",
    actionLabel: "Kelola Data Atlet Anak",
    requirements: ["KTP Wali Sah", "Kartu Keluarga / Akta Kelahiran Anak"],
  },
  {
    key: "club_manager",
    role: "club_manager",
    title: "Pengurus SSB / Klub",
    badge: "Manajemen Tim",
    description: "Untuk ketua, manajer, atau sekretaris SSB/Klub resmi dalam mendaftarkan atlet dan tim ke kompetisi.",
    targetPath: "\/klub",
    actionLabel: "Buka Portal Klub & Tim",
    requirements: ["Terdaftar dalam SK Kepengurusan SSB/Klub"],
  },
  {
    key: "coach",
    role: "coach",
    title: "Pelatih Berlisensi APSSI",
    badge: "Pelatih Resmi",
    description: "Untuk pelatih bersertifikasi Lisensi D Nasional hingga AFC Pro yang terafiliasi dengan APSSI Sulsel.",
    targetPath: "\/profil",
    actionLabel: "Daftarkan Lisensi Kepelatihan",
    requirements: ["Nomor Lisensi Kepelatihan", "Scan Sertifikat D/C/B/A/Pro"],
  },
  {
    key: "referee",
    role: "referee",
    title: "Wasit / Perangkat Pertandingan",
    badge: "PSSI Sulsel",
    description: "Untuk wasit berlisensi C3, C2, C1, FIFA, atau Pengawas Pertandingan resmi PSSI di Sulawesi Selatan.",
    targetPath: "\/profil",
    actionLabel: "Registrasi Korps Wasit",
    requirements: ["Sertifikat Lisensi C3/C2/C1", "Afiliasi Askab/Asprov"],
  },
];

export function getPersonaConfig(persona: OnboardingPersona): PersonaOption | undefined {
  return ONBOARDING_PERSONAS.find((item) => item.key === persona);
}

export function isAllowedSelfServicePersona(persona: string): persona is OnboardingPersona {
  return ["player", "parent_guardian", "club_manager", "coach", "referee"].includes(persona);
}
