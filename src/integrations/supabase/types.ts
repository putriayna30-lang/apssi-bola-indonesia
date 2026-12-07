export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.1"
  }
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      audit_logs: {
        Row: {
          action: string
          changed_by: string | null
          created_at: string
          id: string
          ip_address: string | null
          new_data: Json | null
          old_data: Json | null
          record_id: string
          table_name: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          changed_by?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          new_data?: Json | null
          old_data?: Json | null
          record_id: string
          table_name: string
          user_agent?: string | null
        }
        Update: {
          action?: string
          changed_by?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          new_data?: Json | null
          old_data?: Json | null
          record_id?: string
          table_name?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      consents: {
        Row: {
          consent_metadata: NonNullable<Json>
          consent_type: string
          created_at: string
          given_by: string
          granted_at: string
          id: string
          ip_address: string | null
          relationship: string
          revoked_at: string | null
          status: string
          terms_version: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          consent_metadata?: NonNullable<Json>
          consent_type: string
          created_at?: string
          given_by: string
          granted_at?: string
          id?: string
          ip_address?: string | null
          relationship: string
          revoked_at?: string | null
          status?: string
          terms_version?: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          consent_metadata?: NonNullable<Json>
          consent_type?: string
          created_at?: string
          given_by?: string
          granted_at?: string
          id?: string
          ip_address?: string | null
          relationship?: string
          revoked_at?: string | null
          status?: string
          terms_version?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "consents_given_by_fkey"
            columns: ["given_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consents_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      football_ids: {
        Row: {
          code: string
          created_at: string
          id: string
          issued_at: string | null
          qr_security_salt: string
          status: Database["public"]["Enums"]["football_id_status"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          issued_at?: string | null
          qr_security_salt?: string
          status?: Database["public"]["Enums"]["football_id_status"]
          updated_at?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          issued_at?: string | null
          qr_security_salt?: string
          status?: Database["public"]["Enums"]["football_id_status"]
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "football_ids_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      governance_approvals: {
        Row: {
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          notes: string | null
          requester_id: string
          reviewed_by: string | null
          scope_city_id: string | null
          status: string
          target_scope: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          notes?: string | null
          requester_id: string
          reviewed_by?: string | null
          scope_city_id?: string | null
          status?: string
          target_scope: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          notes?: string | null
          requester_id?: string
          reviewed_by?: string | null
          scope_city_id?: string | null
          status?: string
          target_scope?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "governance_approvals_requester_id_fkey"
            columns: ["requester_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      identity_verifications: {
        Row: {
          birth_date: string
          city_id: string
          created_at: string
          document_file_path: string
          document_number_hash: string | null
          document_type: string
          full_name: string
          id: string
          rejection_reason: string | null
          selfie_file_path: string | null
          status: string
          updated_at: string
          user_id: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          birth_date: string
          city_id: string
          created_at?: string
          document_file_path: string
          document_number_hash?: string | null
          document_type: string
          full_name: string
          id?: string
          rejection_reason?: string | null
          selfie_file_path?: string | null
          status?: string
          updated_at?: string
          user_id: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          birth_date?: string
          city_id?: string
          created_at?: string
          document_file_path?: string
          document_number_hash?: string | null
          document_type?: string
          full_name?: string
          id?: string
          rejection_reason?: string | null
          selfie_file_path?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "identity_verifications_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_memberships: {
        Row: {
          created_at: string
          id: string
          organization_id: string
          position: string | null
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          organization_id: string
          position?: string | null
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          organization_id?: string
          position?: string | null
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_memberships_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organization_memberships_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_public: boolean
          kind: Database["public"]["Enums"]["organization_kind"]
          name: string
          regency: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          kind: Database["public"]["Enums"]["organization_kind"]
          name: string
          regency?: string | null
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          kind?: Database["public"]["Enums"]["organization_kind"]
          name?: string
          regency?: string | null
        }
        Relationships: []
      }
      player_guardians: {
        Row: {
          created_at: string
          email: string | null
          family_card_file_path: string | null
          full_name: string
          guardian_id_number_hash: string | null
          guardian_user_id: string | null
          id: string
          is_primary: boolean
          notes: string | null
          phone: string
          player_id: string
          relationship: string
          updated_at: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          family_card_file_path?: string | null
          full_name: string
          guardian_id_number_hash?: string | null
          guardian_user_id?: string | null
          id?: string
          is_primary?: boolean
          notes?: string | null
          phone: string
          player_id: string
          relationship: string
          updated_at?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          created_at?: string
          email?: string | null
          family_card_file_path?: string | null
          full_name?: string
          guardian_id_number_hash?: string | null
          guardian_user_id?: string | null
          id?: string
          is_primary?: boolean
          notes?: string | null
          phone?: string
          player_id?: string
          relationship?: string
          updated_at?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "player_guardians_guardian_user_id_fkey"
            columns: ["guardian_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_guardians_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_guardians_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          full_name: string
          id: string
          phone: string | null
          regency: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id: string
          phone?: string | null
          regency?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          regency?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      approve_football_id_activation: {
        Args: { _approval_id: string; _notes: string }
        Returns: undefined
      }
      assign_identity_verification_scope: {
        Args: { _approval_id: string; _organization: string }
        Returns: undefined
      }
      can_access_identity_approval: {
        Args: { _approval_id: string }
        Returns: boolean
      }
      can_access_identity_document: {
        Args: { _object_name: string }
        Returns: boolean
      }
      can_access_identity_verification: {
        Args: { _verification_id: string }
        Returns: boolean
      }
      check_identity_duplicate_alerts: {
        Args: { _verification_id: string }
        Returns: {
          created_at: string
          full_name: string
          id: string
          status: string
        }[]
      }
      get_duplicate_investigation_details: {
        Args: { _verification_id: string }
        Returns: {
          birth_date: string
          case_kind: string
          city_id: string
          created_at: string
          document_file_path: string
          document_type: string
          football_id_code: string
          full_name: string
          id: string
          status: string
          user_id: string
        }[]
      }
      get_my_dynamic_qr_token: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      manage_football_id_status: {
        Args: {
          _football_id: string
          _notes?: string
          _reason: string
          _target_status: string
        }
        Returns: undefined
      }
      resolve_identity_duplicate: {
        Args: {
          _action: string
          _conflicting_verification_id: string
          _justification: string
          _pending_verification_id: string
        }
        Returns: undefined
      }
      review_identity_verification: {
        Args: {
          _approval_id: string
          _decision: string
          _notes: string
          _rejection_reason: string
        }
        Returns: undefined
      }
      review_minor_identity_verification: {
        Args: {
          _approval_id: string
          _child_identity_valid: boolean
          _name_matches_family_document: boolean
          _notes: string
        }
        Returns: undefined
      }
      search_football_ids: {
        Args: { _query: string }
        Returns: {
          code: string
          full_name: string
          id: string
          institution: string
          regency: string
          status: Database["public"]["Enums"]["football_id_status"]
          user_id: string
        }[]
      }
      submit_identity_verification: {
        Args: {
          _birth_date: string
          _city_id: string
          _document_file_path: string
          _document_number_hash: string
          _document_type: string
          _full_name: string
          _selfie_file_path: string
        }
        Returns: string
      }
      submit_identity_verification_safeguarded: {
        Args: {
          _birth_date: string
          _city_id: string
          _document_file_path: string
          _document_number_hash: string
          _document_type: string
          _full_name: string
          _guardian_consent_granted: boolean
          _guardian_document_file_path: string
          _guardian_name: string
          _guardian_phone: string
          _guardian_relationship: string
          _selfie_file_path: string
        }
        Returns: string
      }
      verify_football_id: {
        Args: { _code: string }
        Returns: {
          code: string
          display_name: string
          issued_at: string
          status: Database["public"]["Enums"]["football_id_status"]
        }[]
      }
      verify_football_id_v2: {
        Args: { _code: string; _token?: string; _window?: number }
        Returns: {
          avatar_url: string
          code: string
          display_name: string
          is_live_token_valid: boolean
          issued_at: string
          organization_name: string
          scanned_at: string
          status: Database["public"]["Enums"]["football_id_status"]
          verification_mode: string
          verified_at: string
        }[]
      }
    }
    Enums: {
      app_role:
        | "platform_super_admin"
        | "platform_security_admin"
        | "platform_support_operator"
        | "pssi_provincial_admin"
        | "pssi_regional_admin"
        | "apssi_provincial_admin"
        | "apssi_regional_admin"
        | "organization_admin"
        | "club_manager"
        | "academy_manager"
        | "eo_manager"
        | "coach"
        | "referee"
        | "parent_guardian"
        | "player"
        | "scout"
        | "finance_officer"
        | "auditor_readonly"
      football_id_status: "pending" | "active" | "suspended" | "revoked"
      organization_kind:
        | "pssi"
        | "apssi"
        | "ssb"
        | "club"
        | "academy"
        | "eo"
        | "venue"
        | "partner"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: [
        "platform_super_admin",
        "platform_security_admin",
        "platform_support_operator",
        "pssi_provincial_admin",
        "pssi_regional_admin",
        "apssi_provincial_admin",
        "apssi_regional_admin",
        "organization_admin",
        "club_manager",
        "academy_manager",
        "eo_manager",
        "coach",
        "referee",
        "parent_guardian",
        "player",
        "scout",
        "finance_officer",
        "auditor_readonly",
      ],
      football_id_status: ["pending", "active", "suspended", "revoked"],
      organization_kind: [
        "pssi",
        "apssi",
        "ssb",
        "club",
        "academy",
        "eo",
        "venue",
        "partner",
      ],
    },
  },
} as const
