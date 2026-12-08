import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { zodValidator } from "@tanstack/zod-adapter";
import { ArrowLeft, LoaderCircle, ShieldAlert } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PageHeader } from "@/components/AppShell";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { canApproveRegistration, canReleaseRegistration, validateJerseyNumber, validateRejectionReason, validateTeamName } from "@/lib/player-management";

const rpcClient = supabase as unknown as SupabaseClient;
const searchSchema = z.object({
  status: z.enum(["pending", "approved", "rejected", "released"]).default("pending").catch("pending"),
  team: z.string().optional(),
  category: z.string().optional(),
});
type QueueRow = {
  registration_id: string;
  team_id: string;
  team_name: string;
  age_category_code: string;
  player_full_name: string;
  player_age: number;
  is_minor: boolean;
  position: string | null;
  requested_jersey: number | null;
  status: string;
  notes: string | null;
  registered_at: string;
  guardian_verified: boolean;
  football_id_code: string;
};

function queueQuery(orgId: string) {
  return {
    queryKey: ["club-queue", orgId],
    queryFn: async (): Promise<QueueRow[]> => {
      const { data, error } = await rpcClient.rpc("get_club_registration_queue", { _organization_id: orgId });
      if (error) throw error;
      return (data ?? []) as QueueRow[];
    },
  };
}

const teamsQuery = (orgId: string) => ({
  queryKey: ["club-teams", orgId],
  queryFn: async () => {
    const { data, error } = await rpcClient
      .from("teams")
      .select("id,name,age_categories(code,name)")
      .eq("organization_id", orgId)
      .eq("is_active", true)
      .order("name");
    if (error) throw error;
    return data ?? [];
  },
});

const ageCategoriesQuery = {
  queryKey: ["club-age-categories"],
  queryFn: async () => {
    const { data, error } = await rpcClient
      .from("age_categories")
      .select("id,code,name,gender")
      .eq("is_active", true)
      .order("min_age");
    if (error) throw error;
    return data ?? [];
  },
};

export const Route = createFileRoute("/_authenticated/klub/$orgId")({
  validateSearch: zodValidator(searchSchema),
  loader: ({ context, params }) => Promise.all([
    context.queryClient.ensureQueryData(queueQuery(params.orgId)),
    context.queryClient.ensureQueryData(teamsQuery(params.orgId)),
    context.queryClient.ensureQueryData(ageCategoriesQuery),
  ]),
  head: () => ({ meta: [{ title: "Antrean Registrasi Klub — APSSI-BolaID" }] }),
  component: ClubOrganizationPortal,
});

