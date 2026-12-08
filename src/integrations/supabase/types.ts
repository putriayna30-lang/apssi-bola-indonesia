export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type AppRole = Database["public"]["Enums"]["app_role"];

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
      age_categories: {
        Row: {
          code: string
          created_at: string
          gender: string
          id: string
          is_active: boolean
          max_age: number | null
          min_age: number | null
          name: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          gender?: string
          id?: string
          is_active?: boolean
          max_age?: number | null
          min_age?: number | null
          name: string
        }
        Update: {
          code?: string
          created_at?: string
          gender?: string
          id?: string
          is_active?: boolean
          max_age?: number | null
          min_age?: number | null
          name?: string
        }
        Relationships: []
      }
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
      coach_licenses: {
        Row: {
          certificate_file_path: string
          certificate_hash: string
          certificate_number: string
          coach_id: string
          created_at: string
          expiry_date: string | null
          id: string
          issued_date: string
          issuing_body: string
          license_level: Database["public"]["Enums"]["coach_license_level"]
          rejection_reason: string | null
          updated_at: string
          verification_status: string
          verified_at: string | null
          verified_by: string | null
        }
        ComputedFields: never
        Insert: {
          certificate_file_path: string
          certificate_hash: string
          certificate_number: string
          coach_id: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          issued_date: string
          issuing_body?: string
          license_level: Database["public"]["Enums"]["coach_license_level"]
          rejection_reason?: string | null
          updated_at?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Update: {
          certificate_file_path?: string
          certificate_hash?: string
          certificate_number?: string
          coach_id?: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          issued_date?: string
          issuing_body?: string
          license_level?: Database["public"]["Enums"]["coach_license_level"]
          rejection_reason?: string | null
          updated_at?: string
          verification_status?: string
          verified_at?: string | null
          verified_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "coach_licenses_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "coaches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coach_licenses_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coaches: {
        Row: {
          apssi_kta_number: string | null
          coaching_philosophy: string | null
          created_at: string
          football_id: string
          highest_license: Database["public"]["Enums"]["coach_license_level"]
          id: string
          rejection_reason: string | null
          specialization: string
          status: Database["public"]["Enums"]["coach_status"]
          updated_at: string
          user_id: string
          verified_at: string | null
          verified_by: string | null
          years_of_experience: number
        }
        ComputedFields: never
        Insert: {
          apssi_kta_number?: string | null
          coaching_philosophy?: string | null
          created_at?: string
          football_id: string
          highest_license?: Database["public"]["Enums"]["coach_license_level"]
          id?: string
          rejection_reason?: string | null
          specialization?: string
          status?: Database["public"]["Enums"]["coach_status"]
          updated_at?: string
          user_id: string
          verified_at?: string | null
          verified_by?: string | null
          years_of_experience?: number
        }
        Update: {
          apssi_kta_number?: string | null
          coaching_philosophy?: string | null
          created_at?: string
          football_id?: string
          highest_license?: Database["public"]["Enums"]["coach_license_level"]
          id?: string
          rejection_reason?: string | null
          specialization?: string
          status?: Database["public"]["Enums"]["coach_status"]
          updated_at?: string
          user_id?: string
          verified_at?: string | null
          verified_by?: string | null
          years_of_experience?: number
        }
        Relationships: [
          {
            foreignKeyName: "coaches_football_id_fkey"
            columns: ["football_id"]
            isOneToOne: true
            referencedRelation: "football_ids"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coaches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "coaches_verified_by_fkey"
            columns: ["verified_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      coaching_careers: {
        Row: {
          achievements: string | null
          club_name: string
          coach_id: string
          created_at: string
          end_year: number | null
          id: string
          role_title: string
          start_year: number
        }
        ComputedFields: never
        Insert: {
          achievements?: string | null
          club_name: string
          coach_id: string
          created_at?: string
          end_year?: number | null
          id?: string
          role_title?: string
          start_year: number
        }
        Update: {
          achievements?: string | null
          club_name?: string
          coach_id?: string
          created_at?: string
          end_year?: number | null
          id?: string
          role_title?: string
          start_year?: number
        }
        Relationships: [
          {
            foreignKeyName: "coaching_careers_coach_id_fkey"
            columns: ["coach_id"]
            isOneToOne: false
            referencedRelation: "coaches"
            referencedColumns: ["id"]
          },
        ]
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
      data_access_logs: {
        Row: {
          access_reason: string
          access_type: string
          accessed_at: string
          accessor_user_id: string
          id: string
          ip_address: string | null
          metadata: NonNullable<Json>
          resource_path: string | null
          target_user_id: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          access_reason: string
          access_type: string
          accessed_at?: string
          accessor_user_id: string
          id?: string
          ip_address?: string | null
          metadata?: NonNullable<Json>
          resource_path?: string | null
          target_user_id: string
          user_agent?: string | null
        }
        Update: {
          access_reason?: string
          access_type?: string
          accessed_at?: string
          accessor_user_id?: string
          id?: string
          ip_address?: string | null
          metadata?: NonNullable<Json>
          resource_path?: string | null
          target_user_id?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "data_access_logs_accessor_user_id_fkey"
            columns: ["accessor_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "data_access_logs_target_user_id_fkey"
            columns: ["target_user_id"]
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
      name_correction_requests: {
        Row: {
          created_at: string
          current_name: string
          id: string
          legal_document_file_path: string
          reason: string
          rejection_reason: string | null
          requested_name: string
          reviewed_at: string | null
          reviewed_by: string | null
          reviewer_notes: string | null
          reviewer_role: string | null
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_name: string
          id?: string
          legal_document_file_path: string
          reason: string
          rejection_reason?: string | null
          requested_name: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          reviewer_role?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_name?: string
          id?: string
          legal_document_file_path?: string
          reason?: string
          rejection_reason?: string | null
          requested_name?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          reviewer_notes?: string | null
          reviewer_role?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "name_correction_requests_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "name_correction_requests_user_id_fkey"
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
      phone_verification_codes: {
        Row: {
          attempts: number
          code_hash: string
          created_at: string
          expires_at: string
          id: string
          phone: string
          user_id: string
          verified_at: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash: string
          created_at?: string
          expires_at: string
          id?: string
          phone: string
          user_id: string
          verified_at?: string | null
        }
        Update: {
          attempts?: number
          code_hash?: string
          created_at?: string
          expires_at?: string
          id?: string
          phone?: string
          user_id?: string
          verified_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "phone_verification_codes_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
      player_registrations: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          guardian_consent_id: string | null
          id: string
          jersey_number: number | null
          loan_end_date: string | null
          notes: string | null
          player_id: string
          position: string | null
          registered_at: string
          registration_type: string
          status: string
          team_id: string
          transfer_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          guardian_consent_id?: string | null
          id?: string
          jersey_number?: number | null
          loan_end_date?: string | null
          notes?: string | null
          player_id: string
          position?: string | null
          registered_at?: string
          registration_type?: string
          status?: string
          team_id: string
          transfer_id?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          guardian_consent_id?: string | null
          id?: string
          jersey_number?: number | null
          loan_end_date?: string | null
          notes?: string | null
          player_id?: string
          position?: string | null
          registered_at?: string
          registration_type?: string
          status?: string
          team_id?: string
          transfer_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_player_registrations_transfer"
            columns: ["transfer_id"]
            isOneToOne: false
            referencedRelation: "player_transfers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_registrations_approved_by_fkey"
            columns: ["approved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_registrations_guardian_consent_id_fkey"
            columns: ["guardian_consent_id"]
            isOneToOne: false
            referencedRelation: "consents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_registrations_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_registrations_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      player_transfers: {
        Row: {
          applicant_notes: string | null
          created_at: string
          created_by: string
          from_organization_id: string
          from_team_id: string
          guardian_consent_id: string | null
          id: string
          loan_end_date: string | null
          loan_start_date: string | null
          movement_type: string
          origin_notes: string | null
          player_id: string
          resolved_at: string | null
          resolved_by: string | null
          status: string
          target_jersey_number: number | null
          target_position: string
          to_organization_id: string
          to_team_id: string
          tournament_name: string | null
        }
        ComputedFields: never
        Insert: {
          applicant_notes?: string | null
          created_at?: string
          created_by: string
          from_organization_id: string
          from_team_id: string
          guardian_consent_id?: string | null
          id?: string
          loan_end_date?: string | null
          loan_start_date?: string | null
          movement_type: string
          origin_notes?: string | null
          player_id: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          target_jersey_number?: number | null
          target_position?: string
          to_organization_id: string
          to_team_id: string
          tournament_name?: string | null
        }
        Update: {
          applicant_notes?: string | null
          created_at?: string
          created_by?: string
          from_organization_id?: string
          from_team_id?: string
          guardian_consent_id?: string | null
          id?: string
          loan_end_date?: string | null
          loan_start_date?: string | null
          movement_type?: string
          origin_notes?: string | null
          player_id?: string
          resolved_at?: string | null
          resolved_by?: string | null
          status?: string
          target_jersey_number?: number | null
          target_position?: string
          to_organization_id?: string
          to_team_id?: string
          tournament_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "player_transfers_from_organization_id_fkey"
            columns: ["from_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_transfers_from_team_id_fkey"
            columns: ["from_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_transfers_guardian_consent_id_fkey"
            columns: ["guardian_consent_id"]
            isOneToOne: false
            referencedRelation: "consents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_transfers_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_transfers_to_organization_id_fkey"
            columns: ["to_organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "player_transfers_to_team_id_fkey"
            columns: ["to_team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          bio: string | null
          created_at: string
          football_id: string
          height_cm: number | null
          id: string
          preferred_foot: string | null
          primary_position: string
          secondary_position: string | null
          status: string
          updated_at: string
          user_id: string
          weight_kg: number | null
        }
        ComputedFields: never
        Insert: {
          bio?: string | null
          created_at?: string
          football_id: string
          height_cm?: number | null
          id?: string
          preferred_foot?: string | null
          primary_position: string
          secondary_position?: string | null
          status?: string
          updated_at?: string
          user_id: string
          weight_kg?: number | null
        }
        Update: {
          bio?: string | null
          created_at?: string
          football_id?: string
          height_cm?: number | null
          id?: string
          preferred_foot?: string | null
          primary_position?: string
          secondary_position?: string | null
          status?: string
          updated_at?: string
          user_id?: string
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "players_football_id_fkey"
            columns: ["football_id"]
            isOneToOne: true
            referencedRelation: "football_ids"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "players_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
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
          phone_verified: boolean
          phone_verified_at: string | null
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
          phone_verified?: boolean
          phone_verified_at?: string | null
          regency?: string | null
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          full_name?: string
          id?: string
          phone?: string | null
          phone_verified?: boolean
          phone_verified_at?: string | null
          regency?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      teams: {
        Row: {
          age_category_id: string
          created_at: string
          gender: string
          head_coach_user_id: string | null
          id: string
          is_active: boolean
          name: string
          organization_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          age_category_id: string
          created_at?: string
          gender?: string
          head_coach_user_id?: string | null
          id?: string
          is_active?: boolean
          name: string
          organization_id: string
          updated_at?: string
        }
        Update: {
          age_category_id?: string
          created_at?: string
          gender?: string
          head_coach_user_id?: string | null
          id?: string
          is_active?: boolean
          name?: string
          organization_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "teams_age_category_id_fkey"
            columns: ["age_category_id"]
            isOneToOne: false
            referencedRelation: "age_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_head_coach_user_id_fkey"
            columns: ["head_coach_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "teams_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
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
      approve_player_registration:
        | {
            Args: {
              _action: string
              _jersey_number?: number
              _registration_id: string
            }
            Returns: undefined
          }
        | {
            Args: {
              _action: string
              _jersey_number?: number
              _registration_id: string
              _rejection_reason?: string
            }
            Returns: undefined
          }
      approve_player_transfer_origin: {
        Args: { _action: string; _origin_notes?: string; _transfer_id: string }
        Returns: boolean
      }
      assign_identity_verification_scope: {
        Args: { _approval_id: string; _organization: string }
        Returns: undefined
      }
      assign_team_head_coach: {
        Args: { _coach_user_id?: string; _team_id: string }
        Returns: Json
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
      cancel_player_transfer: {
        Args: { _reason?: string; _transfer_id: string }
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
      create_club_team: {
        Args: {
          _age_category_id: string
          _gender?: string
          _name: string
          _organization_id: string
        }
        Returns: string
      }
      expire_concluded_loans: {
        Args: { _organization_id?: string }
        Returns: number
      }
      get_apssi_license_verification_queue: {
        Args: { _status?: string }
        Returns: {
          apssi_kta_number: string
          certificate_file_path: string
          certificate_number: string
          coach_full_name: string
          coach_id: string
          coach_regency: string
          coach_specialization: string
          coach_status: string
          coach_user_id: string
          coach_years_of_experience: number
          expiry_date: string
          football_id_code: string
          issued_date: string
          issuing_body: string
          license_id: string
          license_level: Database["public"]["Enums"]["coach_license_level"]
          license_rejection_reason: string
          license_status: string
          submitted_at: string
        }[]
      }
      get_club_registration_counts: {
        Args: { _organization_id: string }
        Returns: {
          approved_count: number
          pending_count: number
          rejected_count: number
        }[]
      }
      get_club_registration_queue: {
        Args: { _organization_id: string }
        Returns: {
          age_category_code: string
          football_id_code: string
          guardian_verified: boolean
          is_minor: boolean
          loan_end_date: string
          notes: string
          player_age: number
          player_full_name: string
          position: string
          registered_at: string
          registration_id: string
          registration_type: string
          requested_jersey: number
          status: string
          team_id: string
          team_name: string
        }[]
      }
      get_club_transfers_queue: {
        Args: { _organization_id: string; _scope: string }
        Returns: {
          applicant_notes: string
          created_at: string
          football_id_code: string
          from_org_name: string
          from_team_id: string
          from_team_name: string
          is_minor: boolean
          loan_end_date: string
          loan_start_date: string
          movement_type: string
          origin_notes: string
          player_age: number
          player_full_name: string
          player_id: string
          status: string
          target_jersey_number: number
          target_position: string
          to_org_name: string
          to_team_id: string
          to_team_name: string
          tournament_name: string
          transfer_id: string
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
      get_my_data_access_logs: {
        Args: Record<PropertyKey, never>
        Returns: {
          access_reason: string
          access_type: string
          accessed_at: string
          accessor_name: string
          accessor_role: string
          metadata: Json
          resource_path: string
        }[]
      }
      get_my_dynamic_qr_token: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_my_guardian_consents_for_player: {
        Args: Record<PropertyKey, never>
        Returns: {
          consent_id: string
          granted_at: string
          guardian_name: string
          guardian_verified: boolean
          relationship: string
        }[]
      }
      get_my_managed_organizations: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          kind: Database["public"]["Enums"]["organization_kind"]
          name: string
          position: string
        }[]
      }
      get_public_coaches_directory: {
        Args: {
          _license_level?: string
          _limit?: number
          _regency?: string
          _search?: string
        }
        Returns: {
          apssi_kta_number: string
          coach_id: string
          coaching_philosophy: string
          full_name: string
          highest_license: Database["public"]["Enums"]["coach_license_level"]
          regency: string
          specialization: string
          user_id: string
          verified_at: string
          years_of_experience: number
        }[]
      }
      get_public_team_roster: {
        Args: { _team_id: string }
        Returns: {
          display_name: string
          is_loan: boolean
          jersey_number: number
          loan_end_date: string
          position: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      select_user_persona: {
        Args: {
          _metadata?: Json
          _persona: Database["public"]["Enums"]["app_role"]
        }
        Returns: Json
      }
      log_sensitive_data_access: {
        Args: {
          _access_reason: string
          _access_type: string
          _metadata?: Json
          _resource_path: string
          _target_user_id: string
        }
        Returns: undefined
      }
      lookup_player_for_transfer: {
        Args: { _football_id_code: string; _to_team_id: string }
        Returns: {
          consent_granted_at: string
          football_id_code: string
          from_organization_id: string
          from_team_id: string
          from_team_name: string
          guardian_consent_id: string
          guardian_name: string
          guardian_relationship: string
          is_minor: boolean
          player_age: number
          player_full_name: string
          player_id: string
        }[]
      }
      lookup_verified_coaches_for_assignment: {
        Args: { _query?: string }
        Returns: {
          apssi_kta_number: string
          coach_id: string
          full_name: string
          highest_license: Database["public"]["Enums"]["coach_license_level"]
          regency: string
          specialization: string
          user_id: string
          years_of_experience: number
        }[]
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
      register_coach_profile: {
        Args: {
          _coaching_philosophy?: string
          _specialization?: string
          _years_of_experience?: number
        }
        Returns: string
      }
      register_player_to_team: {
        Args: {
          _guardian_consent_id?: string
          _jersey_number?: number
          _position?: string
          _team_id: string
          _user_id: string
        }
        Returns: string
      }
      request_phone_verification_otp: {
        Args: { _phone: string }
        Returns: Json
      }
      request_player_transfer: {
        Args: {
          _applicant_notes?: string
          _from_team_id: string
          _guardian_consent_id?: string
          _loan_end_date?: string
          _loan_start_date?: string
          _movement_type: string
          _player_id: string
          _target_jersey_number?: number
          _target_position?: string
          _to_team_id: string
          _tournament_name?: string
        }
        Returns: string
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
      review_coach_license: {
        Args: {
          _action: string
          _custom_kta_number?: string
          _license_id: string
          _rejection_reason?: string
        }
        Returns: Json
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
      review_name_correction_request: {
        Args: {
          _decision: string
          _notes: string
          _rejection_reason: string
          _request_id: string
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
      submit_coach_license: {
        Args: {
          _certificate_file_path: string
          _certificate_hash: string
          _certificate_number: string
          _coach_id: string
          _expiry_date?: string
          _issued_date: string
          _issuing_body: string
          _license_level: Database["public"]["Enums"]["coach_license_level"]
        }
        Returns: string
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
      submit_name_correction_request: {
        Args: {
          _legal_document_path: string
          _reason: string
          _requested_name: string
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
      verify_phone_verification_otp: {
        Args: { _code: string; _phone: string }
        Returns: boolean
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
      coach_license_level:
        | "d_national"
        | "c_afc_pssi"
        | "b_afc_pssi"
        | "a_afc_pssi"
        | "pro_afc"
        | "gk_level_1"
        | "gk_level_2"
        | "fitness_level_1"
      coach_status: "draft" | "pending" | "verified" | "suspended" | "rejected"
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
      coach_license_level: [
        "d_national",
        "c_afc_pssi",
        "b_afc_pssi",
        "a_afc_pssi",
        "pro_afc",
        "gk_level_1",
        "gk_level_2",
        "fitness_level_1",
      ],
      coach_status: ["draft", "pending", "verified", "suspended", "rejected"],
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