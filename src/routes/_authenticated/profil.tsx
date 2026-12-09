import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { LockKeyhole, LogOut, ShieldCheck, ArrowRightLeft, Download, Award, Briefcase, GraduationCap, PlusCircle, CalendarPlus, ShieldAlert } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { PageHeader } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { InputOTP, InputOTPGroup, InputOTPSlot } from "@/components/ui/input-otp";
import { Checkbox } from "@/components/ui/checkbox";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { myIdentityQuery } from "@/lib/me";
import { REGENCIES } from "@/lib/labels";
import { isReviewAdmin } from "@/lib/admin-review";
import { isIdentityProfileLocked, profileNameChangeError } from "@/lib/identity-verification";
import { legalCorrectionExtension, nameCorrectionNameError, nameCorrectionReasonError, validateLegalCorrectionFile } from "@/lib/name-correction";
import { normalizeIndonesianPhone, validateIndonesianPhone, validateOtpCode } from "@/lib/contact-verification";
import { calculateAge } from "@/lib/player-management";
import { formatRegistrationStatus } from "@/lib/player-transfer";
import { exportTransferRecommendationPdf } from "@/lib/transfer-pdf-export";
import { DigitalCoachCard } from "@/components/card/DigitalCoachCard";
import { DigitalRefereeCard } from "@/components/card/DigitalRefereeCard";
import { MatchBapDialog } from "@/components/competition/MatchBapDialog";
import {
  formatConsentType,
  SAFEGUARDING_CATEGORIES,
  SAFEGUARDING_STATUS_LABELS,
  SAFEGUARDING_URGENCIES,
  validateRevocationReason,
  validateSafeguardingInput,
  type ReportedPersonRole,
  type SafeguardingCategory,
  type SafeguardingUrgency,
} from "@/lib/safeguarding-pdp";
import {
  canReviewRefereeLicense,
  REFEREE_LICENSE_OPTIONS,
  validateRefereeCertificateNumber,
  validateRefereeLicenseDates,
  formatRefereeLicenseLabel as formatRefereeLicense,
  type RefereeLicenseLevel,
} from "@/lib/referee-management";
import {
  COACH_SPECIALIZATIONS,
  type CoachLicenseLevel,
  formatCoachLicenseLabel,
  validateCertificateNumber,
  validateCoachingExperience,
  validateLicenseDates,
} from "@/lib/coach-management";

const rpcClient = supabase as unknown as SupabaseClient;

