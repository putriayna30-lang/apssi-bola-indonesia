import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CircleAlert,
  ExternalLink,
  Eye,
  FileCheck2,
  LoaderCircle,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PageHeader } from "@/components/AppShell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { supabase } from "@/integrations/supabase/client";
import { myIdentityQuery } from "@/lib/me";
import {
  CHILD_SAFEGUARDING_CONSENT_CLAUSE,
  CHILD_SAFEGUARDING_TERMS_VERSION,
  GUARDIAN_RELATIONSHIPS,
  IDENTITY_DOCUMENT_TYPES,
  isMinorAge,
  getIdentityFileExtension,
  hashDocumentNumber,
  isOwnedIdentityPath,
  localDateInputValue,
  maskDocumentNumber,
  toIdentitySubmissionArgs,
  validateIdentityDetails,
  validateIdentityFile,
  validateGuardianDetails,
  type GuardianRelationship,
  type IdentityDocumentType,
} from "@/lib/identity-verification";
import { REGENCIES } from "@/lib/labels";

type VerificationStatus = "pending" | "under_review" | "verified" | "rejected";
type Step = 1 | 2 | 3 | 4 | 5;
type GuardianForm = {
  name: string;
  relationship: "" | "father" | "mother" | "legal_guardian";
  phone: string;
  consentGranted: boolean;
};
type VerificationErrorKey =
  | "fullName"
  | "birthDate"
  | "cityId"
  | "documentType"
  | "documentFile"
  | "selfieFile"
  | "guardianName"
  | "guardianRelationship"
  | "guardianPhone"
  | "guardianDocumentFile"
  | "guardianConsent";

interface VerificationSummary {
  id: string;
  status: VerificationStatus;
  rejection_reason: string | null;
  created_at: string;
  full_name: string;
  birth_date: string;
  city_id: string;
  document_type: IdentityDocumentType;
}

interface VerificationForm {
  fullName: string;
  birthDate: string;
  cityId: string;
  documentType: IdentityDocumentType;
  documentNumber: string;
}

const documentTypeLabels: Record<IdentityDocumentType, string> = {
  ktp: "KTP",
  kia: "Kartu Identitas Anak (KIA)",
  kartu_keluarga: "Kartu Keluarga",
  akte_kelahiran: "Akta Kelahiran",
  paspor: "Paspor",
};
const childDocumentTypes: IdentityDocumentType[] = ["kia", "akte_kelahiran", "kartu_keluarga", "paspor"];
const guardianRelationshipLabels = {
  father: "Ayah Kandung",
  mother: "Ibu Kandung",
  legal_guardian: "Wali Sah yang Ditetapkan Hukum",
} as const;
const rpcClient = supabase as unknown as SupabaseClient;

async function uploadIdentityObject(
  userId: string,
  file: File,
  kind: "document" | "selfie" | "guardian",
): Promise<string> {
  const extension = getIdentityFileExtension(file.type);
  if (!extension) throw new Error("Jenis file tidak didukung.");
  const path = `${userId}/${crypto.randomUUID()}-${kind}.${extension}`;
  if (!isOwnedIdentityPath(path, userId)) throw new Error("Path penyimpanan tidak valid.");

  const { error } = await supabase.storage.from("identity-documents").upload(path, file, {
    contentType: file.type,
    upsert: false,
  });
  if (error) throw new Error("Unggahan gagal. Periksa koneksi lalu coba lagi.");
  return path;
}

