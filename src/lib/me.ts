import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const myIdentityQuery = queryOptions({
  queryKey: ["me", "identity"],
  queryFn: async () => {
    const { data: auth } = await supabase.auth.getUser();
    const uid = auth.user?.id;
    if (!uid) throw new Error("Belum masuk");
    const [profile, fid, verification, roles, memberships] = await Promise.all([
      supabase.from("profiles").select("full_name,phone,phone_verified,phone_verified_at,regency,avatar_url").eq("id", uid).maybeSingle(),
      supabase.from("football_ids").select("code,status,issued_at").eq("user_id", uid).maybeSingle(),
      supabase.from("identity_verifications").select("status,verified_at,birth_date").eq("user_id", uid).eq("status", "verified").order("verified_at", { ascending: false }).limit(1).maybeSingle(),
      supabase.from("user_roles").select("role").eq("user_id", uid),
      supabase.from("organization_memberships").select("id,status,position,organizations(id,name,kind)").eq("user_id", uid),
    ]);
    if (profile.error) throw profile.error;
    if (fid.error) throw fid.error;
    if (verification.error) throw verification.error;
    return {
      userId: uid,
      email: auth.user?.email ?? "",
      profile: profile.data,
      footballId: fid.data,
      identityVerification: verification.data,
      roles: (roles.data ?? []).map((r) => r.role),
      memberships: memberships.data ?? [],
    };
  },
});