export const Route = createFileRoute("/_authenticated/profil")({
  loader: ({ context }) => context.queryClient.ensureQueryData(myIdentityQuery),
  head: () => ({
    meta: [
      { title: "Akun Saya — APSSI-BolaID" },
      { name: "description", content: "Kelola profil akun APSSI-BolaID." },
      { property: "og:title", content: "Akun Saya" },
      { property: "og:description", content: "Kelola profil akun." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Profile,
});

function Profile() {
  const { data } = useSuspenseQuery(myIdentityQuery);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [fullName, setFullName] = useState(data.profile?.full_name ?? "");
  const [phone, setPhone] = useState(data.profile?.phone ?? "");
  const [regency, setRegency] = useState(data.profile?.regency ?? "");
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [requestedName, setRequestedName] = useState("");
  const [correctionReason, setCorrectionReason] = useState("");
  const [legalFile, setLegalFile] = useState<File | null>(null);
  const [otpOpen, setOtpOpen] = useState(false);
  const [otpStep, setOtpStep] = useState<"phone" | "code">("phone");
  const [otpCode, setOtpCode] = useState("");
  const [otpCountdown, setOtpCountdown] = useState(0);
  const [pilotOtpCode, setPilotOtpCode] = useState("");
  const [pdpOpen, setPdpOpen] = useState(false);
  const [coachCardOpen, setCoachCardOpen] = useState(false);
  const [refereeCardOpen, setRefereeCardOpen] = useState(false);
  const [selectedBapMatchId, setSelectedBapMatchId] = useState<string | null>(null);
  const [selectedConsentForRevoke, setSelectedConsentForRevoke] = useState<{ id: string; consent_type: string } | null>(null);
  const [revocationReason, setRevocationReason] = useState("");
  const [safeguardingOpen, setSafeguardingOpen] = useState(false);
  const [reportSuccessNumber, setReportSuccessNumber] = useState<string | null>(null);
  const [reportAnonymous, setReportAnonymous] = useState(false);
  const [reportContactInfo, setReportContactInfo] = useState("");
  const [incidentCategory, setIncidentCategory] = useState<SafeguardingCategory>("other");
  const [incidentDate, setIncidentDate] = useState("");
  const [incidentLocation, setIncidentLocation] = useState("");
  const [reportedPersonName, setReportedPersonName] = useState("");
  const [reportedPersonRole, setReportedPersonRole] = useState<ReportedPersonRole>("coach");
  const [victimApproxAge, setVictimApproxAge] = useState("");
  const [incidentDescription, setIncidentDescription] = useState("");
  const [reportUrgency, setReportUrgency] = useState<SafeguardingUrgency>("medium");
  const [refereeLicenseDialogOpen, setRefereeLicenseDialogOpen] = useState(false);
  const [selectedRefereeRegencyId, setSelectedRefereeRegencyId] = useState("");
  const [refereeLicenseLevel, setRefereeLicenseLevel] = useState<RefereeLicenseLevel>("c3_regional");
  const [refereeCertificateNumber, setRefereeCertificateNumber] = useState("");
  const [refereeIssuedDate, setRefereeIssuedDate] = useState("");
  const [refereeExpiryDate, setRefereeExpiryDate] = useState("");
  const [refereeCertificateFile, setRefereeCertificateFile] = useState<File | null>(null);
  useEffect(() => {
    if (otpCountdown <= 0) return;
    const timer = window.setInterval(() => {
      setOtpCountdown((current) => Math.max(0, current - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [otpCountdown]);

  const identityLocked = isIdentityProfileLocked({
    verificationStatus: data.identityVerification?.status,
    footballIdStatus: data.footballId?.status,
  });

  const activeCorrection = useQuery({
    queryKey: ["name-correction-active", data.userId],
    enabled: identityLocked,
    queryFn: async () => {
      const { data: request, error } = await rpcClient
        .from("name_correction_requests")
        .select("id,requested_name,status,created_at")
        .eq("user_id", data.userId)
        .in("status", ["pending", "under_review"])
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return request as { id: string; requested_name: string; status: string; created_at: string } | null;
    },
  });

  const correctionMutation = useMutation({
    mutationFn: async () => {
      const nameError = nameCorrectionNameError(requestedName, data.profile?.full_name ?? "");
      if (nameError) throw new Error(nameError);
      const reasonError = nameCorrectionReasonError(correctionReason);
      if (reasonError) throw new Error(reasonError);
      const fileError = validateLegalCorrectionFile(legalFile);
      if (fileError) throw new Error(fileError);

      const extension = legalCorrectionExtension(legalFile!);
      const path = `legal-corrections/${data.userId}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("identity-documents").upload(path, legalFile!, {
        cacheControl: "3600",
        upsert: false,
        contentType: legalFile!.type,
      });
      if (uploadError) throw new Error("Gagal mengunggah berkas bukti hukum.");

      const { error } = await rpcClient.rpc("submit_name_correction_request", {
        _requested_name: requestedName.trim(),
        _reason: correctionReason.trim(),
        _legal_document_path: path,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Permohonan koreksi nama dikirim.");
      setCorrectionOpen(false);
      setRequestedName("");
      setCorrectionReason("");
      setLegalFile(null);
      void qc.invalidateQueries({ queryKey: ["name-correction-active", data.userId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Permohonan koreksi nama gagal dikirim."),
  });

  const accessLogs = useQuery({
    queryKey: ["my-data-access-logs", data.userId],
    enabled: pdpOpen,
    queryFn: async () => {
      const { data: rows, error } = await rpcClient.rpc("get_my_data_access_logs");
      if (error) throw error;
      return (rows ?? []) as Array<{ accessor_name: string; accessor_role: string; access_type: string; resource_path: string | null; access_reason: string; metadata: Record<string, unknown>; accessed_at: string }>;
    },
  });

  const playerProfile = useQuery({
    queryKey: ["my-player-profile", data.userId],
    queryFn: async () => {
      const { data: player, error } = await rpcClient
        .from("players")
        .select("id,primary_position,secondary_position,preferred_foot,height_cm,weight_kg,status")
        .eq("user_id", data.userId)
        .maybeSingle();
      if (error) throw error;
      return player;
    },
  });

  const coachProfile = useQuery({
    queryKey: ["my-coach-profile", data.userId],
    queryFn: async () => {
      const { data: coach, error } = await rpcClient
        .from("coaches")
        .select("id,apssi_kta_number,highest_license,specialization,coaching_philosophy,years_of_experience,status,rejection_reason,verified_at")
        .eq("user_id", data.userId)
        .maybeSingle();
      if (error) throw error;
      return coach;
    },
  });

  const refereeProfile = useQuery({
    queryKey: ["my-referee-profile", data.userId],
    queryFn: async () => {
      const { data: referee, error } = await rpcClient
        .from("referees")
        .select("id,registration_number,status,highest_license_level,total_matches_officiated,regency_id,created_at,regencies(id,name)")
        .eq("user_id", data.userId)
        .maybeSingle();
      if (error) throw error;
      return referee;
    },
  });

  const refereeLicenses = useQuery({
    queryKey: ["my-referee-licenses", refereeProfile.data?.id],
    enabled: Boolean(refereeProfile.data?.id),
    queryFn: async () => {
      const { data: licenses, error } = await rpcClient
        .from("referee_licenses")
        .select("id,license_level,certificate_number,issued_date,expiry_date,verification_status,rejection_reason,certificate_file_path,reviewed_at")
        .eq("referee_id", refereeProfile.data!.id)
        .order("issued_date", { ascending: false });
      if (error) throw error;
      return licenses ?? [];
    },
  });

  const refereeAssignments = useQuery({
    queryKey: ["my-referee-assigned-matches", data.userId],
    enabled: Boolean(refereeProfile.data?.id),
    queryFn: async () => {
      const { data: matches, error } = await rpcClient.rpc("get_referee_assigned_matches");
      if (error) throw error;
      return (matches ?? []) as Array<{ match_id: string; match_number: number; round_name: string; match_date: string; venue: string | null; status: string; home_score: number | null; away_score: number | null; competition_name: string; home_team_name: string; away_team_name: string; my_role: string; report_status: string; report_number: string | null }>;
    },
  });

  const refereeRegencies = useQuery({
    queryKey: ["referee-registration-regencies"],
    queryFn: async () => {
      const { data: regencies, error } = await rpcClient
        .from("regencies")
        .select("id,name")
        .eq("is_active", true)
        .order("name", { ascending: true });
      if (error) throw error;
      return regencies ?? [];
    },
  });

  const registerRefereeMutation = useMutation({
    mutationFn: async () => {
      if (!selectedRefereeRegencyId) throw new Error("Pilih kabupaten/kota wilayah tugas wasit.");
      const { error } = await rpcClient.rpc("register_referee_profile", { _regency_id: selectedRefereeRegencyId });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Profil perangkat pertandingan wasit berhasil didaftarkan.");
      void qc.invalidateQueries({ queryKey: ["my-referee-profile", data.userId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Pendaftaran profil wasit gagal."),
  });

  const submitRefereeLicenseMutation = useMutation({
    mutationFn: async () => {
      if (!refereeProfile.data?.id) throw new Error("Daftarkan profil wasit terlebih dahulu.");
      const certificateError = validateRefereeCertificateNumber(refereeCertificateNumber);
      if (certificateError) throw new Error(certificateError);
      const dateError = validateRefereeLicenseDates(refereeIssuedDate, refereeExpiryDate || null);
      if (dateError) throw new Error(dateError);
      if (!refereeCertificateFile) throw new Error("Berkas sertifikat lisensi wajib diunggah.");
      if (refereeCertificateFile.size > 5 * 1024 * 1024) throw new Error("Berkas sertifikat maksimal 5 MB.");
      if (!["image/jpeg", "image/png", "application/pdf"].includes(refereeCertificateFile.type)) {
        throw new Error("Format sertifikat harus JPG, PNG, atau PDF.");
      }
      const extension = refereeCertificateFile.name.split(".").pop()?.toLowerCase() ?? "pdf";
      const fileBuffer = await refereeCertificateFile.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", fileBuffer);
      const fileHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const filePath = `${data.userId}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("referee-certificates").upload(filePath, refereeCertificateFile, {
        cacheControl: "3600",
        upsert: false,
        contentType: refereeCertificateFile.type,
      });
      if (uploadError) throw new Error("Gagal mengunggah berkas sertifikat lisensi wasit.");
      const { error } = await rpcClient.rpc("submit_referee_license", {
        _license_level: refereeLicenseLevel,
        _cert_number: refereeCertificateNumber.trim(),
        _issued_date: refereeIssuedDate,
        _expiry_date: refereeExpiryDate || null,
        _file_path: filePath,
        _file_hash: fileHash,
      });
      if (error) {
        if ((error as any).code === "23505") throw new Error("Sertifikat ini sudah pernah didaftarkan dalam sistem.");
        throw error;
      }
    },
    onSuccess: () => {
      toast.success("Pengajuan lisensi wasit berhasil dikirim.");
      setRefereeLicenseDialogOpen(false);
      setRefereeCertificateNumber("");
      setRefereeIssuedDate("");
      setRefereeExpiryDate("");
      setRefereeCertificateFile(null);
      void qc.invalidateQueries({ queryKey: ["my-referee-licenses", refereeProfile.data?.id] });
      void qc.invalidateQueries({ queryKey: ["my-referee-profile", data.userId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Pengajuan lisensi wasit gagal."),
  });

  const coachLicenses = useQuery({
    queryKey: ["my-coach-licenses", coachProfile.data?.id],
    enabled: Boolean(coachProfile.data?.id),
    queryFn: async () => {
      const { data: licenses, error } = await rpcClient
        .from("coach_licenses")
        .select("id,license_level,issuing_body,certificate_number,issued_date,expiry_date,verification_status,rejection_reason")
        .eq("coach_id", coachProfile.data!.id)
        .order("issued_date", { ascending: false });
      if (error) throw error;
      return licenses ?? [];
    },
  });

  const coachProfileMutation = useMutation({
    mutationFn: async () => {
      const experience = Number(coachExperience);
      const experienceError = validateCoachingExperience(experience);
      if (experienceError) throw new Error(experienceError);
      const { error } = await rpcClient.rpc("register_coach_profile", {
        _specialization: coachSpecialization,
        _coaching_philosophy: coachPhilosophy.trim() || null,
        _years_of_experience: experience,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Profil pelatih berhasil didaftarkan.");
      void qc.invalidateQueries({ queryKey: ["my-coach-profile", data.userId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Pendaftaran profil pelatih gagal."),
  });

  const submitLicenseMutation = useMutation({
    mutationFn: async () => {
      if (!coachProfile.data?.id) throw new Error("Daftarkan profil pelatih terlebih dahulu.");
      const certificateError = validateCertificateNumber(certificateNumber);
      if (certificateError) throw new Error(certificateError);
      const dateError = validateLicenseDates(issuedDate, expiryDate || null);
      if (dateError) throw new Error(dateError);
      if (!certificateFile) throw new Error("Berkas sertifikat lisensi wajib diunggah.");
      if (certificateFile.size > 5 * 1024 * 1024) throw new Error("Berkas sertifikat maksimal 5 MB.");
      if (!["image/jpeg", "image/png", "application/pdf"].includes(certificateFile.type)) {
        throw new Error("Format sertifikat harus JPG, PNG, atau PDF.");
      }

      const extension = certificateFile.name.split(".").pop()?.toLowerCase() ?? "pdf";
      const fileBuffer = await certificateFile.arrayBuffer();
      const digest = await crypto.subtle.digest("SHA-256", fileBuffer);
      const certificateHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const path = `${data.userId}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage.from("coach-certificates").upload(path, certificateFile, {
        cacheControl: "3600",
        upsert: false,
        contentType: certificateFile.type,
      });
      if (uploadError) throw new Error("Gagal mengunggah berkas sertifikat lisensi.");

      const { error } = await rpcClient.rpc("submit_coach_license", {
        _coach_id: coachProfile.data.id,
        _license_level: licenseLevel,
        _issuing_body: licenseIssuer.trim() || "PSSI / AFC",
        _certificate_number: certificateNumber.trim(),
        _certificate_hash: certificateHash,
        _certificate_file_path: path,
        _issued_date: issuedDate,
        _expiry_date: expiryDate || null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Pengajuan lisensi kepelatihan dikirim.");
      setLicenseDialogOpen(false);
      setCertificateNumber("");
      setIssuedDate("");
      setExpiryDate("");
      setCertificateFile(null);
      void qc.invalidateQueries({ queryKey: ["my-coach-licenses", coachProfile.data?.id] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Pengajuan lisensi gagal dikirim."),
  });

  const [teamId, setTeamId] = useState("");
  const [jerseyNumber, setJerseyNumber] = useState("");
  const [registrationPosition, setRegistrationPosition] = useState("MF");
  const [guardianConsentId, setGuardianConsentId] = useState("");
  const playerAge = data.identityVerification?.birth_date ? calculateAge(data.identityVerification.birth_date) : null;
  const isMinorPlayer = playerAge !== null && playerAge < 18;

  const [coachSpecialization, setCoachSpecialization] = useState("Head Coach");
  const [coachExperience, setCoachExperience] = useState("0");
  const [coachPhilosophy, setCoachPhilosophy] = useState("");
  const [licenseDialogOpen, setLicenseDialogOpen] = useState(false);
  const [licenseLevel, setLicenseLevel] = useState<CoachLicenseLevel>("d_national");
  const [licenseIssuer, setLicenseIssuer] = useState("PSSI / AFC");
  const [certificateNumber, setCertificateNumber] = useState("");
  const [issuedDate, setIssuedDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [certificateFile, setCertificateFile] = useState<File | null>(null);

  const handleDownloadTransferPdf = async (transfer: any) => {
    try {
      const fromOrg = Array.isArray(transfer.from_organization) ? transfer.from_organization[0]?.name : transfer.from_organization?.name;
      const toOrg = Array.isArray(transfer.to_organization) ? transfer.to_organization[0]?.name : transfer.to_organization?.name;
      const fromTeam = Array.isArray(transfer.from_team) ? transfer.from_team[0]?.name : transfer.from_team?.name;
      const toTeam = Array.isArray(transfer.to_team) ? transfer.to_team[0]?.name : transfer.to_team?.name;

      await exportTransferRecommendationPdf({
        transferId: transfer.id,
        playerName: data.profile?.full_name ?? "Atlet APSSI-BolaID",
        footballIdCode: data.footballId?.code ?? "-",
        playerAge: playerAge ?? 0,
        movementType: transfer.movement_type,
        fromTeamName: fromTeam ?? "Tim Asal",
        fromOrgName: fromOrg ?? "Klub Asal",
        toTeamName: toTeam ?? "Tim Tujuan",
        toOrgName: toOrg ?? "Klub Tujuan",
        targetJerseyNumber: transfer.target_jersey_number,
        targetPosition: transfer.target_position ?? "-",
        tournamentName: transfer.tournament_name,
        loanStartDate: transfer.loan_start_date,
        loanEndDate: transfer.loan_end_date,
        applicantNotes: transfer.applicant_notes,
        originNotes: transfer.origin_notes,
        approvedAt: transfer.resolved_at,
      });
      toast.success("Surat rekomendasi mutasi/peminjaman berhasil diunduh.");
    } catch (err: any) {
      toast.error(err?.message ?? "Gagal membuat dokumen PDF mutasi.");
    }
  };

  const managedOrganizations = useQuery({
    queryKey: ["my-managed-organizations"],
    queryFn: async () => {
      const { data: organizations, error } = await rpcClient.rpc("get_my_managed_organizations");
      if (error) throw error;
      return organizations ?? [];
    },
  });

  const guardianConsents = useQuery({
    queryKey: ["my-guardian-consents-for-player", data.userId],
    enabled: isMinorPlayer,
    queryFn: async () => {
      const { data: consents, error } = await rpcClient.rpc("get_my_guardian_consents_for_player");
      if (error) throw error;
      return (consents ?? []) as Array<{ consent_id: string; guardian_name: string; relationship: string; granted_at: string; guardian_verified: boolean }>;
    },
  });

  const availableTeams = useQuery({
    queryKey: ["available-player-teams"],
    queryFn: async () => {
      const { data: teams, error } = await rpcClient
        .from("teams")
        .select("id,name,organization_id,organizations(name,kind),age_categories(code,name)")
        .eq("is_active", true)
        .order("name");
      if (error) throw error;
      return teams ?? [];
    },
  });

  const registrationHistory = useQuery({
    queryKey: ["my-player-registration-history", data.userId, playerProfile.data?.id],
    enabled: Boolean(playerProfile.data?.id),
    queryFn: async () => {
      const { data: registrations, error } = await rpcClient
        .from("player_registrations")
        .select("id,status,jersey_number,position,registration_type,loan_end_date,registered_at,teams(name,organizations(name))")
        .eq("player_id", playerProfile.data!.id)
        .order("registered_at", { ascending: false });
      if (error) throw error;
      return registrations ?? [];
    },
  });

  const myTransfers = useQuery({
    queryKey: ["my-player-transfers", playerProfile.data?.id],
    enabled: Boolean(playerProfile.data?.id),
    queryFn: async () => {
      const { data: transfers, error } = await rpcClient
        .from("player_transfers")
        .select(`
          id,
          movement_type,
          target_jersey_number,
          target_position,
          tournament_name,
          loan_start_date,
          loan_end_date,
          status,
          applicant_notes,
          origin_notes,
          created_at,
          resolved_at,
          from_organization:organizations!from_organization_id(name),
          to_organization:organizations!to_organization_id(name),
          from_team:teams!from_team_id(name),
          to_team:teams!to_team_id(name)
        `)
        .eq("player_id", playerProfile.data!.id)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return transfers ?? [];
    },
  });

  const registerTeamMutation = useMutation({
    mutationFn: async () => {
      if (!teamId) throw new Error("Pilih tim atau kategori umur terlebih dahulu.");
      if (isMinorPlayer && !guardianConsents.data?.some((consent) => consent.consent_id === guardianConsentId && consent.guardian_verified)) {
        throw new Error("Pilih persetujuan wali sah yang masih berlaku dan terverifikasi.");
      }
      const jersey = jerseyNumber.trim() ? Number(jerseyNumber) : null;
      if (jersey !== null && (!Number.isInteger(jersey) || jersey < 1 || jersey > 99)) {
        throw new Error("Nomor punggung harus antara 1 sampai 99.");
      }
      const { error } = await rpcClient.rpc("register_player_to_team", {
        _team_id: teamId,
        _user_id: data.userId,
        _jersey_number: jersey,
        _position: registrationPosition,
        _guardian_consent_id: isMinorPlayer ? guardianConsentId || null : null,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Permohonan registrasi ke tim dikirim.");
      setTeamId("");
      setJerseyNumber("");
      setGuardianConsentId("");
      void qc.invalidateQueries({ queryKey: ["my-player-registration-history", data.userId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Registrasi tim gagal dikirim."),
  });

  const consents = useQuery({
    queryKey: ["my-consents", data.userId],
    queryFn: async () => {
      const { data: rows, error } = await rpcClient
        .from("consents")
        .select("id,consent_type,status,terms_version,granted_at,revoked_at")
        .eq("user_id", data.userId)
        .order("granted_at", { ascending: false });
      if (error) throw error;
      return rows ?? [];
    },
  });

  const safeguardingReports = useQuery({
    queryKey: ["my-safeguarding-reports", data.userId],
    queryFn: async () => {
      const { data: rows, error } = await rpcClient.rpc("get_my_safeguarding_reports");
      if (error) throw error;
      return (rows ?? []) as Array<{
        id: string;
        report_number: string;
        incident_category: string;
        incident_date: string | null;
        reported_person_name: string;
        reported_person_role: string;
        urgency: string;
        status: string;
        created_at: string;
        resolution_notes: string | null;
      }>;
    },
  });

  const revokeConsentMutation = useMutation({
    mutationFn: async () => {
      if (!selectedConsentForRevoke) throw new Error("Pilih persetujuan yang akan dicabut.");
      const validation = validateRevocationReason(revocationReason);
      if (!validation.valid) throw new Error(validation.error);
      const { error } = await rpcClient.rpc("revoke_consent", {
        _consent_id: selectedConsentForRevoke.id,
        _reason: revocationReason.trim(),
      });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Persetujuan berhasil dicabut. Pemrosesan terkait akan dihentikan sesuai ketentuan yang berlaku.");
      setSelectedConsentForRevoke(null);
      setRevocationReason("");
      void qc.invalidateQueries({ queryKey: ["my-consents", data.userId] });
      void qc.invalidateQueries({ queryKey: myIdentityQuery.queryKey });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Pencabutan persetujuan gagal."),
  });

  const submitSafeguardingMutation = useMutation({
    mutationFn: async () => {
      const age = victimApproxAge.trim() ? Number(victimApproxAge) : null;
      const validation = validateSafeguardingInput({
        reported_person_name: reportedPersonName,
        description: incidentDescription,
        incident_category: incidentCategory,
        urgency: reportUrgency,
        victim_approx_age: age,
      });
      if (!validation.valid) throw new Error(validation.error);
      const { data: result, error } = await rpcClient.rpc("submit_safeguarding_report", {
        _is_anonymous: reportAnonymous,
        _reporter_contact_info: reportContactInfo.trim() || null,
        _incident_category: incidentCategory,
        _incident_date: incidentDate || null,
        _incident_location: incidentLocation.trim() || null,
        _reported_person_name: reportedPersonName.trim(),
        _reported_person_role: reportedPersonRole,
        _organization_id: null,
        _victim_approx_age: age,
        _description: incidentDescription.trim(),
        _urgency: reportUrgency,
      });
      if (error) throw error;
      return result as { report_number?: string } | null;
    },
    onSuccess: (result) => {
      setSafeguardingOpen(false);
      setReportSuccessNumber(result?.report_number ?? "Nomor laporan belum tersedia");
      setReportContactInfo("");
      setIncidentCategory("other");
      setIncidentDate("");
      setIncidentLocation("");
      setReportedPersonName("");
      setReportedPersonRole("coach");
      setVictimApproxAge("");
      setIncidentDescription("");
      setReportUrgency("medium");
      setReportAnonymous(false);
      void qc.invalidateQueries({ queryKey: ["my-safeguarding-reports", data.userId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Laporan safeguarding gagal dikirim."),
  });

  const requestOtp = useMutation({
    mutationFn: async () => {
      const normalized = normalizeIndonesianPhone(phone);
      const validationError = validateIndonesianPhone(normalized);
      if (validationError) throw new Error(validationError);
      const { data, error } = await rpcClient.rpc("request_phone_verification_otp", { _phone: normalized });
      if (error) throw error;
      const payload = data as unknown as { pilot_code?: string } | null;
      setPilotOtpCode(payload?.pilot_code ?? "");
      setOtpStep("code");
      setOtpCountdown(60);
      return Boolean(payload?.pilot_code);
    },
    onSuccess: (pilot) => toast.success(pilot ? "Kode OTP pilot tersedia pada dialog." : "Kode OTP dikirim."),
    onError: (error) => toast.error(error instanceof Error ? error.message : "Kode OTP gagal dikirim."),
  });

  const verifyOtp = useMutation({
    mutationFn: async () => {
      const validationError = validateOtpCode(otpCode);
      if (validationError) throw new Error(validationError);
      const normalized = normalizeIndonesianPhone(phone);
      const { error } = await rpcClient.rpc("verify_phone_verification_otp", { _phone: normalized, _code: otpCode });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Nomor telepon berhasil diverifikasi.");
      setOtpOpen(false);
      setOtpStep("phone");
      setOtpCode("");
      setPilotOtpCode("");
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Verifikasi OTP gagal."),
  });

  const cancelCorrection = useMutation({
    mutationFn: async (requestId: string) => {
      const { error } = await rpcClient
        .from("name_correction_requests")
        .update({ status: "cancelled", updated_at: new Date().toISOString() })
        .eq("id", requestId);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Pengajuan koreksi nama dibatalkan.");
      void qc.invalidateQueries({ queryKey: ["name-correction-active", data.userId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Pengajuan belum dapat dibatalkan."),
  });

  const save = useMutation({
    mutationFn: async () => {
      const name = fullName.trim();
      if (name.length < 2) throw new Error("Nama minimal 2 karakter.");
      const nameError = profileNameChangeError({
        currentName: data.profile?.full_name ?? "",
        nextName: name,
        locked: identityLocked,
      });
      if (nameError) throw new Error(nameError);
      let normalizedPhone: string | null = null;
      if (phone.trim()) {
        normalizedPhone = normalizeIndonesianPhone(phone);
        const phoneError = validateIndonesianPhone(normalizedPhone);
        if (phoneError) throw new Error(phoneError);
      }
      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: name,
          phone: normalizedPhone,
          phone_verified: normalizedPhone === normalizeIndonesianPhone(data.profile?.phone ?? "") && Boolean(data.profile?.phone_verified),
          phone_verified_at: normalizedPhone === normalizeIndonesianPhone(data.profile?.phone ?? "") ? data.profile?.phone_verified_at ?? null : null,
          regency: regency || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", data.userId);
      if (error) throw new Error("Gagal menyimpan profil.");
    },
    onSuccess: () => {
      toast.success("Profil disimpan");
      void qc.invalidateQueries({ queryKey: ["me"] });
    },
    onError: (e) => toast.error(e instanceof Error ? e.message : "Gagal menyimpan"),
  });

  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    void navigate({ to: "/auth", replace: true });
  }

  return (
    <div>
      <PageHeader title="Akun Saya" subtitle={data.email} />
      <div className="lg:grid lg:grid-cols-12 lg:gap-8">
      <form
        className="space-y-4 px-5 pt-5 lg:col-span-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="full_name">Nama lengkap</Label>
            {identityLocked ? (
              <span className="inline-flex items-center gap-1 rounded-sm bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-800">
                <LockKeyhole className="size-3" aria-hidden /> Identitas Terverifikasi
              </span>
            ) : null}
          </div>
          <Input id="full_name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="h-12 bg-card" maxLength={100} readOnly={identityLocked} />
          {identityLocked ? (
            <div className="space-y-2">
              <p className="text-xs text-muted-foreground">Nama lengkap telah dikunci sesuai dokumen resmi.</p>
              <Button type="button" variant="link" className="h-auto p-0 text-xs" onClick={() => setCorrectionOpen(true)}>
                Ajukan Koreksi Nama Resmi
              </Button>
              {activeCorrection.data ? (
                <div className="rounded-lg border border-amber-300/60 bg-amber-50 p-3 text-sm text-amber-950">
                  <p>Permohonan koreksi nama menjadi "{activeCorrection.data.requested_name}" sedang ditinjau oleh Admin Provinsi.</p>
                  <Button type="button" variant="outline" size="sm" className="mt-2" disabled={cancelCorrection.isPending} onClick={() => cancelCorrection.mutate(activeCorrection.data!.id)}>
                    {cancelCorrection.isPending ? "Membatalkan…" : "Batalkan Pengajuan"}
                  </Button>
                </div>
              ) : null}
            </div>
          ) : null}
        </div>
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="phone">Nomor HP</Label>
            {data.profile?.phone_verified ? (
              <span className="inline-flex items-center rounded-sm bg-emerald-100 px-2 py-1 text-xs font-semibold text-emerald-800">✓ Nomor Terverifikasi</span>
            ) : (
              <span className="inline-flex items-center rounded-sm bg-amber-100 px-2 py-1 text-xs font-semibold text-amber-900">Belum Terverifikasi</span>
            )}
          </div>
          <div className="flex gap-2">
            <Input id="phone" inputMode="tel" placeholder="08xxxxxxxxxx" value={phone} onChange={(e) => setPhone(e.target.value)} className="h-12 flex-1 bg-card" />
            <Button type="button" variant="outline" className="h-12 px-3" onClick={() => { setOtpStep("phone"); setOtpCode(""); setOtpOpen(true); }}>
              Verifikasi Sekarang
            </Button>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="regency">Kabupaten/Kota</Label>
          <Select value={regency} onValueChange={setRegency}>
            <SelectTrigger id="regency" className="h-12 w-full bg-card"><SelectValue placeholder="Pilih kabupaten/kota" /></SelectTrigger>
            <SelectContent>
              {REGENCIES.map((r) => <SelectItem key={r} value={r}>{r}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
        <Button type="submit" className="h-12 w-full" disabled={save.isPending}>
          {save.isPending ? "Menyimpan…" : "Simpan profil"}
        </Button>
      </form>

      <div className="px-5 pt-8 lg:col-span-7">
        <Link to="/verifikasi-identitas" className="flex min-h-12 items-center justify-between rounded-xl border bg-card px-4 text-sm font-semibold text-foreground">
          Verifikasi identitas <span aria-hidden className="text-accent">→</span>
        </Link>
        {data.roles.some((role: string) =>
          ["platform_super_admin", "pssi_provincial_admin", "apssi_provincial_admin", "pssi_regional_admin", "apssi_regional_admin"].includes(role)
        ) ? (
          <Link to="/admin" className="mt-3 flex min-h-12 items-center justify-between rounded-xl border border-primary/25 bg-primary/5 px-4 text-sm font-semibold text-foreground">
            <span className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" aria-hidden />{data.roles.some((role: string) => role.endsWith("_regional_admin")) ? "Portal Cabang Kabupaten / Kota" : "Dashboard Pusat Komando (Command Center)"}</span>
            <span aria-hidden className="text-primary">→</span>
          </Link>
        ) : null}
        {isReviewAdmin(data.roles) ? (
          <Link to="/admin/verifikasi" className="mt-3 flex min-h-12 items-center justify-between rounded-xl border border-primary/25 bg-primary/5 px-4 text-sm font-semibold text-foreground">
            Portal Admin &amp; Verifikasi ID <span aria-hidden className="text-primary">→</span>
          </Link>
        ) : null}
        {data.roles.some((role: string) => ["platform_super_admin", "apssi_provincial_admin", "apssi_regional_admin"].includes(role)) ? (
          <Link to="/admin/pelatih" className="mt-3 flex min-h-12 items-center justify-between rounded-xl border border-amber-500/25 bg-amber-500/10 px-4 text-sm font-semibold text-foreground">
            <span className="flex items-center gap-2"><Award className="size-4 text-amber-500" aria-hidden /> Portal Verifikasi Lisensi Pelatih APSSI</span>
            <span aria-hidden className="text-amber-500">→</span>
          </Link>
        ) : null}
        {(data.roles.some((role: string) => ["platform_super_admin", "pssi_provincial_admin", "apssi_provincial_admin", "apssi_regional_admin"].includes(role)) || managedOrganizations.data?.length) ? (
          <Link to="/admin/kompetisi" className="mt-3 flex min-h-12 items-center justify-between rounded-xl border border-primary/25 bg-primary/5 px-4 text-sm font-semibold text-foreground">
            Portal Panitia Turnamen <span aria-hidden className="text-primary">→</span>
          </Link>
        ) : null}
        {canReviewRefereeLicense(data.roles) ? (
          <Link to="/admin/wasit" className="mt-3 flex min-h-12 items-center justify-between rounded-xl border border-primary/25 bg-primary/5 px-4 text-sm font-semibold text-foreground">
            <span className="flex items-center gap-2"><ShieldCheck className="size-4 text-primary" aria-hidden /> Komite Wasit PSSI</span>
            <span aria-hidden className="text-primary">→</span>
          </Link>
        ) : null}
        {managedOrganizations.data?.length ? (
          <Link to="/klub" className="mt-3 flex min-h-12 items-center justify-between rounded-xl border border-primary/25 bg-primary/5 px-4 text-sm font-semibold text-foreground">
            Portal Klub <span aria-hidden className="text-primary">→</span>
          </Link>
        ) : null}
        <button type="button" className="mt-3 flex min-h-12 w-full items-center justify-between rounded-xl border bg-card px-4 text-left" onClick={() => setPdpOpen(true)}>
          <span className="flex items-center gap-2 text-sm font-semibold"><ShieldCheck className="size-4 text-emerald-700" aria-hidden /> Transparansi Data Pribadi (UU PDP No. 27/2022)</span>
          <span aria-hidden className="text-primary">→</span>
        </button>
        <section className="mt-5 space-y-2" aria-label="Riwayat persetujuan pemrosesan data">
          <h2 className="text-sm font-bold">Persetujuan Pemrosesan Data</h2>
          {consents.isPending ? (
            <p className="text-sm text-muted-foreground">Memuat riwayat persetujuan...</p>
          ) : consents.data?.length === 0 ? (
            <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Belum ada rekam persetujuan.</p>
          ) : consents.data?.map((consent) => (
            <div key={consent.id} className="rounded-lg border bg-card p-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold">{formatConsentType(consent.consent_type)}</p>
                  <p className="mt-1 text-xs text-muted-foreground">Versi {consent.terms_version} · {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date(consent.granted_at))}</p>
                </div>
                <span className={`rounded-sm px-2 py-1 text-xs font-semibold ${consent.status === "granted" ? "bg-emerald-100 text-emerald-800" : "bg-muted text-muted-foreground"}`}>
                  {consent.status === "granted" ? "Aktif" : consent.status}
                </span>
              </div>
              {consent.status === "granted" ? (
                <Button type="button" variant="ghost" size="sm" className="mt-2 text-xs font-semibold text-destructive hover:bg-destructive/10" onClick={() => setSelectedConsentForRevoke({ id: consent.id, consent_type: consent.consent_type })}>
                  Cabut Persetujuan
                </Button>
              ) : null}
            </div>
          ))}
        </section>

        <section className="mt-6 space-y-3" aria-label="Kanal safeguarding">
          <Card className="border-destructive/30">
            <CardHeader className="pb-2">
              <CardTitle className="flex items-center gap-2 text-base"><ShieldAlert className="size-5 text-destructive" />Kanal Rahasia Safeguarding Atlet Anak</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-sm text-muted-foreground">Laporkan insiden pelanggaran atau pelecehan anak secara aman dan tertutup. Laporan ditinjau oleh petugas berwenang.</p>
              <Button type="button" className="w-full sm:w-auto" onClick={() => setSafeguardingOpen(true)}>Buat Laporan Safeguarding</Button>
            </CardContent>
          </Card>

          <div className="space-y-2" aria-label="Daftar tiket aduan saya">
            <h2 className="text-sm font-bold">Daftar Tiket Aduan Saya</h2>
            {safeguardingReports.isPending ? (
              <p className="text-sm text-muted-foreground">Memuat tiket aduan...</p>
            ) : safeguardingReports.isError ? (
              <p className="text-sm text-destructive">Daftar tiket belum dapat dimuat.</p>
            ) : safeguardingReports.data.length === 0 ? (
              <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">Belum ada tiket laporan non-anonim. Simpan nomor tiket untuk laporan anonim.</p>
            ) : safeguardingReports.data.map((report) => (
              <article key={report.id} className="rounded-lg border bg-card p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-mono text-xs font-semibold">{report.report_number}</p>
                    <p className="mt-1 text-sm font-semibold">{SAFEGUARDING_CATEGORIES[report.incident_category as SafeguardingCategory] ?? report.incident_category}</p>
                  </div>
                  <Badge variant="outline">{SAFEGUARDING_STATUS_LABELS[report.status] ?? report.status}</Badge>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">Terlapor: {report.reported_person_name} · {report.incident_date ? new Date(`${report.incident_date}T00:00:00`).toLocaleDateString("id-ID") : "Tanggal tidak dicantumkan"}</p>
                <p className="mt-1 text-xs text-muted-foreground">Urgensi: <span className={SAFEGUARDING_URGENCIES[report.urgency as SafeguardingUrgency]?.colorClass}>{SAFEGUARDING_URGENCIES[report.urgency as SafeguardingUrgency]?.label ?? report.urgency}</span></p>
                {report.resolution_notes ? <p className="mt-2 rounded-md bg-muted/50 p-2 text-sm">Catatan tindak lanjut: {report.resolution_notes}</p> : null}
              </article>
            ))}
          </div>
        </section>
        {playerProfile.data ? (
          <section className="mt-5 space-y-2" aria-label="Data atlet">
            <h2 className="text-sm font-bold">Profil Atlet Saya</h2>
            <div className="grid grid-cols-2 gap-2 rounded-lg border bg-card p-3 text-sm">
              <p><span className="text-muted-foreground">Posisi Utama:</span> <strong>{playerProfile.data.primary_position}</strong></p>
              <p><span className="text-muted-foreground">Posisi Sekunder:</span> <strong>{playerProfile.data.secondary_position ?? "-"}</strong></p>
              <p><span className="text-muted-foreground">Kaki Dominan:</span> <strong>{playerProfile.data.preferred_foot ?? "-"}</strong></p>
              <p><span className="text-muted-foreground">Tinggi/Berat:</span> <strong>{playerProfile.data.height_cm ?? "-"}/{playerProfile.data.weight_kg ?? "-"}</strong></p>
            </div>
          </section>
        ) : null}

        <section className="mt-5 space-y-3" aria-label="Profil kepelatihan">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold"><GraduationCap className="size-4 text-primary" aria-hidden /> Profil Kepelatihan</h2>
            {coachProfile.data ? (
              <Badge variant="outline" className="text-[10px]">
                {coachProfile.data.status === "verified" ? "Terverifikasi" : coachProfile.data.status === "rejected" ? "Ditolak" : "Menunggu Verifikasi"}
              </Badge>
            ) : null}
          </div>

          {coachProfile.isPending ? (
            <p className="text-sm text-muted-foreground">Memuat profil pelatih...</p>
          ) : coachProfile.data ? (
            <div className="space-y-3 rounded-lg border bg-card p-3">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <p><span className="text-muted-foreground">Lisensi Tertinggi:</span> <strong>{formatCoachLicenseLabel(coachProfile.data.highest_license)}</strong></p>
                <p><span className="text-muted-foreground">Spesialisasi:</span> <strong>{coachProfile.data.specialization}</strong></p>
                <p><span className="text-muted-foreground">Pengalaman:</span> <strong>{coachProfile.data.years_of_experience} tahun</strong></p>
                <p><span className="text-muted-foreground">No. KTA APSSI:</span> <strong>{coachProfile.data.apssi_kta_number ?? "Belum diterbitkan"}</strong></p>
              </div>
              {coachProfile.data.coaching_philosophy ? (
                <p className="rounded-md bg-muted/50 p-2 text-xs text-muted-foreground"><Briefcase className="mr-1 inline size-3.5" aria-hidden />{coachProfile.data.coaching_philosophy}</p>
              ) : null}
              {coachProfile.data.rejection_reason ? (
                <p className="rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive">Alasan penolakan: {coachProfile.data.rejection_reason}</p>
              ) : null}

              {coachProfile.data.status === "verified" ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-9 w-full gap-1.5 border-amber-400/40 bg-amber-400/10 text-amber-900 hover:bg-amber-400/20 dark:text-amber-300"
                  onClick={() => setCoachCardOpen(true)}
                >
                  <Award className="size-4" aria-hidden /> Buka KTA Digital Pelatih APSSI
                </Button>
              ) : null}

              <Button type="button" variant="outline" size="sm" className="h-9 w-full gap-1.5" onClick={() => setLicenseDialogOpen(true)}>
                <PlusCircle className="size-4" aria-hidden /> Ajukan Lisensi Baru
              </Button>

              {coachLicenses.isPending ? (
                <p className="text-xs text-muted-foreground">Memuat riwayat lisensi...</p>
              ) : coachLicenses.data?.length ? (
                <div className="space-y-2">
                  {coachLicenses.data.map((license) => (
                    <div key={license.id} className="flex items-start justify-between gap-2 rounded-lg border p-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-sm font-semibold"><Award className="size-4 text-primary" aria-hidden />{formatCoachLicenseLabel(license.license_level)}</p>
                        <p className="mt-1 text-xs text-muted-foreground">{license.issuing_body} · {license.certificate_number}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">
                          Terbit {new Date(`${license.issued_date}T00:00:00`).toLocaleDateString("id-ID")}
                          {license.expiry_date ? ` · s/d ${new Date(`${license.expiry_date}T00:00:00`).toLocaleDateString("id-ID")}` : " · Tidak terbatas"}
                        </p>
                        {license.rejection_reason ? <p className="mt-1 text-xs text-destructive">{license.rejection_reason}</p> : null}
                      </div>
                      <Badge
                        variant={license.verification_status === "verified" ? "default" : license.verification_status === "rejected" ? "destructive" : "secondary"}
                        className="shrink-0 text-[10px]"
                      >
                        {license.verification_status === "verified" ? "Terverifikasi" : license.verification_status === "rejected" ? "Ditolak" : license.verification_status === "expired" ? "Kadaluarsa" : "Menunggu Verifikasi APSSI"}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">Belum ada lisensi kepelatihan yang diajukan.</p>
              )}
            </div>
          ) : (
            <div className="space-y-3 rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Daftarkan profil pelatih untuk mengajukan lisensi dan mendapatkan KTA kepelatihan APSSI.</p>
              <div className="space-y-1.5">
                <Label>Spesialisasi</Label>
                <Select value={coachSpecialization} onValueChange={setCoachSpecialization}>
                  <SelectTrigger className="h-12 w-full bg-background"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {COACH_SPECIALIZATIONS.map((specialization) => <SelectItem key={specialization} value={specialization}>{specialization}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label htmlFor="coach-experience">Pengalaman (tahun)</Label>
                  <Input id="coach-experience" inputMode="numeric" value={coachExperience} onChange={(event) => setCoachExperience(event.target.value.replace(/[^0-9]/g,""))} className="h-12 bg-background" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="coach-philosophy">Filosofi Singkat</Label>
                  <Input id="coach-philosophy" value={coachPhilosophy} onChange={(event) => setCoachPhilosophy(event.target.value)} maxLength={500} className="h-12 bg-background" />
                </div>
              </div>
              <Button type="button" className="h-12 w-full" disabled={coachProfileMutation.isPending} onClick={() => coachProfileMutation.mutate()}>
                {coachProfileMutation.isPending ? "Mendaftarkan…" : "Daftarkan Profil Pelatih"}
              </Button>
            </div>
          )}
        </section>

        <section className="mt-5 space-y-3" aria-label="Profil dan perangkat pertandingan wasit PSSI">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-sm font-bold"><ShieldCheck className="size-4 text-primary" aria-hidden /> Profil &amp; Perangkat Wasit PSSI</h2>
            {refereeProfile.data ? (
              <Badge variant="outline" className="text-[10px]">
                {refereeProfile.data.status === "verified" ? "Terverifikasi" : refereeProfile.data.status === "rejected" ? "Ditolak" : refereeProfile.data.status === "pending" ? "Menunggu Verifikasi" : refereeProfile.data.status}
              </Badge>
            ) : null}
          </div>

          {refereeProfile.isPending ? (
            <p className="text-sm text-muted-foreground">Memuat profil wasit...</p>
          ) : refereeProfile.data ? (
            <div className="space-y-3 rounded-lg border bg-card p-3">
              <div className="grid grid-cols-2 gap-2 text-sm">
                <p><span className="text-muted-foreground">Lisensi Tertinggi:</span> <strong>{formatRefereeLicense(refereeProfile.data.highest_license_level)}</strong></p>
                <p><span className="text-muted-foreground">Wilayah Tugas:</span> <strong>{Array.isArray(refereeProfile.data.regencies) ? refereeProfile.data.regencies[0]?.name : (refereeProfile.data.regencies as any)?.name ?? "Belum dipilih"}</strong></p>
                <p><span className="text-muted-foreground">Pertandingan:</span> <strong>{refereeProfile.data.total_matches_officiated} laga</strong></p>
                <p><span className="text-muted-foreground">Nomor Registrasi:</span> <strong className="font-mono">{refereeProfile.data.registration_number ?? "Belum diterbitkan"}</strong></p>
              </div>

              {refereeProfile.data.status === "verified" ? (
                <Button type="button" variant="outline" size="sm" className="h-9 w-full gap-1.5 border-primary/30 bg-primary/5" onClick={() => setRefereeCardOpen(true)}>
                  <ShieldCheck className="size-4" aria-hidden /> Buka KTA Digital Wasit PSSI
                </Button>
              ) : null}

              <Button type="button" variant="outline" size="sm" className="h-9 w-full gap-1.5" onClick={() => setRefereeLicenseDialogOpen(true)}>
                <PlusCircle className="size-4" aria-hidden /> Ajukan Lisensi Wasit PSSI Baru
              </Button>

              {refereeLicenses.isPending ? (
                <p className="text-xs text-muted-foreground">Memuat riwayat lisensi wasit...</p>
              ) : refereeLicenses.data?.length ? (
                <div className="space-y-2">
                  {refereeLicenses.data.map((license) => (
                    <div key={license.id} className="flex items-start justify-between gap-2 rounded-lg border p-3">
                      <div className="min-w-0">
                        <p className="flex items-center gap-1.5 text-sm font-semibold"><ShieldCheck className="size-4 text-primary" aria-hidden />{formatRefereeLicense(license.license_level)}</p>
                        <p className="mt-1 text-xs text-muted-foreground">No. {license.certificate_number}</p>
                        <p className="mt-0.5 text-[11px] text-muted-foreground">Terbit {new Date(`${license.issued_date}T00:00:00`).toLocaleDateString("id-ID")}{license.expiry_date ? ` · s/d ${new Date(`${license.expiry_date}T00:00:00`).toLocaleDateString("id-ID")}` : " · Tidak terbatas"}</p>
                        {license.rejection_reason ? <p className="mt-1 text-xs text-destructive">Alasan: {license.rejection_reason}</p> : null}
                      </div>
                      <Badge variant={license.verification_status === "verified" ? "default" : license.verification_status === "rejected" ? "destructive" : "secondary"} className="shrink-0 text-[10px]">
                        {license.verification_status === "verified" ? "Terverifikasi" : license.verification_status === "rejected" ? "Ditolak" : "Menunggu"}
                      </Badge>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="rounded-lg border border-dashed p-3 text-xs text-muted-foreground">Belum ada lisensi wasit yang diajukan.</p>
              )}
            </div>
          ) : (
            <div className="space-y-3 rounded-lg border bg-card p-3">
              <p className="text-xs text-muted-foreground">Daftarkan profil perangkat pertandingan untuk mengajukan lisensi dan mendapatkan KTA Wasit PSSI.</p>
              <div className="space-y-1.5">
                <Label>Wilayah Kabupaten/Kota Tugas</Label>
                <Select value={selectedRefereeRegencyId} onValueChange={setSelectedRefereeRegencyId}>
                  <SelectTrigger className="h-12 w-full bg-background"><SelectValue placeholder="Pilih wilayah tugas" /></SelectTrigger>
                  <SelectContent>
                    {refereeRegencies.data?.map((regency) => <SelectItem key={regency.id} value={regency.id}>{regency.name}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <Button type="button" className="h-12 w-full" disabled={registerRefereeMutation.isPending} onClick={() => registerRefereeMutation.mutate()}>
                {registerRefereeMutation.isPending ? "Mendaftarkan..." : "Daftarkan Profil Wasit"}
              </Button>
            </div>
          )}
        </section>

        {refereeProfile.data ? (
          <section className="mt-5 space-y-3" aria-label="Jadwal tugas pertandingan saya">
            <div className="flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-sm font-bold"><CalendarPlus className="size-4 text-primary" aria-hidden /> Jadwal Tugas Pertandingan Saya</h2>
              {refereeAssignments.data?.length ? <Badge variant="outline">{refereeAssignments.data.length} tugas</Badge> : null}
            </div>
            {refereeAssignments.isPending ? (
              <p className="text-xs text-muted-foreground">Memuat tugas pertandingan...</p>
            ) : refereeAssignments.data?.length ? refereeAssignments.data.map((match) => (
              <article key={match.match_id} className="rounded-lg border bg-card p-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold">#{match.match_number} · {match.round_name}</p>
                    <p className="mt-1 text-xs text-muted-foreground">{match.competition_name}</p>
                  </div>
                  <Badge variant={match.status === "completed" ? "default" : "secondary"} className="text-[10px]">{match.status}</Badge>
                </div>
                <p className="mt-3 text-center text-sm font-semibold">{match.home_team_name} {match.status === "completed" ? `${match.home_score ?? 0}-${match.away_score ?? 0}` : "vs"} {match.away_team_name}</p>
                <p className="mt-1 text-center text-xs text-muted-foreground">{new Date(match.match_date).toLocaleString("id-ID")}{match.venue ? ` · ${match.venue}` : ""}</p>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <Badge variant="outline" className="text-[10px]">{match.my_role}</Badge>
                  <Button size="sm" variant="outline" onClick={() => setSelectedBapMatchId(match.match_id)}>Isi / Buka BAP Lapangan</Button>
                </div>
              </article>
            )) : (
              <p className="rounded-lg border border-dashed p-4 text-xs text-muted-foreground">Belum ada pertandingan yang ditugaskan kepada perangkat ini.</p>
            )}
            <MatchBapDialog
              open={Boolean(selectedBapMatchId)}
              onOpenChange={(open) => { if (!open) setSelectedBapMatchId(null); }}
              matchId={selectedBapMatchId}
              canFinalize={refereeAssignments.data?.find((match) => match.match_id === selectedBapMatchId)?.my_role === "Wasit Utama" || refereeAssignments.data?.find((match) => match.match_id === selectedBapMatchId)?.my_role === "Pengawas Pertandingan"}
              onSuccess={() => void refereeAssignments.refetch()}
            />
          </section>
        ) : null}

        {data.footballId?.status === "active" ? (
          <section className="mt-5 space-y-3" aria-label="Pendaftaran ke tim">
            <h2 className="text-sm font-bold">Daftar ke SSB / Klub / Akademi</h2>
            <Select value={teamId} onValueChange={setTeamId}>
              <SelectTrigger className="h-12 w-full bg-card"><SelectValue placeholder="Pilih tim menurut kategori umur" /></SelectTrigger>
              <SelectContent>
                {availableTeams.data?.map((team) => {
                  const orgName = (Array.isArray(team.organizations) ? team.organizations[0]?.name : (team.organizations as any)?.name) ?? "Klub";
                  const catName = (Array.isArray(team.age_categories) ? team.age_categories[0]?.name : (team.age_categories as any)?.name) ?? "";
                  return (
                    <SelectItem key={team.id} value={team.id}>
                      {orgName} · {catName} · {team.name}
                    </SelectItem>
                  );
                })}
              </SelectContent>
            </Select>
            <div className="grid grid-cols-2 gap-2">
              <Select value={registrationPosition} onValueChange={setRegistrationPosition}>
                <SelectTrigger className="h-12 bg-card"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {(["GK", "DF", "MF", "FW"] as const).map((position) => <SelectItem key={position} value={position}>{position}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input inputMode="numeric" placeholder="Nomor punggung" value={jerseyNumber} onChange={(event) => setJerseyNumber(event.target.value.replace(/[^0-9]/g, ""))} className="h-12 bg-card" />
            </div>
            {isMinorPlayer ? (
              <fieldset className="space-y-2 rounded-lg border p-3">
                <legend className="px-1 text-sm font-semibold">Pilih Persetujuan Wali Sah</legend>
                {guardianConsents.data?.filter((consent) => consent.guardian_verified).length ? (
                  guardianConsents.data?.map((consent) => (
                    <label key={consent.consent_id} className="flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm">
                      <input type="radio" name="guardian-consent" value={consent.consent_id} checked={guardianConsentId === consent.consent_id} onChange={() => setGuardianConsentId(consent.consent_id)} className="mt-1 size-4 accent-primary" disabled={!consent.guardian_verified} />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold">{consent.guardian_name} · {consent.relationship}</span>
                        <span className="mt-1 block text-xs text-muted-foreground">Disetujui {new Intl.DateTimeFormat("id-ID", { dateStyle: "medium" }).format(new Date(consent.granted_at))}</span>
                      </span>
                      <span className={`shrink-0 rounded-sm px-2 py-1 text-xs font-semibold ${consent.guardian_verified ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-900"}`}>
                        {consent.guardian_verified ? "Terverifikasi" : "Perlu verifikasi"}
                      </span>
                    </label>
                  ))
                ) : (
                  <Alert>
                    <ShieldCheck className="size-4" aria-hidden />
                    <AlertTitle>Persetujuan wali belum tersedia</AlertTitle>
                    <AlertDescription>
                      Lengkapi otorisasi wali sebelum mendaftar ke tim. <Link to="/verifikasi-identitas" className="font-semibold underline">Buka verifikasi identitas</Link>.
                    </AlertDescription>
                  </Alert>
                )}
              </fieldset>
            ) : null}
            <Button type="button" className="h-12 w-full" disabled={registerTeamMutation.isPending || (isMinorPlayer && !guardianConsents.data?.some((consent) => consent.consent_id === guardianConsentId && consent.guardian_verified))} onClick={() => registerTeamMutation.mutate()}>
              {registerTeamMutation.isPending ? "Mengirim…" : "Ajukan Registrasi Tim"}
            </Button>
            {registrationHistory.data?.length ? (
              <div className="space-y-2">
                <p className="text-xs font-semibold text-muted-foreground">Riwayat keanggotaan</p>
                {registrationHistory.data.map((registration) => {
                  const teamObj = Array.isArray(registration.teams) ? registration.teams[0] : registration.teams;
                  const teamName = teamObj?.name ?? "Tim";
                  const orgObj = Array.isArray(teamObj?.organizations) ? teamObj.organizations[0] : teamObj?.organizations;
                  const orgName = orgObj?.name ? ` (${orgObj.name})` : "";

                  return (
                    <div key={registration.id} className="flex items-center justify-between gap-2 rounded-lg border p-3 text-sm">
                      <div>
                        <p className="font-medium">
                          {teamName}{orgName} · {registration.position ?? "-"} · #{registration.jersey_number ?? "-"}
                        </p>
                        {registration.registration_type === "loan" ? (
                          <Badge variant="secondary" className="mt-1 border-orange-300 bg-orange-100 text-[10px] text-orange-900 hover:bg-orange-100">
                            Pinjaman s/d {registration.loan_end_date ? new Date(`${registration.loan_end_date}T00:00:00`).toLocaleDateString("id-ID") : "-"}
                          </Badge>
                        ) : (
                          <span className="text-[10px] text-muted-foreground">Permanen</span>
                        )}
                      </div>
                      {(() => {
                        const statusBadge = formatRegistrationStatus(registration.status);
                        return <Badge variant={statusBadge.variant} className="text-[11px]">{statusBadge.label}</Badge>;
                      })()}
                    </div>
                  );
                })}
              </div>
            ) : null}

            {myTransfers.data?.length ? (
              <div className="mt-4 space-y-2">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                  <ArrowRightLeft className="size-3.5" aria-hidden /> Permohonan Mutasi & Peminjaman
                </p>
                {myTransfers.data.map((transfer: any) => {
                  const fromOrg = Array.isArray(transfer.from_organization) ? transfer.from_organization[0]?.name : transfer.from_organization?.name;
                  const toOrg = Array.isArray(transfer.to_organization) ? transfer.to_organization[0]?.name : transfer.to_organization?.name;
                  const fromTeam = Array.isArray(transfer.from_team) ? transfer.from_team[0]?.name : transfer.from_team?.name;
                  const toTeam = Array.isArray(transfer.to_team) ? transfer.to_team[0]?.name : transfer.to_team?.name;

                  const statusLabel =
                    transfer.status === "pending_origin"
                      ? { label: "Menunggu Klub Asal", variant: "outline" as const }
                      : transfer.status === "approved"
                        ? { label: "Disetujui", variant: "default" as const }
                        : transfer.status === "completed"
                          ? { label: "Selesai", variant: "secondary" as const }
                          : transfer.status === "rejected"
                            ? { label: "Ditolak", variant: "destructive" as const }
                            : { label: "Dibatalkan", variant: "outline" as const };

                  return (
                    <div key={transfer.id} className="space-y-2 rounded-lg border bg-muted/20 p-3 text-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <Badge variant="outline" className="border-primary/30 text-[10px] font-semibold text-primary">
                            {transfer.movement_type === "loan" ? `Pinjaman Turnamen: ${transfer.tournament_name || "Guest Player"}` : "Mutasi Permanen"}
                          </Badge>
                          <p className="mt-1 text-sm font-semibold">
                            {fromOrg ?? "Klub Asal"} ({fromTeam ?? "-"}) → {toOrg ?? "Klub Tujuan"} ({toTeam ?? "-"})
                          </p>
                          {transfer.movement_type === "loan" && transfer.loan_start_date && transfer.loan_end_date ? (
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              Periode: {new Date(`${transfer.loan_start_date}T00:00:00`).toLocaleDateString("id-ID")} s/d {new Date(`${transfer.loan_end_date}T00:00:00`).toLocaleDateString("id-ID")}
                            </p>
                          ) : null}
                        </div>
                        <Badge variant={statusLabel.variant} className="shrink-0 text-[10px]">{statusLabel.label}</Badge>
                      </div>
                      {transfer.applicant_notes ? (
                        <p className="rounded border bg-background/80 p-2 text-[11px] text-muted-foreground">
                          <span className="font-medium text-foreground">Catatan Pemohon:</span> {transfer.applicant_notes}
                        </p>
                      ) : null}
                      {transfer.origin_notes ? (
                        <p className="rounded border bg-background/80 p-2 text-[11px] text-muted-foreground">
                          <span className="font-medium text-foreground">Catatan Klub Asal:</span> {transfer.origin_notes}
                        </p>
                      ) : null}
                      {(transfer.status === "approved" || transfer.status === "completed") ? (
                        <div className="pt-1">
                          <Button variant="outline" size="sm" className="h-8 w-full gap-1.5 text-xs font-medium text-primary sm:w-auto" onClick={() => void handleDownloadTransferPdf(transfer)}>
                            <Download className="size-3.5" aria-hidden /> Unduh Surat Mutasi / Rekomendasi (PDF)
                          </Button>
                        </div>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            ) : null}
          </section>
        ) : null}

        <h2 className="mt-5 text-sm font-bold">Peran</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {data.roles.length ? data.roles.join(", ") : "Belum ada peran. Peran diberikan melalui persetujuan organisasi."}
        </p>
        <Button variant="outline" className="mt-8 h-12 w-full gap-2 bg-card text-destructive" onClick={() => void signOut()}>
          <LogOut className="size-4" aria-hidden /> Keluar
        </Button>
      </div>
      </div>

      <Dialog open={refereeCardOpen} onOpenChange={setRefereeCardOpen}>
        <DialogContent className="max-w-md p-4">
          <DialogHeader>
            <DialogTitle>KTA Digital Wasit PSSI</DialogTitle>
            <DialogDescription>Kartu Tanda Anggota Perangkat Pertandingan PSSI Sulawesi Selatan</DialogDescription>
          </DialogHeader>
          {refereeProfile.data ? (
            <DigitalRefereeCard
              fullName={data.profile?.full_name ?? "Nama Wasit"}
              avatarUrl={data.profile?.avatar_url ?? null}
              footballIdCode={data.footballId?.code ?? "-"}
              registrationNumber={refereeProfile.data.registration_number}
              highestLicense={refereeProfile.data.highest_license_level}
              regencyName={Array.isArray(refereeProfile.data.regencies) ? refereeProfile.data.regencies[0]?.name : (refereeProfile.data.regencies as any)?.name}
              totalMatchesOfficiated={refereeProfile.data.total_matches_officiated}
              verifiedAt={refereeLicenses.data?.find((license) => license.verification_status === "verified")?.reviewed_at ?? null}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={coachCardOpen} onOpenChange={setCoachCardOpen}>
        <DialogContent className="max-w-md p-4">
          <DialogHeader>
            <DialogTitle>KTA Digital Pelatih APSSI</DialogTitle>
            <DialogDescription>Kartu Tanda Anggota Pelatih Resmi Asosiasi Pelatih Sepak Bola Seluruh Indonesia</DialogDescription>
          </DialogHeader>
          {coachProfile.data ? (
            <DigitalCoachCard
              fullName={data.profile?.full_name ?? "Pelatih APSSI"}
              footballIdCode={data.footballId?.code ?? "-"}
              apssiKtaNumber={coachProfile.data.apssi_kta_number}
              highestLicense={coachProfile.data.highest_license}
              specialization={coachProfile.data.specialization}
              yearsOfExperience={coachProfile.data.years_of_experience}
              verifiedAt={coachProfile.data.verified_at}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <Dialog open={refereeLicenseDialogOpen} onOpenChange={setRefereeLicenseDialogOpen}>
        <DialogContent className="max-h-[92dvh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ajukan Lisensi Wasit PSSI</DialogTitle>
            <DialogDescription>Unggah sertifikat lisensi berjenjang untuk ditinjau Komite Wasit PSSI.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3">
            <div className="space-y-1.5">
              <Label>Tingkat Lisensi</Label>
              <Select value={refereeLicenseLevel} onValueChange={(value) => setRefereeLicenseLevel(value as RefereeLicenseLevel)}>
                <SelectTrigger className="h-12"><SelectValue /></SelectTrigger>
                <SelectContent>{REFEREE_LICENSE_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}><span className="font-semibold">{option.label}</span><span className="ml-2 text-xs text-muted-foreground">{option.desc}</span></SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5"><Label htmlFor="referee-certificate-number">Nomor Sertifikat</Label><Input id="referee-certificate-number" value={refereeCertificateNumber} onChange={(event) => setRefereeCertificateNumber(event.target.value)} className="h-12" /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="referee-issued-date">Tanggal Terbit</Label><Input id="referee-issued-date" type="date" value={refereeIssuedDate} onChange={(event) => setRefereeIssuedDate(event.target.value)} className="h-12" /></div>
              <div className="space-y-1.5"><Label htmlFor="referee-expiry-date">Tanggal Kedaluwarsa</Label><Input id="referee-expiry-date" type="date" value={refereeExpiryDate} onChange={(event) => setRefereeExpiryDate(event.target.value)} className="h-12" /></div>
            </div>
            <div className="space-y-1.5"><Label htmlFor="referee-certificate-file">Berkas Sertifikat (PDF/JPG/PNG, maks. 5 MB)</Label><Input id="referee-certificate-file" type="file" accept="image/jpeg,image/png,application/pdf" onChange={(event) => setRefereeCertificateFile(event.target.files?.[0] ?? null)} /></div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setRefereeLicenseDialogOpen(false)}>Batal</Button>
            <Button type="button" disabled={submitRefereeLicenseMutation.isPending} onClick={() => submitRefereeLicenseMutation.mutate()}>{submitRefereeLicenseMutation.isPending ? "Mengunggah..." : "Ajukan Lisensi"}</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={otpOpen} onOpenChange={setOtpOpen}>
        <DialogContent className="max-h-[92dvh] max-w-md">
          <DialogHeader>
            <DialogTitle>Verifikasi Nomor Telepon</DialogTitle>
            <DialogDescription>Kode OTP digunakan untuk memastikan kepemilikan nomor WhatsApp/telepon.</DialogDescription>
          </DialogHeader>
          {otpStep === "phone" ? (
            <div className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="otp_phone">Nomor WhatsApp/Telepon</Label>
                <Input id="otp_phone" inputMode="tel" value={phone} onChange={(event) => setPhone(event.target.value)} className="h-12" />
              </div>
              <Button type="button" className="h-12 w-full" disabled={requestOtp.isPending} onClick={() => requestOtp.mutate()}>
                {requestOtp.isPending ? "Mengirim…" : "Kirim Kode"}
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              {pilotOtpCode ? (
                <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-center text-sm font-semibold text-amber-950">
                  Kode pilot: <span className="font-mono text-lg tracking-widest">{pilotOtpCode}</span>
                </p>
              ) : null}
              <div className="space-y-2">
                <Label>Masukkan 6 digit OTP</Label>
                <InputOTP maxLength={6} value={otpCode} onChange={setOtpCode}>
                  <InputOTPGroup>
                    {[0, 1, 2, 3, 4, 5].map((index) => <InputOTPSlot key={index} index={index} />)}
                  </InputOTPGroup>
                </InputOTP>
              </div>
              <div className="flex items-center justify-between gap-3">
                <Button type="button" variant="outline" disabled={otpCountdown > 0 || requestOtp.isPending} onClick={() => requestOtp.mutate()}>
                  {otpCountdown > 0 ? `Kirim ulang ${otpCountdown}s` : "Kirim ulang"}
                </Button>
                <Button type="button" disabled={verifyOtp.isPending || otpCode.length !== 6} onClick={() => verifyOtp.mutate()}>
                  {verifyOtp.isPending ? "Memverifikasi…" : "Verifikasi Nomor"}
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={pdpOpen} onOpenChange={setPdpOpen}>
        <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Transparansi Akses Data Pribadi</DialogTitle>
            <DialogDescription>Riwayat 50 akses dokumen sensitif terbaru terhadap akun Anda.</DialogDescription>
          </DialogHeader>
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-950">
            Anda berhak atas transparansi pemrosesan dan riwayat akses seluruh data pribadi Anda.
          </p>
          {accessLogs.isPending ? (
            <p className="text-sm text-muted-foreground">Memuat riwayat akses...</p>
          ) : accessLogs.isError ? (
            <p className="text-sm text-destructive">Riwayat akses belum dapat dimuat.</p>
          ) : accessLogs.data?.length === 0 ? (
            <p className="rounded-lg border border-dashed p-5 text-center text-sm text-muted-foreground">Belum ada riwayat akses dokumen sensitif.</p>
          ) : (
            <ol className="space-y-3">
              {accessLogs.data?.map((log, index) => {
                const accessLabel: Record<string, string> = {
                  view_identity_document: "Pemeriksaan Dokumen KTP/Identitas",
                  view_guardian_document: "Pemeriksaan Berkas Wali/KK/Akta",
                  export_card_pdf: "Ekspor PDF KTA",
                  investigate_duplicate: "Investigasi Duplikat Identitas",
                  audit_review: "Tinjauan Audit",
                };
                return (
                  <li key={`${log.accessed_at}-${index}`} className="rounded-lg border p-4">
                    <p className="text-xs text-muted-foreground">{new Intl.DateTimeFormat("id-ID", { dateStyle: "long", timeStyle: "medium" }).format(new Date(log.accessed_at))}</p>
                    <p className="mt-1 text-sm font-semibold">{log.accessor_name} · {log.accessor_role}</p>
                    <p className="mt-2 text-sm">{accessLabel[log.access_type] ?? log.access_type}</p>
                    <p className="mt-1 text-sm text-muted-foreground">Alasan: {log.access_reason}</p>
                  </li>
                );
              })}
            </ol>
          )}
        </DialogContent>
      </Dialog>

      <Dialog
        open={Boolean(selectedConsentForRevoke)}
        onOpenChange={(open) => { if (!open) { setSelectedConsentForRevoke(null); setRevocationReason(""); } }}
      >
        <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Cabut Persetujuan</DialogTitle>
            <DialogDescription>{selectedConsentForRevoke ? formatConsentType(selectedConsentForRevoke.consent_type) : ""}</DialogDescription>
          </DialogHeader>
          <Alert variant="destructive">
            <AlertTitle>Dampak penarikan persetujuan</AlertTitle>
            <AlertDescription>
              Penarikan persetujuan dicatat sesuai UU No. 27 Tahun 2022 Pasal 40. {selectedConsentForRevoke?.consent_type === "data_processing" ? "Football ID aktif yang terkait akan ditangguhkan dan pemrosesan identitas berdasarkan persetujuan ini dihentikan." : "Pemrosesan yang bergantung pada persetujuan ini akan dihentikan sesuai ketentuan yang berlaku."}
            </AlertDescription>
          </Alert>
          <div className="space-y-2">
            <Label htmlFor="consent-revocation-reason">Alasan pencabutan (minimal 8 karakter)</Label>
            <Textarea id="consent-revocation-reason" value={revocationReason} onChange={(event) => setRevocationReason(event.target.value)} maxLength={1000} />
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSelectedConsentForRevoke(null)}>Batal</Button>
            <Button type="button" variant="destructive" disabled={revokeConsentMutation.isPending} onClick={() => revokeConsentMutation.mutate()}>
              {revokeConsentMutation.isPending ? "Mencabut..." : "Konfirmasi Pencabutan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={safeguardingOpen} onOpenChange={setSafeguardingOpen}>
        <DialogContent className="max-h-[92dvh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Kanal Rahasia Safeguarding</DialogTitle>
            <DialogDescription>Berikan informasi yang diperlukan untuk menindaklanjuti laporan. Hindari memasukkan data pribadi yang tidak relevan.</DialogDescription>
          </DialogHeader>
          <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); submitSafeguardingMutation.mutate(); }}>
            <div className="flex items-start gap-3 rounded-lg border p-3">
              <Checkbox id="report-anonymous" checked={reportAnonymous} onCheckedChange={(checked) => setReportAnonymous(checked === true)} />
              <div className="space-y-1">
                <Label htmlFor="report-anonymous" className="cursor-pointer text-sm font-semibold">Laporkan Secara Anonim (Identitas akun Anda tidak akan dicatat)</Label>
                <p className="text-xs text-muted-foreground">Dalam mode anonim, akun tidak ditautkan pada laporan dan tiket tidak tampil di daftar profil. Simpan nomor laporan setelah dikirim. Informasi kontak yang Anda berikan tetap dapat mengidentifikasi Anda.</p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="report-contact">Kontak rahasia (WhatsApp / email, opsional)</Label>
              <Input id="report-contact" value={reportContactInfo} onChange={(event) => setReportContactInfo(event.target.value)} maxLength={200} placeholder="Nomor WhatsApp atau email" />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Kategori insiden</Label>
                <Select value={incidentCategory} onValueChange={(value) => setIncidentCategory(value as SafeguardingCategory)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>{Object.entries(SAFEGUARDING_CATEGORIES).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Peran pihak terlapor</Label>
                <Select value={reportedPersonRole} onValueChange={(value) => setReportedPersonRole(value as ReportedPersonRole)}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="coach">Pelatih</SelectItem>
                    <SelectItem value="official">Pengurus / Ofisial</SelectItem>
                    <SelectItem value="player">Pemain</SelectItem>
                    <SelectItem value="parent">Orang Tua / Wali</SelectItem>
                    <SelectItem value="referee">Wasit</SelectItem>
                    <SelectItem value="organizer">Panitia</SelectItem>
                    <SelectItem value="other">Lainnya</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5"><Label htmlFor="reported-person-name">Nama pihak terlapor</Label><Input id="reported-person-name" value={reportedPersonName} onChange={(event) => setReportedPersonName(event.target.value)} maxLength={200} /></div>
              <div className="space-y-1.5"><Label htmlFor="victim-age">Perkiraan usia korban (4–25, opsional)</Label><Input id="victim-age" type="number" min={4} max={25} step={1} value={victimApproxAge} onChange={(event) => setVictimApproxAge(event.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="incident-date">Tanggal kejadian (opsional)</Label><Input id="incident-date" type="date" value={incidentDate} onChange={(event) => setIncidentDate(event.target.value)} /></div>
              <div className="space-y-1.5"><Label htmlFor="incident-location">Lokasi kejadian (opsional)</Label><Input id="incident-location" value={incidentLocation} onChange={(event) => setIncidentLocation(event.target.value)} maxLength={300} /></div>
            </div>

            <div className="space-y-1.5">
              <Label>Tingkat urgensi</Label>
              <Select value={reportUrgency} onValueChange={(value) => setReportUrgency(value as SafeguardingUrgency)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{Object.entries(SAFEGUARDING_URGENCIES).map(([value, urgency]) => <SelectItem key={value} value={value}>{urgency.label}</SelectItem>)}</SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="incident-description">Kronologi / kejadian (minimal 20 karakter)</Label>
              <Textarea id="incident-description" value={incidentDescription} onChange={(event) => setIncidentDescription(event.target.value)} minLength={20} maxLength={10000} className="min-h-32" />
            </div>

            <div className="flex flex-col-reverse gap-2 border-t pt-4 sm:flex-row sm:justify-end">
              <Button type="button" variant="outline" onClick={() => setSafeguardingOpen(false)}>Batal</Button>
              <Button type="submit" disabled={submitSafeguardingMutation.isPending}>
                {submitSafeguardingMutation.isPending ? "Mengirim laporan..." : "Kirim Laporan Rahasia"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(reportSuccessNumber)} onOpenChange={(open) => { if (!open) setReportSuccessNumber(null); }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Laporan berhasil dikirim</DialogTitle>
            <DialogDescription>Simpan nomor ini untuk referensi. Laporan anonim tidak dapat ditampilkan kembali pada daftar profil.</DialogDescription>
          </DialogHeader>
          <div className="select-all rounded-lg border bg-muted/40 p-4 text-center font-mono text-sm font-bold" aria-label="Nomor laporan safeguarding">{reportSuccessNumber}</div>
          <DialogFooter><Button type="button" onClick={() => setReportSuccessNumber(null)}>Selesai</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={licenseDialogOpen} onOpenChange={setLicenseDialogOpen}>
        <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ajukan Lisensi Kepelatihan</DialogTitle>
            <DialogDescription>Unggah sertifikat lisensi APSSI/PSSI/AFC untuk ditinjau oleh admin wilayah.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label>Tingkatan Lisensi</Label>
              <Select value={licenseLevel} onValueChange={(value) => setLicenseLevel(value as CoachLicenseLevel)}>
                <SelectTrigger className="h-12 w-full"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.entries({
                    d_national: "Lisensi D Nasional (Grassroots)",
                    c_afc_pssi: "Lisensi C AFC / PSSI",
                    b_afc_pssi: "Lisensi B AFC / PSSI",
                    a_afc_pssi: "Lisensi A AFC / PSSI",
                    pro_afc: "AFC Pro Diploma",
                    gk_level_1: "Pelatih Kiper Level 1",
                    gk_level_2: "Pelatih Kiper Level 2",
                    fitness_level_1: "Pelatih Fisik Level 1",
                  }).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="license-issuer">Lembaga Penerbit</Label>
                <Input id="license-issuer" value={licenseIssuer} onChange={(event) => setLicenseIssuer(event.target.value)} className="h-12" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="certificate-number">Nomor Sertifikat</Label>
                <Input id="certificate-number" value={certificateNumber} onChange={(event) => setCertificateNumber(event.target.value)} className="h-12" />
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="issued-date">Tanggal Terbit</Label>
                <Input id="issued-date" type="date" value={issuedDate} onChange={(event) => setIssuedDate(event.target.value)} className="h-12" />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="expiry-date">Tanggal Berakhir</Label>
                <Input id="expiry-date" type="date" value={expiryDate} onChange={(event) => setExpiryDate(event.target.value)} className="h-12" />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="certificate-file">Berkas Ijazah/Sertifikat</Label>
              <Input id="certificate-file" type="file" accept="application/pdf,image/jpeg,image/png" onChange={(event) => setCertificateFile(event.target.files?.[0] ?? null)} className="h-12" />
              <p className="text-xs text-muted-foreground">JPG, PNG, atau PDF, maksimum 5 MB.</p>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setLicenseDialogOpen(false)}>Batal</Button>
            <Button type="button" disabled={submitLicenseMutation.isPending} onClick={() => submitLicenseMutation.mutate()}>
              {submitLicenseMutation.isPending ? "Mengirim…" : "Ajukan Lisensi"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={correctionOpen} onOpenChange={setCorrectionOpen}>
        <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Ajukan Koreksi Nama Resmi</DialogTitle>
            <DialogDescription>Unggah dokumen hukum yang sah untuk ditinjau Admin Provinsi.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="requested_name">Nama Lengkap Baru</Label>
              <Input id="requested_name" value={requestedName} onChange={(event) => setRequestedName(event.target.value)} maxLength={100} className="h-12" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="correction_reason">Alasan Hukum Perubahan Nama</Label>
              <Textarea id="correction_reason" value={correctionReason} onChange={(event) => setCorrectionReason(event.target.value)} maxLength={1000} className="min-h-28" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="legal_document">Berkas Bukti Hukum</Label>
              <Input id="legal_document" type="file" accept="application/pdf,image/jpeg,image/png" onChange={(event) => setLegalFile(event.target.files?.[0] ?? null)} className="h-12" />
            </div>
            <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
              Perubahan nama hanya dapat disetujui berdasarkan dokumen hukum resmi yang sah.
            </p>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCorrectionOpen(false)}>Batal</Button>
            <Button type="button" disabled={correctionMutation.isPending} onClick={() => correctionMutation.mutate()}>
              {correctionMutation.isPending ? "Mengirim…" : "Kirim Permohonan"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
