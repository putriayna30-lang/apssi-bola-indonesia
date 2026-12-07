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
import { useState } from "react";
import { toast } from "sonner";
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
import type { Database } from "@/integrations/supabase/types";
import { myIdentityQuery } from "@/lib/me";
import {
  IDENTITY_DOCUMENT_TYPES,
  getIdentityFileExtension,
  hashDocumentNumber,
  isOwnedIdentityPath,
  localDateInputValue,
  maskDocumentNumber,
  toIdentitySubmissionArgs,
  validateIdentityDetails,
  validateIdentityFile,
  type IdentityDocumentType,
} from "@/lib/identity-verification";
import { REGENCIES } from "@/lib/labels";

type VerificationStatus = "pending" | "under_review" | "verified" | "rejected";
type Step = 1 | 2 | 3 | 4;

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
const steps = ["Data Diri", "Dokumen", "Tinjau", "Kirim"];

async function uploadIdentityObject(
  userId: string,
  file: File,
  kind: "document" | "selfie",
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
  const [form, setForm] = useState<VerificationForm>({
    fullName: identity.profile?.full_name ?? "",
    birthDate: "",
    cityId: REGENCIES.includes(identity.profile?.regency ?? "")
      ? (identity.profile?.regency ?? "")
      : "",
    documentType: "ktp",
    documentNumber: "",
  });
  const [documentFile, setDocumentFile] = useState<File | null>(null);
  const [selfieFile, setSelfieFile] = useState<File | null>(null);
  const [documentUpload, setDocumentUpload] = useState<{ file: File; path: string } | null>(null);
  const [selfieUpload, setSelfieUpload] = useState<{ file: File; path: string } | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});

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
      const detailErrors = validateIdentityDetails(form);
      const documentError = validateIdentityFile(documentFile, "document");
      const selfieError = validateIdentityFile(selfieFile, "selfie");
      const nextErrors = {
        ...detailErrors,
        ...(documentError ? { documentFile: documentError } : {}),
        ...(selfieError ? { selfieFile: selfieError } : {}),
      };
      setErrors(nextErrors);
      if (Object.keys(nextErrors).length > 0)
        throw new Error("Periksa kembali data dan dokumen Anda.");
      if (!documentFile) throw new Error("Dokumen identitas wajib diunggah.");

      const uploadFile = async (
        file: File,
        kind: "document" | "selfie",
        cached: { file: File; path: string } | null,
      ) => {
        if (cached?.file === file) return cached.path;
        const path = await uploadIdentityObject(identity.userId, file, kind);
        if (kind === "document") setDocumentUpload({ file, path });
        else setSelfieUpload({ file, path });
        return path;
      };

      const documentFilePath = await uploadFile(documentFile, "document", documentUpload);
      const selfieFilePath = selfieFile
        ? await uploadFile(selfieFile, "selfie", selfieUpload)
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
      });
      const { data, error } = await supabase.rpc(
        "submit_identity_verification",
        args as unknown as Database["public"]["Functions"]["submit_identity_verification"]["Args"],
      );
      if (error) {
        if (error.code === "23505") throw new Error("Sudah ada pengajuan yang sedang diproses.");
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
      setStep(3);
      void verificationQuery.refetch();
      if (error instanceof Error && error.message !== "Periksa kembali data dan dokumen Anda.") {
        toast.error(error.message);
      }
    },
  });

  function updateForm<K extends keyof VerificationForm>(key: K, value: VerificationForm[K]) {
    setForm((current) => ({ ...current, [key]: value }));
    setErrors((current) => ({ ...current, [key]: "" }));
  }

  function continueToDocuments() {
    const nextErrors = validateIdentityDetails(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) setStep(2);
  }

  function continueToReview() {
    const nextErrors = {
      ...(validateIdentityFile(documentFile, "document")
        ? { documentFile: validateIdentityFile(documentFile, "document")! }
        : {}),
      ...(validateIdentityFile(selfieFile, "selfie")
        ? { selfieFile: validateIdentityFile(selfieFile, "selfie")! }
        : {}),
    };
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length === 0) setStep(3);
  }

  function submit() {
    setStep(4);
    submission.mutate();
  }

  const verification = verificationQuery.data;
  const isMinor = form.birthDate ? isUnder18(form.birthDate) : false;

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
              {steps.map((label, index) => {
                const number = index + 1;
                const active = step === number;
                const complete = step > number;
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
                  Data identitas Anda yang berusia di bawah 18 tahun hanya digunakan untuk
                  verifikasi dan dilindungi sesuai kebijakan privasi. Fitur pendamping wali belum
                  tersedia pada tahap ini.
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
                        {IDENTITY_DOCUMENT_TYPES.map((type) => (
                          <SelectItem key={type} value={type}>
                            {documentTypeLabels[type]}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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

              {step >= 3 ? (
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
                  onClick={() => setStep(step === 4 ? 3 : ((step - 1) as Step))}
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
                <Button type="button" className="min-h-12 flex-1 gap-2" onClick={continueToReview}>
                  Tinjau pengajuan <ArrowRight className="size-4" aria-hidden />
                </Button>
              ) : null}
              {step >= 3 ? (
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
        <Button asChild className="mt-5 min-h-12 w-full gap-2">
          <Link to="/football-id">
            Lihat Football ID <ArrowRight className="size-4" aria-hidden />
          </Link>
        </Button>
      ) : null}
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

function isUnder18(value: string): boolean {
  const birthDate = new Date(`${value}T00:00:00`);
  if (Number.isNaN(birthDate.getTime())) return false;
  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  if (
    today.getMonth() < birthDate.getMonth() ||
    (today.getMonth() === birthDate.getMonth() && today.getDate() < birthDate.getDate())
  )
    age -= 1;
  return age < 18;
}