function identityVerificationQuery(userId: string) {
  return {
    queryKey: ["identity-verification", userId] as const,
    queryFn: async (): Promise<VerificationSummary | null> => {
      const { data, error } = await supabase
        .from("identity_verifications")
        .select("id,status,rejection_reason,created_at,full_name,birth_date,city_id,document_type")
        .eq("user_id", userId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw new Error("Gagal memuat status verifikasi.");
      return data as VerificationSummary | null;
    },
  };
}

export const Route = createFileRoute("/_authenticated/verifikasi-identitas")({
  loader: async ({ context }) => {
    const identity = await context.queryClient.ensureQueryData(myIdentityQuery);
    await context.queryClient.prefetchQuery(identityVerificationQuery(identity.userId));
  },
  head: () => ({
    meta: [
      { title: "Verifikasi Identitas — APSSI-BolaID" },
      {
        name: "description",
        content: "Ajukan verifikasi identitas untuk melengkapi Football ID Anda.",
      },
      { property: "og:title", content: "Verifikasi Identitas — APSSI-BolaID" },
      { property: "og:description", content: "Ajukan verifikasi identitas secara aman." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: IdentityVerificationPage,
});

function IdentityVerificationPage() {
  const { data: identity } = useSuspenseQuery(myIdentityQuery);
  const verificationQuery = useQuery(identityVerificationQuery(identity.userId));
  const queryClient = useQueryClient();
  const [step, setStep] = useState<Step>(1);
  const [editingRejected, setEditingRejected] = useState(false);
  const [form, setForm] = useState<VerificationForm>({
    fullName: identity.profile?.full_name ?? "",
    birthDate: "",
    cityId: REGENCIES.includes(identity.profile?.regency ?? "")
      ? (identity.profile?.regency ?? "")
      : "",
    documentType: "ktp",
    documentNumber: "",
  });
  const [guardianForm, setGuardianForm] = useState<GuardianForm>({
    name: "",
    relationship: "",
    phone: "",
    consentGranted: false,
  });
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [guardianDocumentFile, setGuardianDocumentFile] = useState<File | null>(null);
  const [documentUpload, setDocumentUpload] = useState<{ file: File; path: string } | null>(null);
  const [selfieUpload, setSelfieUpload] = useState<{ file: File; path: string } | null>(null);
  const [guardianDocumentUpload, setGuardianDocumentUpload] = useState<{ file: File; path: string } | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<VerificationErrorKey, string>>>({});

  const documentPreview = useMutation({
    mutationFn: async () => {
      if (!documentFile) throw new Error("Pilih dokumen terlebih dahulu.");
      let path = documentUpload?.file === documentFile ? documentUpload.path : null;
      if (!path) {
        path = await uploadIdentityObject(identity.userId, documentFile, "document");
        setDocumentUpload({ file: documentFile, path });
      }
      const { data, error } = await supabase.storage
        .from("identity-documents")
        .createSignedUrl(path, 60);
      if (error || !data?.signedUrl) throw new Error("Pratinjau tidak tersedia.");
      return data.signedUrl;
    },
    onSuccess: (url) => setPreviewUrl(url),
    onError: () => toast.error("Pratinjau dokumen tidak tersedia. Coba lagi."),
  });

  const submission = useMutation({
    mutationFn: async () => {
      const minor = isMinorAge(form.birthDate);
      const detailErrors = validateIdentityDetails(form);
      const documentError = validateIdentityFile(documentFile, "document");
      const selfieError = validateIdentityFile(selfieFile, "selfie");
      const guardianDetailErrors = minor ? validateGuardianDetails(guardianForm) : {};
      const guardianDocumentError = minor
        ? validateIdentityFile(guardianDocumentFile, "guardian_document")
        : null;
      const nextErrors = {
        ...detailErrors,
        ...(documentError ? { documentFile: documentError } : {}),
        ...(selfieError ? { selfieFile: selfieError } : {}),
        ...(minor && !childDocumentTypes.includes(form.documentType)
          ? { documentType: "Pemohon di bawah 18 tahun wajib menggunakan dokumen identitas anak." }
          : {}),
        ...(guardianDetailErrors.name ? { guardianName: guardianDetailErrors.name } : {}),
        ...(guardianDetailErrors.relationship ? { guardianRelationship: guardianDetailErrors.relationship } : {}),
        ...(guardianDetailErrors.phone ? { guardianPhone: guardianDetailErrors.phone } : {}),
        ...(guardianDetailErrors.consentGranted ? { guardianConsent: guardianDetailErrors.consentGranted } : {}),
        ...(guardianDocumentError ? { guardianDocumentFile: guardianDocumentError } : {}),
      };
      setErrors(nextErrors);
      if (Object.keys(nextErrors).length > 0)
        throw new Error("Periksa kembali data dan dokumen Anda.");
      if (!documentFile) throw new Error("Dokumen identitas wajib diunggah.");

      const uploadFile = async (
        file: File,
        kind: "document" | "selfie" | "guardian",
        cached: { file: File; path: string } | null,
      ) => {
        if (cached?.file === file) return cached.path;
        const path = await uploadIdentityObject(identity.userId, file, kind);
        if (kind === "document") setDocumentUpload({ file, path });
        else if (kind === "selfie") setSelfieUpload({ file, path });
        else setGuardianDocumentUpload({ file, path });
        return path;
      };

      const documentFilePath = await uploadFile(documentFile, "document", documentUpload);
      const selfieFilePath = selfieFile
        ? await uploadFile(selfieFile, "selfie", selfieUpload)
        : null;
      const guardianDocumentFilePath = minor && guardianDocumentFile
        ? await uploadFile(guardianDocumentFile, "guardian", guardianDocumentUpload)
        : null;
      const documentNumberHash = await hashDocumentNumber(form.documentNumber);
      const args = toIdentitySubmissionArgs({
        documentType: form.documentType,
        documentNumberHash,
        documentFilePath,
        selfieFilePath,
        fullName: form.fullName,
        birthDate: form.birthDate,
        cityId: form.cityId,
        guardianName: minor ? guardianForm.name : null,
        guardianRelationship: minor ? guardianForm.relationship as GuardianRelationship : null,
        guardianPhone: minor ? guardianForm.phone : null,
        guardianDocumentFilePath,
        guardianConsentGranted: minor && guardianForm.consentGranted,
      });
      const { data, error } = await rpcClient.rpc(
        "submit_identity_verification_safeguarded",
        args,
      );
      if (error) {
        if (error.code === "23505") throw new Error("Sudah ada pengajuan yang sedang diproses.");
        if (error.code === "22023") throw new Error(error.message);
        throw new Error("Pengajuan belum tersimpan. Dokumen tetap tersedia untuk dicoba kembali.");
      }
      return data as string;
    },
    onSuccess: async () => {
      toast.success("Pengajuan verifikasi berhasil dikirim.");
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["identity-verification", identity.userId] }),
        queryClient.invalidateQueries({ queryKey: ["me"] }),
      ]);
    },
    onError: (error) => {
      setStep(4);
      void verificationQuery.refetch();
      if (error instanceof Error && error.message !== "Periksa kembali data dan dokumen Anda.") {
        toast.error(error.message);
      }
    },
  });

  function updateForm<K extends keyof VerificationForm>(key: K, value: VerificationForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
    if (key === "birthDate" && isMinorAge(value as string) && form.documentType === "ktp") {
      setForm((current) => ({ ...current, documentType: "kia" }));
    }
  }

  function updateGuardian<K extends keyof GuardianForm>(key: K, value: GuardianForm[K]) {
    setGuardianForm((current) => ({ ...current, [key]: value }));
    const errorKey: VerificationErrorKey = key === "name" ? "guardianName" : key === "relationship" ? "guardianRelationship" : key === "phone" ? "guardianPhone" : "guardianConsent";
    setErrors((current) => ({ ...current, [errorKey]: "" }));
  }

  function continueToDocuments() {
    const nextErrors = {
      ...validateIdentityDetails(form),
      ...(isMinorAge(form.birthDate) && !childDocumentTypes.includes(form.documentType)
        ? { documentType: "Pemohon di bawah 18 tahun wajib menggunakan dokumen identitas anak." }
        : {}),
    };
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) setStep(2);
  }

  function continueFromDocuments() {
    const nextErrors = {
      ...(validateIdentityFile(documentFile, "document")
        ? { documentFile: validateIdentityFile(documentFile, "document")! }
        : {}),
      ...(validateIdentityFile(selfieFile, "selfie")
        ? { selfieFile: validateIdentityFile(selfieFile, "selfie")! }
        : {}),
    };
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) setStep(isMinorAge(form.birthDate) ? 3 : 4);
  }

  function continueToReview() {
    const detailErrors = validateGuardianDetails(guardianForm);
    const documentError = validateIdentityFile(guardianDocumentFile, "guardian_document");
    const nextErrors = {
      ...(detailErrors.name ? { guardianName: detailErrors.name } : {}),
      ...(detailErrors.relationship ? { guardianRelationship: detailErrors.relationship } : {}),
      ...(detailErrors.phone ? { guardianPhone: detailErrors.phone } : {}),
      ...(detailErrors.consentGranted ? { guardianConsent: detailErrors.consentGranted } : {}),
      ...(documentError ? { guardianDocumentFile: documentError } : {}),
    };
    setErrors((current) => ({ ...current, ...nextErrors }));
    if (Object.keys(nextErrors).length === 0) setStep(4);
  }

  function submit() {
    setStep(5);
    submission.mutate();
  }

  const verification = verificationQuery.data;
  useEffect(() => {
    if (verification?.status !== "rejected") return;
    setForm((current) => ({
      ...current,
      fullName: verification.full_name || current.fullName,
      birthDate: verification.birth_date || current.birthDate,
      cityId: verification.city_id || current.cityId,
      documentType: verification.document_type || current.documentType,
    }));
  }, [verification]);
  const isMinor = form.birthDate ? isMinorAge(form.birthDate) : false;
  const stageLabels = isMinor
    ? ["Data Diri", "Dokumen", "Otorisasi Wali", "Tinjau", "Kirim"]
    : ["Data Diri", "Dokumen", "Tinjau", "Kirim"];
  const displayedStep = step === 5 ? stageLabels.length : isMinor ? step : step >= 4 ? step - 1 : step;

  return (
    <div>
      <PageHeader
        title="Verifikasi Identitas"
        subtitle="Lengkapi data untuk pemeriksaan Football ID."
      />
      <div className="space-y-5 px-5 pb-8 pt-5">
        {verificationQuery.isPending ? (
          <div
            className="flex min-h-40 items-center justify-center gap-2 text-sm text-muted-foreground"
            role="status"
          >
            <LoaderCircle className="size-5 animate-spin" aria-hidden /> Memuat status pengajuan...
          </div>
        ) : verificationQuery.isError ? (
          <Alert variant="destructive">
            <CircleAlert className="size-4" aria-hidden />
            <AlertTitle>Status belum dapat dimuat</AlertTitle>
            <AlertDescription className="mt-2 flex flex-wrap items-center justify-between gap-3">
              Periksa koneksi, lalu coba lagi.
              <Button
                type="button"
                variant="outline"
                className="min-h-11"
                onClick={() => void verificationQuery.refetch()}
              >
                Coba lagi
              </Button>
            </AlertDescription>
          </Alert>
        ) : verification && verification.status !== "rejected" ? (
          <VerificationStatusPanel verification={verification} />
        ) : verification?.status === "rejected" && !editingRejected ? (
          <Alert variant="destructive">
            <CircleAlert className="size-4" aria-hidden />
            <AlertTitle>Pengajuan perlu diperbaiki</AlertTitle>
            <AlertDescription className="mt-2 space-y-3">
              <p>{verification.rejection_reason || "Silakan periksa kembali data dan dokumen Anda."}</p>
              <Button
                type="button"
                variant="outline"
                className="min-h-11 border-destructive/40 text-foreground"
                onClick={() => {
                  setEditingRejected(true);
                  setStep(1);
                }}
              >
                Perbaiki Berkas Pengajuan
              </Button>
            </AlertDescription>
          </Alert>
        ) : (
          <>
            {verification?.status === "rejected" ? (
              <Alert variant="destructive">
                <CircleAlert className="size-4" aria-hidden />
                <AlertTitle>Pengajuan perlu diperbaiki</AlertTitle>
                <AlertDescription className="mt-2">
                  {verification.rejection_reason ||
                    "Silakan periksa kembali data dan dokumen Anda."}
                </AlertDescription>
              </Alert>
            ) : null}

            <ol className="grid grid-cols-4 gap-1" aria-label="Tahapan pengajuan">
              {stageLabels.map((label, index) => {
                const number = index + 1;
                const active = displayedStep === number;
                const complete = displayedStep > number;
                return (
                  <li
                    key={label}
                    aria-current={active ? "step" : undefined}
                    className="min-w-0 text-center"
                  >
                    <span
                      className={`mx-auto flex size-8 items-center justify-center rounded-full text-sm font-semibold ${complete || active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"}`}
                    >
                      {complete ? <Check className="size-4" aria-hidden /> : number}
                    </span>
                    <span
                      className={`mt-1 block truncate text-[11px] ${active ? "font-semibold text-foreground" : "text-muted-foreground"}`}
                    >
                      {label}
                    </span>
                  </li>
                );
              })}
            </ol>

            {isMinor ? (
              <Alert>
                <ShieldCheck className="size-4" aria-hidden />
                <AlertTitle>Perlindungan data anak</AlertTitle>
                <AlertDescription>
                  Perlindungan Data Anak (&lt; 18 Tahun) Aktif. Wajib melampirkan data dan otorisasi Orang Tua / Wali Sah.
                </AlertDescription>
              </Alert>
            ) : null}

            <section className="rounded-2xl border bg-card p-4 shadow-sm" aria-live="polite">
              {step === 1 ? (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="identity-full-name">Nama lengkap</Label>
                    <Input
                      id="identity-full-name"
                      autoComplete="name"
                      maxLength={100}
                      value={form.fullName}
                      onChange={(event) => updateForm("fullName", event.target.value)}
                      className="min-h-12"
                      aria-invalid={Boolean(errors.fullName)}
                    />
                    {errors.fullName ? <FieldError>{errors.fullName}</FieldError> : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="identity-birth-date">Tanggal lahir</Label>
                    <Input
                      id="identity-birth-date"
                      type="date"
                      max={localDateInputValue()}
                      value={form.birthDate}
                      onChange={(event) => updateForm("birthDate", event.target.value)}
                      className="min-h-12"
                      aria-invalid={Boolean(errors.birthDate)}
                    />
                    {errors.birthDate ? <FieldError>{errors.birthDate}</FieldError> : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="identity-city">Kabupaten/Kota</Label>
                    <Select
                      value={form.cityId}
                      onValueChange={(value) => updateForm("cityId", value)}
                    >
                      <SelectTrigger
                        id="identity-city"
                        className="min-h-12 w-full"
                        aria-invalid={Boolean(errors.cityId)}
                      >
                        <SelectValue placeholder="Pilih kabupaten/kota" />
                      </SelectTrigger>
                      <SelectContent>
                        {REGENCIES.map((regency) => (
                          <SelectItem key={regency} value={regency}>
                            {regency}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.cityId ? <FieldError>{errors.cityId}</FieldError> : null}
                  </div>
                </div>
              ) : null}

              {step === 2 ? (
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <Label htmlFor="identity-document-type">Jenis dokumen</Label>
                    <Select
                      value={form.documentType}
                      onValueChange={(value) =>
                        updateForm("documentType", value as IdentityDocumentType)
                      }
                    >
                      <SelectTrigger id="identity-document-type" className="min-h-12 w-full">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {(isMinor ? childDocumentTypes : IDENTITY_DOCUMENT_TYPES).map((type) => (
                          <SelectItem key={type} value={type}>
                            {isMinor && type === "paspor" ? "Paspor Anak" : documentTypeLabels[type]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {errors.documentType ? <FieldError>{errors.documentType}</FieldError> : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="identity-document-number">Nomor dokumen (opsional)</Label>
                    <Input
                      id="identity-document-number"
                      autoComplete="off"
                      inputMode="text"
                      maxLength={64}
                      value={form.documentNumber}
                      onChange={(event) => updateForm("documentNumber", event.target.value)}
                      className="min-h-12"
                    />
                    <p className="text-xs leading-5 text-muted-foreground">
                      Nomor hanya diproses menjadi sidik digital untuk mendeteksi pengajuan ganda;
                      nomor asli tidak disimpan.
                    </p>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="identity-document-file">
                      Dokumen identitas <span className="text-destructive">*</span>
                    </Label>
                    <Input
                      id="identity-document-file"
                      type="file"
                      accept="image/jpeg,image/png,application/pdf"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        setDocumentFile(file);
                        setDocumentUpload(null);
                        setPreviewUrl(null);
                        setErrors((current) => ({
                          ...current,
                          documentFile: validateIdentityFile(file, "document") ?? "",
                        }));
                      }}
                      className="min-h-12 py-2"
                      aria-invalid={Boolean(errors.documentFile)}
                    />
                    <p className="text-xs text-muted-foreground">
                      JPEG, PNG, atau PDF; maksimal 5 MB.
                    </p>
                    {documentFile ? (
                      <p className="text-xs text-muted-foreground">Dokumen siap diunggah.</p>
                    ) : null}
                    {errors.documentFile ? <FieldError>{errors.documentFile}</FieldError> : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="identity-selfie-file">Pas foto atau swafoto (opsional)</Label>
                    <Input
                      id="identity-selfie-file"
                      type="file"
                      accept="image/jpeg,image/png"
                      capture="user"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        setSelfieFile(file);
                        setSelfieUpload(null);
                        setErrors((current) => ({
                          ...current,
                          selfieFile: validateIdentityFile(file, "selfie") ?? "",
                        }));
                      }}
                      className="min-h-12 py-2"
                      aria-invalid={Boolean(errors.selfieFile)}
                    />
                    <p className="text-xs text-muted-foreground">
                      Tidak wajib. Jika ditambahkan, gunakan JPEG atau PNG; maksimal 5 MB.
                    </p>
                    {selfieFile ? (
                      <p className="text-xs text-muted-foreground">Foto siap diunggah.</p>
                    ) : null}
                    {errors.selfieFile ? <FieldError>{errors.selfieFile}</FieldError> : null}
                  </div>
                </div>
              ) : null}

              {isMinor && step === 3 ? (
                <div className="space-y-5">
                  <div className="flex items-start gap-3">
                    <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                    <div>
                      <h2 className="font-semibold">Otorisasi Wali Sah</h2>
                      <p className="mt-1 text-sm text-muted-foreground">Data ini hanya dapat diakses oleh keluarga terkait dan petugas pemeriksa berwenang.</p>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="guardian-name">Nama lengkap Orang Tua / Wali</Label>
                    <Input id="guardian-name" autoComplete="name" maxLength={100} value={guardianForm.name} onChange={(event) => updateGuardian("name", event.target.value)} className="min-h-12" aria-invalid={Boolean(errors.guardianName)} />
                    {errors.guardianName ? <FieldError>{errors.guardianName}</FieldError> : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="guardian-relationship">Hubungan dengan atlet</Label>
                    <Select value={guardianForm.relationship} onValueChange={(value) => updateGuardian("relationship", value as GuardianForm["relationship"])}>
                      <SelectTrigger id="guardian-relationship" className="min-h-12 w-full" aria-invalid={Boolean(errors.guardianRelationship)}><SelectValue placeholder="Pilih hubungan keluarga" /></SelectTrigger>
                      <SelectContent>
                        {GUARDIAN_RELATIONSHIPS.map((relationship) => <SelectItem key={relationship} value={relationship}>{guardianRelationshipLabels[relationship]}</SelectItem>)}
                      </SelectContent>
                    </Select>
                    {errors.guardianRelationship ? <FieldError>{errors.guardianRelationship}</FieldError> : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="guardian-phone">Nomor WhatsApp / Handphone aktif wali</Label>
                    <Input id="guardian-phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={16} placeholder="08xxxxxxxxxx atau +628xxxxxxxxxx" value={guardianForm.phone} onChange={(event) => updateGuardian("phone", event.target.value)} className="min-h-12" aria-invalid={Boolean(errors.guardianPhone)} />
                    {errors.guardianPhone ? <FieldError>{errors.guardianPhone}</FieldError> : null}
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="guardian-document-file">Bukti hubungan keluarga <span className="text-destructive">*</span></Label>
                    <Input id="guardian-document-file" type="file" accept="image/jpeg,image/png,application/pdf" onChange={(event) => {
                      const file = event.target.files?.[0] ?? null;
                      setGuardianDocumentFile(file);
                      setGuardianDocumentUpload(null);
                      setErrors((current) => ({ ...current, guardianDocumentFile: validateIdentityFile(file, "guardian_document") ?? "" }));
                    }} className="min-h-12 py-2" aria-invalid={Boolean(errors.guardianDocumentFile)} />
                    <p className="text-xs text-muted-foreground">Kartu Keluarga atau Akta Kelahiran; JPEG, PNG, atau PDF; maksimal 5 MB.</p>
                    {guardianDocumentFile ? <p className="text-xs text-muted-foreground">Bukti perwalian dipilih.</p> : null}
                    {errors.guardianDocumentFile ? <FieldError>{errors.guardianDocumentFile}</FieldError> : null}
                  </div>
                  <div className="space-y-3 rounded-lg border bg-muted/30 p-3">
                    <h3 className="text-sm font-semibold">Persetujuan Perlindungan Anak · {CHILD_SAFEGUARDING_TERMS_VERSION}</h3>
                    <p className="text-sm leading-6 text-muted-foreground">{CHILD_SAFEGUARDING_CONSENT_CLAUSE}</p>
                    <label className="flex items-start gap-3 text-sm font-medium">
                      <input type="checkbox" checked={guardianForm.consentGranted} onChange={(event) => updateGuardian("consentGranted", event.target.checked)} className="mt-1 size-4 shrink-0 accent-primary" aria-invalid={Boolean(errors.guardianConsent)} />
                      <span>Saya menyetujui ketentuan perlindungan anak &amp; pemrosesan data identitas atlet di atas.</span>
                    </label>
                    {errors.guardianConsent ? <FieldError>{errors.guardianConsent}</FieldError> : null}
                  </div>
                </div>
              ) : null}

              {step >= 4 ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <FileCheck2 className="mt-0.5 size-5 shrink-0 text-accent" aria-hidden />
                    <div>
                      <h2 className="font-semibold">Tinjau pengajuan</h2>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Pastikan data dan file yang dipilih sudah benar.
                      </p>
                    </div>
                  </div>
                  <dl className="divide-y rounded-xl border text-sm">
                    <ReviewRow label="Nama lengkap" value={form.fullName.trim() || "Belum diisi"} />
                    <ReviewRow label="Tanggal lahir" value={form.birthDate || "Belum diisi"} />
                    <ReviewRow label="Kabupaten/Kota" value={form.cityId || "Belum dipilih"} />
                    <ReviewRow
                      label="Jenis dokumen"
                      value={documentTypeLabels[form.documentType]}
                    />
                    <ReviewRow
                      label="Nomor dokumen"
                      value={maskDocumentNumber(form.documentNumber)}
                    />
                    <ReviewRow
                      label="Dokumen identitas"
                      value={documentFile ? "Dokumen dipilih" : "Belum dipilih"}
                    />
                    <ReviewRow
                      label="Pas foto/swafoto"
                      value={selfieFile ? "Foto dipilih" : "Tidak ditambahkan"}
                    />
                    {isMinor ? (
                      <>
                        <ReviewRow label="Nama wali" value={guardianForm.name.trim() || "Belum diisi"} />
                        <ReviewRow label="Hubungan wali" value={guardianForm.relationship ? guardianRelationshipLabels[guardianForm.relationship] : "Belum dipilih"} />
                        <ReviewRow label="Nomor wali" value={guardianForm.phone || "Belum diisi"} />
                        <ReviewRow label="Bukti hubungan keluarga" value={guardianDocumentFile ? "Dokumen dipilih" : "Belum dipilih"} />
                        <ReviewRow label="Persetujuan wali" value={guardianForm.consentGranted ? `Diberikan · Ketentuan ${CHILD_SAFEGUARDING_TERMS_VERSION}` : "Belum diberikan"} />
                      </>
                    ) : null}
                  </dl>
                  {documentFile ? (
                    <div className="space-y-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="min-h-11 w-full gap-2"
                        disabled={documentPreview.isPending}
                        onClick={() => documentPreview.mutate()}
                      >
                        {documentPreview.isPending ? (
                          <LoaderCircle className="size-4 animate-spin" aria-hidden />
                        ) : (
                          <Eye className="size-4" aria-hidden />
                        )}
                        {documentPreview.isPending
                          ? "Menyiapkan pratinjau..."
                          : "Buat pratinjau privat"}
                      </Button>
                      {previewUrl ? (
                        <a
                          href={previewUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold text-accent underline-offset-4 hover:underline"
                        >
                          Buka pratinjau (berlaku maksimal 60 detik)
                          <ExternalLink className="size-4" aria-hidden />
                        </a>
                      ) : null}
                    </div>
                  ) : null}
                  <p className="text-xs leading-5 text-muted-foreground">
                    Dokumen hanya disimpan di penyimpanan privat dan tidak ditampilkan pada halaman
                    publik.
                  </p>
                </div>
              ) : null}
            </section>

            <div className="flex gap-3">
              {step > 1 ? (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-12 flex-1 gap-2"
                  disabled={submission.isPending}
                  onClick={() => setStep(step === 5 ? 4 : step === 4 ? (isMinor ? 3 : 2) : ((step - 1) as Step))}
                >
                  <ArrowLeft className="size-4" aria-hidden /> Kembali
                </Button>
              ) : null}
              {step === 1 ? (
                <Button
                  type="button"
                  className="min-h-12 w-full gap-2"
                  onClick={continueToDocuments}
                >
                  Lanjut ke dokumen <ArrowRight className="size-4" aria-hidden />
                </Button>
              ) : null}
              {step === 2 ? (
                <Button type="button" className="min-h-12 flex-1 gap-2" onClick={continueFromDocuments}>
                  {isMinor ? "Lanjut ke otorisasi wali" : "Tinjau pengajuan"} <ArrowRight className="size-4" aria-hidden />
                </Button>
              ) : null}
              {isMinor && step === 3 ? (
                <Button type="button" className="min-h-12 flex-1 gap-2" onClick={continueToReview}>
                  Tinjau pengajuan <ArrowRight className="size-4" aria-hidden />
                </Button>
              ) : null}
              {step >= 4 ? (
                <Button
                  type="button"
                  className="min-h-12 flex-1 gap-2"
                  disabled={submission.isPending}
                  onClick={submit}
                >
                  {submission.isPending ? (
                    <LoaderCircle className="size-4 animate-spin" aria-hidden />
                  ) : (
                    <ShieldCheck className="size-4" aria-hidden />
                  )}
                  {submission.isPending ? "Mengirim..." : "Kirim pengajuan"}
                </Button>
              ) : null}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function VerificationStatusPanel({ verification }: { verification: VerificationSummary }) {
  const submittedAt = new Intl.DateTimeFormat("id-ID", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(new Date(verification.created_at));
  const statusContent: Record<
    Exclude<VerificationStatus, "rejected">,
    { title: string; description: string }
  > = {
    pending: {
      title: "Pengajuan menunggu diproses",
      description: "Pengajuan Anda sudah tercatat dan menunggu pemeriksaan.",
    },
    under_review: {
      title: "Sedang ditinjau",
      description: "Dokumen Anda sedang diperiksa oleh petugas yang berwenang.",
    },
    verified: {
      title: "Identitas terverifikasi",
      description: "Verifikasi identitas Anda telah selesai.",
    },
  };
  const content = statusContent[verification.status as Exclude<VerificationStatus, "rejected">];

  return (
    <section className="rounded-2xl border bg-card p-5 shadow-sm" aria-live="polite">
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
          <ShieldCheck className="size-5" aria-hidden />
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-bold">{content.title}</h2>
          <p className="mt-1 text-sm leading-6 text-muted-foreground">{content.description}</p>
          <p className="mt-3 text-xs text-muted-foreground">Dikirim {submittedAt}</p>
        </div>
      </div>
      {verification.status === "verified" ? (
        <div className="mt-5 space-y-4">
          <p className="rounded-lg border border-success/30 bg-success/10 px-3 py-2 text-sm font-semibold text-success">
            Football ID aktif dan siap digunakan.
          </p>
          <div className="grid gap-2">
            <Button asChild className="min-h-12 justify-between gap-2">
              <Link to="/football-id">
                Lihat Football ID &amp; KTA Digital <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Button>
            <Button asChild variant="outline" className="min-h-12 justify-between gap-2">
              <Link to="/organisasi">
                Daftar ke Klub / SSB Terdekat <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Button>
            <Button asChild variant="outline" className="min-h-12 justify-between gap-2">
              <Link to="/kompetisi">
                Jelajahi Turnamen Resmi <ArrowRight className="size-4" aria-hidden />
              </Link>
            </Button>
          </div>
        </div>
      ) : (
        <>
          <ol className="mt-5 space-y-4 border-l-2 border-border pl-4" aria-label="Pelacakan status verifikasi">
            <li className="relative">
              <span className="absolute -left-[1.42rem] top-1 flex size-4 items-center justify-center rounded-full bg-success text-success-foreground">
                <Check className="size-3" aria-hidden />
              </span>
              <p className="text-sm font-semibold">Pengajuan Diterima</p>
              <p className="text-xs text-muted-foreground">Dikirim {submittedAt}</p>
            </li>
            <li className="relative">
              <span className={`absolute -left-[1.42rem] top-1 size-4 rounded-full border-2 ${verification.status === "under_review" ? "border-accent bg-accent/20" : "border-muted-foreground/40 bg-background"}`} />
              <p className="text-sm font-semibold">Verifikasi Dokumen &amp; Keabsahan</p>
              <p className="text-xs leading-5 text-muted-foreground">
                {verification.status === "under_review"
                  ? "Dokumen sedang ditinjau verifikator PSSI / APSSI."
                  : "Menunggu pemeriksaan verifikator PSSI / APSSI."} Estimasi SLA 1x24 jam kerja.
              </p>
            </li>
            <li className="relative">
              <span className="absolute -left-[1.42rem] top-1 size-4 rounded-full border-2 border-muted-foreground/40 bg-background" />
              <p className="text-sm font-semibold">Aktivasi Kartu &amp; Barcode Pertandingan</p>
              <p className="text-xs text-muted-foreground">Aktif setelah verifikasi selesai.</p>
            </li>
          </ol>
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <Button asChild className="min-h-11 gap-2">
              <Link to="/football-id">Buka Football ID Saya <ArrowRight className="size-4" aria-hidden /></Link>
            </Button>
            <Button asChild variant="outline" className="min-h-11 gap-2">
              <Link to="/profil">Lengkapi Profil Saya <ArrowRight className="size-4" aria-hidden /></Link>
            </Button>
          </div>
        </>
      )}
    </section>
  );
}

function ReviewRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] gap-3 px-3 py-2.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="break-words text-right font-medium">{value}</dd>
    </div>
  );
}

function FieldError({ children }: { children: string }) {
  return (
    <p className="text-sm text-destructive" role="alert">
      {children}
    </p>
  );
}