function ClubOrganizationPortal() {
  const { orgId } = Route.useParams();
  const { status, team, category } = Route.useSearch();
  const navigate = useNavigate({ from: "/klub/$orgId" });
  const queryClient = useQueryClient();
  const queue = useQuery(queueQuery(orgId));
  const teams = useQuery(teamsQuery(orgId));
  const ageCategories = useQuery(ageCategoriesQuery);
  const [selected, setSelected] = useState<QueueRow | null>(null);
  const [decision, setDecision] = useState<"approved" | "rejected" | "released" | "update_jersey">("approved");
  const [jersey, setJersey] = useState("");
  const [rejectionReason, setRejectionReason] = useState("");
  const [releaseReason, setReleaseReason] = useState("");
  const [createTeamOpen, setCreateTeamOpen] = useState(false);
  const [newTeamName, setNewTeamName] = useState("");
  const [newTeamCategory, setNewTeamCategory] = useState("");
  const [newTeamGender, setNewTeamGender] = useState<"male" | "female" | "mixed">("male");

  function updateSearch(next: { status?: "pending" | "approved" | "rejected" | "released"; team?: string; category?: string }) {
    void navigate({
      search: (previous) => ({
        status: next.status ?? previous.status,
        team: next.team ?? previous.team,
        category: next.category ?? previous.category,
      }),
    });
  }

  const review = useMutation({
    mutationFn: async () => {
      if (!selected) throw new Error("Pilih registrasi yang akan diproses.");
      const needsJersey = decision === "approved" || decision === "update_jersey";
      const number = needsJersey ? Number(jersey) : null;
      if (needsJersey) {
        const validation = validateJerseyNumber(number);
        if (validation) throw new Error(validation);
      }
      if (decision === "approved") {
        if (!canApproveRegistration({ isMinor: selected.is_minor, guardianVerified: selected.guardian_verified })) {
          throw new Error("Pemain anak belum memiliki wali terverifikasi.");
        }
      }
      if (decision === "rejected") {
        const validation = validateRejectionReason(rejectionReason);
        if (validation) throw new Error(validation);
      }
      const reasonText = decision === "rejected"
        ? rejectionReason.trim()
        : decision === "released"
          ? releaseReason.trim() || null
          : null;
      const { error } = await rpcClient.rpc("approve_player_registration", {
        _registration_id: selected.registration_id,
        _action: decision,
        _jersey_number: number,
        _rejection_reason: reasonText,
      });
      if (error) {
        const dbError = error as { code?: string; message?: string };
        if (dbError.code === "23505") throw new Error("Nomor sudah dipakai");
        throw new Error(dbError.message ?? "Keputusan registrasi gagal disimpan.");
      }
    },
    onSuccess: async () => {
      const messages = {
        approved: "Pendaftaran pemain disetujui.",
        rejected: "Pendaftaran pemain ditolak.",
        released: "Pemain dilepas dari tim.",
        update_jersey: "Nomor punggung pemain diperbarui.",
      };
      toast.success(messages[decision]);
      setSelected(null);
      setJersey("");
      setRejectionReason("");
      setReleaseReason("");
      await queryClient.invalidateQueries({ queryKey: ["club-queue", orgId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Keputusan tidak dapat disimpan."),
  });

  const createTeam = useMutation({
    mutationFn: async () => {
      const nameError = validateTeamName(newTeamName);
      if (nameError) throw new Error(nameError);
      if (!newTeamCategory) throw new Error("Pilih kategori umur tim.");
      const { error } = await rpcClient.rpc("create_club_team", {
        _organization_id: orgId,
        _age_category_id: newTeamCategory,
        _name: newTeamName.trim(),
        _gender: newTeamGender,
      });
      if (error) throw error;
    },
    onSuccess: async () => {
      toast.success("Tim baru berhasil dibuat.");
      setCreateTeamOpen(false);
      setNewTeamName("");
      setNewTeamCategory("");
      setNewTeamGender("male");
      await queryClient.invalidateQueries({ queryKey: ["club-teams", orgId] });
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "Tim tidak dapat dibuat."),
  });

  const filteredRows = (queue.data ?? []).filter((row) =>
    row.status === status
    && (!team || row.team_id === team)
    && (!category || row.age_category_code === category),
  );
  const categories = [...new Map((teams.data ?? []).map((item) => {
    const categoryInfo = item.age_categories?.[0];
    return categoryInfo ? [categoryInfo.code, categoryInfo] as const : ["", { code: "", name: "" }] as const;
  })).values()].filter((item) => item.code);

  return (
    <div>
      <PageHeader title="Antrean Registrasi" subtitle="Portal pengelola klub dan SSB" />
      <div className="space-y-4 px-4 py-5 sm:px-6">
        <Link to="/klub" className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-primary">
          <ArrowLeft className="size-4" aria-hidden /> Portal Klub
        </Link>

        <div className="flex gap-2 overflow-x-auto border-b pb-3" role="tablist" aria-label="Status registrasi">
          {(["pending", "approved", "rejected", "released"] as const).map((value) => (
            <Button key={value} type="button" size="sm" variant={status === value ? "default" : "outline"} role="tab" aria-selected={status === value} onClick={() => updateSearch({ status: value })}>
              {value === "pending" ? "Antrean" : value === "approved" ? "Disetujui" : value === "rejected" ? "Ditolak" : "Dilepas"}
            </Button>
          ))}
        </div>

        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]">
          <Select value={team ?? "all"} onValueChange={(value) => updateSearch({ team: value === "all" ? "" : value })}>
            <SelectTrigger className="h-11 bg-card"><SelectValue placeholder="Semua tim" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Semua tim</SelectItem>
              {teams.data?.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}
            </SelectContent>
          </Select>
          <Button type="button" variant="outline" className="h-11" onClick={() => setCreateTeamOpen(true)}>+ Tambah Tim</Button>
          <div className="sm:col-span-2">
            <Select value={category ?? "all"} onValueChange={(value) => updateSearch({ category: value === "all" ? "" : value })}>
              <SelectTrigger className="h-11 bg-card"><SelectValue placeholder="Semua kategori umur" /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Semua kategori umur</SelectItem>
                {categories.map((item) => <SelectItem key={item.code} value={item.code}>{item.code} · {item.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>

        {queue.isPending ? (
          <p className="flex items-center justify-center gap-2 py-12 text-sm text-muted-foreground"><LoaderCircle className="size-4 animate-spin" aria-hidden /> Memuat antrean...</p>
        ) : queue.isError ? (
          <Alert variant="destructive"><ShieldAlert className="size-4" aria-hidden /><AlertTitle>Antrean tidak tersedia</AlertTitle><AlertDescription>{queue.error.message}</AlertDescription></Alert>
        ) : filteredRows.length === 0 ? (
          <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">Tidak ada registrasi pada filter ini.</div>
        ) : (
          <ul className="space-y-3">
            {filteredRows.map((row) => (
              <li key={row.registration_id} className="space-y-3 rounded-lg border bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-semibold">{row.player_full_name}</p>
                    <p className="text-xs text-muted-foreground">{row.team_name} · {row.age_category_code} · Usia {row.player_age} tahun</p>
                  </div>
                  {row.is_minor ? <span className="rounded-sm bg-sky-100 px-2 py-1 text-xs font-semibold text-sky-900">🛡️ Atlet Anak</span> : null}
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                  <span>Posisi: {row.position ?? "Belum ditentukan"}</span>
                  <span>Nomor diminta: {row.requested_jersey ?? "Belum dipilih"}</span>
                  {row.is_minor ? <span>Wali: {row.guardian_verified ? "Terverifikasi" : "Belum terverifikasi"}</span> : null}
                  <span>Status ID: aktif</span>
                </div>
                {row.notes && (status === "rejected" || status === "released") ? (
                  <div className={`rounded-md p-2.5 text-xs ${status === "rejected" ? "bg-destructive/10 text-destructive" : "bg-muted text-muted-foreground"}`}>
                    <span className="font-semibold">{status === "rejected" ? "Alasan Penolakan:" : "Alasan Pelepasan:"}</span> {row.notes}
                  </div>
                ) : null}
                {status === "pending" ? (
                  <div className="flex gap-2 border-t pt-3">
                    <Button type="button" size="sm" disabled={!canApproveRegistration({ isMinor: row.is_minor, guardianVerified: row.guardian_verified })} onClick={() => { setSelected(row); setDecision("approved"); setJersey(row.requested_jersey?.toString() ?? ""); }}>
                      Setujui
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => { setSelected(row); setDecision("rejected"); setRejectionReason(""); }}>
                      Tolak
                    </Button>
                  </div>
                ) : null}
                {status === "approved" ? (
                  <div className="flex gap-2 border-t pt-3">
                    <Button type="button" size="sm" variant="outline" onClick={() => { setSelected(row); setDecision("update_jersey"); setJersey(row.requested_jersey?.toString() ?? ""); }}>
                      Ganti Nomor
                    </Button>
                    {canReleaseRegistration(row.status) ? (
                      <Button type="button" size="sm" variant="destructive" onClick={() => { setSelected(row); setDecision("released"); setReleaseReason(""); }}>
                        Lepas Pemain
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>

      <Dialog open={Boolean(selected)} onOpenChange={(open) => { if (!open) setSelected(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{{
              approved: "Setujui Pendaftaran",
              rejected: "Tolak Pendaftaran",
              released: "Lepas Pemain",
              update_jersey: "Ganti Nomor Punggung",
            }[decision]}</DialogTitle>
            <DialogDescription>{selected?.player_full_name} · {selected?.team_name}</DialogDescription>
          </DialogHeader>
          {decision === "approved" || decision === "update_jersey" ? (
            <div className="space-y-2">
              <Label htmlFor="registration-jersey">Nomor punggung (1–99)</Label>
              <Input id="registration-jersey" inputMode="numeric" value={jersey} onChange={(event) => setJersey(event.target.value.replace(/[^0-9]/g, ""))} />
              {decision === "approved" && selected?.is_minor && !selected.guardian_verified ? <p className="text-sm text-destructive">Pemain anak belum memiliki wali terverifikasi.</p> : null}
            </div>
          ) : decision === "rejected" ? (
            <div className="space-y-2">
              <Label htmlFor="registration-rejection">Alasan penolakan (minimal 10 karakter)</Label>
              <Textarea id="registration-rejection" value={rejectionReason} onChange={(event) => setRejectionReason(event.target.value)} maxLength={500} />
            </div>
          ) : decision === "released" ? (
            <div className="space-y-2">
              <p className="text-sm text-muted-foreground">
                Nomor punggung pemain akan dikosongkan dan status pendaftaran diubah menjadi dilepas.
              </p>
              <Label htmlFor="registration-release-reason">Alasan pelepasan (opsional)</Label>
              <Textarea
                id="registration-release-reason"
                value={releaseReason}
                onChange={(event) => setReleaseReason(event.target.value)}
                placeholder="Misal: Pindah domisili, evaluasi akhir musim, atau kesepakatan bersama"
                maxLength={500}
              />
            </div>
          ) : (
            null
          )}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setSelected(null)}>Batal</Button>
            <Button type="button" variant={decision === "rejected" || decision === "released" ? "destructive" : "default"} disabled={review.isPending} onClick={() => review.mutate()}>
              {review.isPending ? "Menyimpan…" : {
                approved: "Konfirmasi Persetujuan",
                rejected: "Konfirmasi Penolakan",
                released: "Konfirmasi Pelepasan",
                update_jersey: "Simpan Nomor Baru",
              }[decision]}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={createTeamOpen} onOpenChange={setCreateTeamOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Tambah Tim</DialogTitle>
            <DialogDescription>Buat tim baru untuk organisasi ini.</DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="new-team-name">Nama tim</Label>
              <Input id="new-team-name" value={newTeamName} onChange={(event) => setNewTeamName(event.target.value)} maxLength={100} placeholder="SSB Bintang Muda U-13 A" />
            </div>
            <div className="space-y-2">
              <Label>Kategori umur</Label>
              <Select value={newTeamCategory} onValueChange={setNewTeamCategory}>
                <SelectTrigger><SelectValue placeholder="Pilih kategori umur" /></SelectTrigger>
                <SelectContent>
                  {ageCategories.data?.map((item) => <SelectItem key={item.id} value={item.id}>{item.code} · {item.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Gender tim</Label>
              <Select value={newTeamGender} onValueChange={(value) => setNewTeamGender(value as "male" | "female" | "mixed")}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="male">Putra</SelectItem>
                  <SelectItem value="female">Putri</SelectItem>
                  <SelectItem value="mixed">Campuran</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setCreateTeamOpen(false)}>Batal</Button>
            <Button type="button" disabled={createTeam.isPending || ageCategories.isPending} onClick={() => createTeam.mutate()}>
              {createTeam.isPending ? "Menyimpan…" : "Buat Tim"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
