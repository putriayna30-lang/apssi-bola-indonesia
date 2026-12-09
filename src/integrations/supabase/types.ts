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
  public: {
    Tables: {
      admin_mandates: {
        Row: {
          created_at: string
          end_date: string | null
          granted_by: string | null
          id: string
          notes: string | null
          organization_id: string
          position: string
          revocation_reason: string | null
          revoked_at: string | null
          revoked_by: string | null
          role: Database["public"]["Enums"]["app_role"]
          sk_date: string
          sk_document_url: string | null
          sk_number: string
          start_date: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          end_date?: string | null
          granted_by?: string | null
          id?: string
          notes?: string | null
          organization_id: string
          position: string
          revocation_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          role: Database["public"]["Enums"]["app_role"]
          sk_date?: string
          sk_document_url?: string | null
          sk_number: string
          start_date?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          end_date?: string | null
          granted_by?: string | null
          id?: string
          notes?: string | null
          organization_id?: string
          position?: string
          revocation_reason?: string | null
          revoked_at?: string | null
          revoked_by?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          sk_date?: string
          sk_document_url?: string | null
          sk_number?: string
          start_date?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_mandates_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_mandates_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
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
      competition_rosters: {
        Row: {
          competition_team_id: string
          created_at: string
          id: string
          jersey_number: number
          player_id: string
          position: string
          roster_source: Database["public"]["Enums"]["roster_source_type"]
          screened_at: string | null
          screened_by: string | null
          screening_notes: string | null
          screening_status: Database["public"]["Enums"]["roster_screening_status"]
          transfer_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          competition_team_id: string
          created_at?: string
          id?: string
          jersey_number: number
          player_id: string
          position: string
          roster_source?: Database["public"]["Enums"]["roster_source_type"]
          screened_at?: string | null
          screened_by?: string | null
          screening_notes?: string | null
          screening_status?: Database["public"]["Enums"]["roster_screening_status"]
          transfer_id?: string | null
          updated_at?: string
        }
        Update: {
          competition_team_id?: string
          created_at?: string
          id?: string
          jersey_number?: number
          player_id?: string
          position?: string
          roster_source?: Database["public"]["Enums"]["roster_source_type"]
          screened_at?: string | null
          screened_by?: string | null
          screening_notes?: string | null
          screening_status?: Database["public"]["Enums"]["roster_screening_status"]
          transfer_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "competition_rosters_competition_team_id_fkey"
            columns: ["competition_team_id"]
            isOneToOne: false
            referencedRelation: "competition_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competition_rosters_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competition_rosters_screened_by_fkey"
            columns: ["screened_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competition_rosters_transfer_id_fkey"
            columns: ["transfer_id"]
            isOneToOne: false
            referencedRelation: "player_transfers"
            referencedColumns: ["id"]
          },
        ]
      }
      competition_teams: {
        Row: {
          competition_id: string
          created_at: string
          group_name: string | null
          id: string
          is_roster_locked: boolean
          notes: string | null
          registered_by: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          roster_locked_at: string | null
          roster_locked_by: string | null
          status: Database["public"]["Enums"]["competition_team_status"]
          team_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          competition_id: string
          created_at?: string
          group_name?: string | null
          id?: string
          is_roster_locked?: boolean
          notes?: string | null
          registered_by: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          roster_locked_at?: string | null
          roster_locked_by?: string | null
          status?: Database["public"]["Enums"]["competition_team_status"]
          team_id: string
          updated_at?: string
        }
        Update: {
          competition_id?: string
          created_at?: string
          group_name?: string | null
          id?: string
          is_roster_locked?: boolean
          notes?: string | null
          registered_by?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          roster_locked_at?: string | null
          roster_locked_by?: string | null
          status?: Database["public"]["Enums"]["competition_team_status"]
          team_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "competition_teams_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competition_teams_registered_by_fkey"
            columns: ["registered_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competition_teams_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competition_teams_roster_locked_by_fkey"
            columns: ["roster_locked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competition_teams_team_id_fkey"
            columns: ["team_id"]
            isOneToOne: false
            referencedRelation: "teams"
            referencedColumns: ["id"]
          },
        ]
      }
      competitions: {
        Row: {
          age_category_id: string
          allow_rolling_substitutions: boolean
          banner_url: string | null
          city_regency: string | null
          created_at: string
          created_by: string | null
          description: string | null
          end_date: string | null
          format: Database["public"]["Enums"]["competition_format"]
          id: string
          match_duration_minutes: number
          match_player_count: number
          max_squad_size: number
          max_substitutes: number
          min_coach_license:
            | Database["public"]["Enums"]["coach_license_level"]
            | null
          min_squad_size: number
          name: string
          organization_id: string
          registration_end_date: string
          registration_start_date: string
          season: string
          start_date: string
          status: Database["public"]["Enums"]["competition_status"]
          updated_at: string
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          age_category_id: string
          allow_rolling_substitutions?: boolean
          banner_url?: string | null
          city_regency?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date?: string | null
          format?: Database["public"]["Enums"]["competition_format"]
          id?: string
          match_duration_minutes?: number
          match_player_count?: number
          max_squad_size?: number
          max_substitutes?: number
          min_coach_license?:
            | Database["public"]["Enums"]["coach_license_level"]
            | null
          min_squad_size?: number
          name: string
          organization_id: string
          registration_end_date: string
          registration_start_date: string
          season?: string
          start_date: string
          status?: Database["public"]["Enums"]["competition_status"]
          updated_at?: string
          venue?: string | null
        }
        Update: {
          age_category_id?: string
          allow_rolling_substitutions?: boolean
          banner_url?: string | null
          city_regency?: string | null
          created_at?: string
          created_by?: string | null
          description?: string | null
          end_date?: string | null
          format?: Database["public"]["Enums"]["competition_format"]
          id?: string
          match_duration_minutes?: number
          match_player_count?: number
          max_squad_size?: number
          max_substitutes?: number
          min_coach_license?:
            | Database["public"]["Enums"]["coach_license_level"]
            | null
          min_squad_size?: number
          name?: string
          organization_id?: string
          registration_end_date?: string
          registration_start_date?: string
          season?: string
          start_date?: string
          status?: Database["public"]["Enums"]["competition_status"]
          updated_at?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "competitions_age_category_id_fkey"
            columns: ["age_category_id"]
            isOneToOne: false
            referencedRelation: "age_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competitions_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "competitions_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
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
      match_events: {
        Row: {
          competition_team_id: string
          event_type: Database["public"]["Enums"]["match_event_type"]
          id: string
          match_id: string
          minute: number
          notes: string | null
          recorded_at: string
          recorded_by: string | null
          roster_id: string
        }
        ComputedFields: never
        Insert: {
          competition_team_id: string
          event_type: Database["public"]["Enums"]["match_event_type"]
          id?: string
          match_id: string
          minute: number
          notes?: string | null
          recorded_at?: string
          recorded_by?: string | null
          roster_id: string
        }
        Update: {
          competition_team_id?: string
          event_type?: Database["public"]["Enums"]["match_event_type"]
          id?: string
          match_id?: string
          minute?: number
          notes?: string | null
          recorded_at?: string
          recorded_by?: string | null
          roster_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_events_competition_team_id_fkey"
            columns: ["competition_team_id"]
            isOneToOne: false
            referencedRelation: "competition_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_events_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_events_recorded_by_fkey"
            columns: ["recorded_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_events_roster_id_fkey"
            columns: ["roster_id"]
            isOneToOne: false
            referencedRelation: "competition_rosters"
            referencedColumns: ["id"]
          },
        ]
      }
      match_lineups: {
        Row: {
          competition_team_id: string
          id: string
          is_captain: boolean
          is_starter: boolean
          jersey_number: number
          match_id: string
          position: string
          roster_id: string
          submitted_at: string
          submitted_by: string | null
        }
        ComputedFields: never
        Insert: {
          competition_team_id: string
          id?: string
          is_captain?: boolean
          is_starter?: boolean
          jersey_number: number
          match_id: string
          position: string
          roster_id: string
          submitted_at?: string
          submitted_by?: string | null
        }
        Update: {
          competition_team_id?: string
          id?: string
          is_captain?: boolean
          is_starter?: boolean
          jersey_number?: number
          match_id?: string
          position?: string
          roster_id?: string
          submitted_at?: string
          submitted_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "match_lineups_competition_team_id_fkey"
            columns: ["competition_team_id"]
            isOneToOne: false
            referencedRelation: "competition_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_lineups_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_lineups_roster_id_fkey"
            columns: ["roster_id"]
            isOneToOne: false
            referencedRelation: "competition_rosters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_lineups_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      match_reports: {
        Row: {
          away_fair_play_score: number
          best_player_roster_id: string | null
          commissioner_notes: string | null
          created_at: string
          home_fair_play_score: number
          id: string
          locked_at: string | null
          locked_by: string | null
          match_id: string
          pitch_condition: string
          referee_notes: string | null
          report_number: string
          special_incidents: string | null
          status: Database["public"]["Enums"]["match_report_status"]
          submitted_at: string | null
          submitted_by: string | null
          updated_at: string
          weather_condition: string
        }
        ComputedFields: never
        Insert: {
          away_fair_play_score?: number
          best_player_roster_id?: string | null
          commissioner_notes?: string | null
          created_at?: string
          home_fair_play_score?: number
          id?: string
          locked_at?: string | null
          locked_by?: string | null
          match_id: string
          pitch_condition?: string
          referee_notes?: string | null
          report_number: string
          special_incidents?: string | null
          status?: Database["public"]["Enums"]["match_report_status"]
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
          weather_condition?: string
        }
        Update: {
          away_fair_play_score?: number
          best_player_roster_id?: string | null
          commissioner_notes?: string | null
          created_at?: string
          home_fair_play_score?: number
          id?: string
          locked_at?: string | null
          locked_by?: string | null
          match_id?: string
          pitch_condition?: string
          referee_notes?: string | null
          report_number?: string
          special_incidents?: string | null
          status?: Database["public"]["Enums"]["match_report_status"]
          submitted_at?: string | null
          submitted_by?: string | null
          updated_at?: string
          weather_condition?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_reports_best_player_roster_id_fkey"
            columns: ["best_player_roster_id"]
            isOneToOne: false
            referencedRelation: "competition_rosters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_reports_locked_by_fkey"
            columns: ["locked_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_reports_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: true
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "match_reports_submitted_by_fkey"
            columns: ["submitted_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          assistant_referee_1_user_id: string | null
          assistant_referee_2_user_id: string | null
          away_score: number | null
          away_team_id: string
          bracket_order: number | null
          competition_id: string
          created_at: string
          created_by: string | null
          fourth_official_user_id: string | null
          home_score: number | null
          home_team_id: string
          id: string
          knockout_round: string | null
          match_commissioner_user_id: string | null
          match_date: string
          match_number: number
          next_match_id: string | null
          notes: string | null
          penalty_away_score: number | null
          penalty_home_score: number | null
          referee_user_id: string | null
          round_name: string
          status: Database["public"]["Enums"]["match_status"]
          updated_at: string
          venue: string | null
        }
        ComputedFields: never
        Insert: {
          assistant_referee_1_user_id?: string | null
          assistant_referee_2_user_id?: string | null
          away_score?: number | null
          away_team_id: string
          bracket_order?: number | null
          competition_id: string
          created_at?: string
          created_by?: string | null
          fourth_official_user_id?: string | null
          home_score?: number | null
          home_team_id: string
          id?: string
          knockout_round?: string | null
          match_commissioner_user_id?: string | null
          match_date: string
          match_number: number
          next_match_id?: string | null
          notes?: string | null
          penalty_away_score?: number | null
          penalty_home_score?: number | null
          referee_user_id?: string | null
          round_name?: string
          status?: Database["public"]["Enums"]["match_status"]
          updated_at?: string
          venue?: string | null
        }
        Update: {
          assistant_referee_1_user_id?: string | null
          assistant_referee_2_user_id?: string | null
          away_score?: number | null
          away_team_id?: string
          bracket_order?: number | null
          competition_id?: string
          created_at?: string
          created_by?: string | null
          fourth_official_user_id?: string | null
          home_score?: number | null
          home_team_id?: string
          id?: string
          knockout_round?: string | null
          match_commissioner_user_id?: string | null
          match_date?: string
          match_number?: number
          next_match_id?: string | null
          notes?: string | null
          penalty_away_score?: number | null
          penalty_home_score?: number | null
          referee_user_id?: string | null
          round_name?: string
          status?: Database["public"]["Enums"]["match_status"]
          updated_at?: string
          venue?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "matches_assistant_referee_1_user_id_fkey"
            columns: ["assistant_referee_1_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_assistant_referee_2_user_id_fkey"
            columns: ["assistant_referee_2_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_away_team_id_fkey"
            columns: ["away_team_id"]
            isOneToOne: false
            referencedRelation: "competition_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_competition_id_fkey"
            columns: ["competition_id"]
            isOneToOne: false
            referencedRelation: "competitions"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_created_by_fkey"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_fourth_official_user_id_fkey"
            columns: ["fourth_official_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_home_team_id_fkey"
            columns: ["home_team_id"]
            isOneToOne: false
            referencedRelation: "competition_teams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_match_commissioner_user_id_fkey"
            columns: ["match_commissioner_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_next_match_id_fkey"
            columns: ["next_match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "matches_referee_user_id_fkey"
            columns: ["referee_user_id"]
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
          address: string | null
          code: string | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          description: string | null
          id: string
          is_public: boolean
          kind: Database["public"]["Enums"]["organization_kind"]
          name: string
          org_level: string
          parent_id: string | null
          regency: string | null
          regency_id: string | null
        }
        ComputedFields: never
        Insert: {
          address?: string | null
          code?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          kind: Database["public"]["Enums"]["organization_kind"]
          name: string
          org_level?: string
          parent_id?: string | null
          regency?: string | null
          regency_id?: string | null
        }
        Update: {
          address?: string | null
          code?: string | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          description?: string | null
          id?: string
          is_public?: boolean
          kind?: Database["public"]["Enums"]["organization_kind"]
          name?: string
          org_level?: string
          parent_id?: string | null
          regency?: string | null
          regency_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "organizations_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "organizations_regency_id_fkey"
            columns: ["regency_id"]
            isOneToOne: false
            referencedRelation: "regencies"
            referencedColumns: ["id"]
          },
        ]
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
      referee_licenses: {
        Row: {
          certificate_file_path: string
          certificate_hash: string
          certificate_number: string
          created_at: string
          expiry_date: string | null
          id: string
          issued_date: string
          license_level: Database["public"]["Enums"]["referee_license_level"]
          referee_id: string
          rejection_reason: string | null
          reviewed_at: string | null
          reviewed_by: string | null
          verification_status: string
        }
        ComputedFields: never
        Insert: {
          certificate_file_path: string
          certificate_hash: string
          certificate_number: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          issued_date: string
          license_level: Database["public"]["Enums"]["referee_license_level"]
          referee_id: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          verification_status?: string
        }
        Update: {
          certificate_file_path?: string
          certificate_hash?: string
          certificate_number?: string
          created_at?: string
          expiry_date?: string | null
          id?: string
          issued_date?: string
          license_level?: Database["public"]["Enums"]["referee_license_level"]
          referee_id?: string
          rejection_reason?: string | null
          reviewed_at?: string | null
          reviewed_by?: string | null
          verification_status?: string
        }
        Relationships: [
          {
            foreignKeyName: "referee_licenses_referee_id_fkey"
            columns: ["referee_id"]
            isOneToOne: false
            referencedRelation: "referees"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referee_licenses_reviewed_by_fkey"
            columns: ["reviewed_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      referees: {
        Row: {
          created_at: string
          highest_license_level:
            | Database["public"]["Enums"]["referee_license_level"]
            | null
          id: string
          regency_id: string | null
          registration_number: string | null
          status: Database["public"]["Enums"]["referee_status"]
          total_matches_officiated: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          highest_license_level?:
            | Database["public"]["Enums"]["referee_license_level"]
            | null
          id?: string
          regency_id?: string | null
          registration_number?: string | null
          status?: Database["public"]["Enums"]["referee_status"]
          total_matches_officiated?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          highest_license_level?:
            | Database["public"]["Enums"]["referee_license_level"]
            | null
          id?: string
          regency_id?: string | null
          registration_number?: string | null
          status?: Database["public"]["Enums"]["referee_status"]
          total_matches_officiated?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referees_regency_id_fkey"
            columns: ["regency_id"]
            isOneToOne: false
            referencedRelation: "regencies"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "referees_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      regencies: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          province: string
          type: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          province?: string
          type: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          province?: string
          type?: string
        }
        Relationships: []
      }
      safeguarding_reports: {
        Row: {
          assigned_officer_user_id: string | null
          created_at: string
          description: string
          id: string
          incident_category: string
          incident_date: string | null
          incident_location: string | null
          is_anonymous: boolean
          organization_id: string | null
          report_number: string
          reported_person_name: string
          reported_person_role: string
          reporter_contact_info: string | null
          reporter_user_id: string | null
          resolution_notes: string | null
          status: string
          updated_at: string
          urgency: string
          victim_approx_age: number | null
        }
        ComputedFields: never
        Insert: {
          assigned_officer_user_id?: string | null
          created_at?: string
          description: string
          id?: string
          incident_category: string
          incident_date?: string | null
          incident_location?: string | null
          is_anonymous?: boolean
          organization_id?: string | null
          report_number: string
          reported_person_name: string
          reported_person_role: string
          reporter_contact_info?: string | null
          reporter_user_id?: string | null
          resolution_notes?: string | null
          status?: string
          updated_at?: string
          urgency?: string
          victim_approx_age?: number | null
        }
        Update: {
          assigned_officer_user_id?: string | null
          created_at?: string
          description?: string
          id?: string
          incident_category?: string
          incident_date?: string | null
          incident_location?: string | null
          is_anonymous?: boolean
          organization_id?: string | null
          report_number?: string
          reported_person_name?: string
          reported_person_role?: string
          reporter_contact_info?: string | null
          reporter_user_id?: string | null
          resolution_notes?: string | null
          status?: string
          updated_at?: string
          urgency?: string
          victim_approx_age?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "safeguarding_reports_assigned_officer_user_id_fkey"
            columns: ["assigned_officer_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "safeguarding_reports_organization_id_fkey"
            columns: ["organization_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "safeguarding_reports_reporter_user_id_fkey"
            columns: ["reporter_user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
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
      add_match_event: {
        Args: {
          _competition_team_id: string
          _event_type: Database["public"]["Enums"]["match_event_type"]
          _match_id: string
          _minute: number
          _notes?: string
          _roster_id: string
        }
        Returns: Json
      }
      add_player_to_competition_roster: {
        Args: {
          _competition_team_id: string
          _jersey_number: number
          _player_id: string
          _position: string
        }
        Returns: string
      }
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
      assign_match_officials: {
        Args: {
          _ar1_id?: string
          _ar2_id?: string
          _fourth_official_id?: string
          _match_commissioner_id?: string
          _match_id: string
          _referee_id: string
        }
        Returns: Json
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
      check_roster_suspension: {
        Args: { _match_id: string; _roster_id: string }
        Returns: Json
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
      create_competition: {
        Args: {
          _age_category_id: string
          _city_regency?: string
          _description?: string
          _end_date?: string
          _format?: string
          _max_squad_size?: number
          _min_coach_license?: string
          _min_squad_size?: number
          _name: string
          _organization_id: string
          _registration_end_date?: string
          _registration_start_date?: string
          _season: string
          _start_date?: string
          _status?: string
          _venue?: string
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
      get_available_players_for_competition_roster: {
        Args: { _competition_team_id: string }
        Returns: {
          birth_date: string
          current_jersey: number
          football_id_code: string
          full_name: string
          player_age: number
          player_id: string
          primary_position: string
          roster_source: string
          transfer_id: string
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
      get_competition_bracket: {
        Args: { _competition_id: string }
        Returns: Json
      }
      get_competition_matches: {
        Args: { _competition_id: string }
        Returns: {
          away_competition_team_id: string
          away_group_name: string
          away_org_name: string
          away_score: number
          away_team_name: string
          competition_id: string
          home_competition_team_id: string
          home_group_name: string
          home_org_name: string
          home_score: number
          home_team_name: string
          match_date: string
          match_duration_minutes: number
          match_id: string
          match_number: number
          match_player_count: number
          penalty_away_score: number
          penalty_home_score: number
          round_name: string
          status: Database["public"]["Enums"]["match_status"]
          venue: string
        }[]
      }
      get_competition_standings: {
        Args: { _competition_id: string }
        Returns: {
          competition_team_id: string
          drawn: number
          goal_difference: number
          goals_against: number
          goals_for: number
          group_name: string
          lost: number
          org_name: string
          played: number
          points: number
          team_name: string
          won: number
        }[]
      }
      get_competition_team_roster: {
        Args: { _competition_team_id: string }
        Returns: {
          birth_date: string
          football_id_code: string
          full_name: string
          jersey_number: number
          player_age: number
          player_id: string
          position: string
          position_name: string
          roster_id: string
          roster_source: string
          screened_at: string
          screening_notes: string
          screening_status: string
        }[]
      }
      get_competition_top_scorers: {
        Args: { _competition_id: string; _limit?: number }
        Returns: {
          goals_count: number
          jersey_number: number
          org_name: string
          player_name: string
          roster_id: string
          team_name: string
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
      get_match_bap_data: { Args: { _match_id: string }; Returns: Json }
      get_match_detail: { Args: { _match_id: string }; Returns: Json }
      get_match_dsp_print_data: {
        Args: { _competition_team_id: string; _match_id: string }
        Returns: Json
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
      get_my_regional_branch_dashboard: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_my_safeguarding_reports: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          id: string
          incident_category: string
          incident_date: string
          report_number: string
          reported_person_name: string
          reported_person_role: string
          resolution_notes: string
          status: string
          urgency: string
        }[]
      }
      get_open_competitions_for_club: {
        Args: { _organization_id: string }
        Returns: {
          age_category_code: string
          age_category_name: string
          city_regency: string
          competition_id: string
          competition_name: string
          eligible_teams_count: number
          end_date: string
          format: string
          max_squad_size: number
          min_coach_license: string
          min_squad_size: number
          organizer_kind: string
          organizer_name: string
          registered_teams_count: number
          registration_end_date: string
          registration_start_date: string
          season: string
          start_date: string
          status: string
          venue: string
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
      get_referee_assigned_matches: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_referee_verification_queue: {
        Args: { _status?: string }
        Returns: {
          certificate_file_path: string
          certificate_number: string
          email: string
          expiry_date: string
          full_name: string
          issued_date: string
          license_id: string
          license_level: Database["public"]["Enums"]["referee_license_level"]
          license_status: string
          referee_id: string
          referee_user_id: string
          regency: string
          rejection_reason: string
          submitted_at: string
        }[]
      }
      get_regional_branches_summary: {
        Args: { _kind?: string }
        Returns: {
          apssi_active_mandates_count: number
          apssi_org_id: string
          apssi_org_name: string
          pssi_active_mandates_count: number
          pssi_org_id: string
          pssi_org_name: string
          regency_code: string
          regency_id: string
          regency_name: string
          regency_type: string
        }[]
      }
      get_team_disciplinary_status: {
        Args: { _competition_team_id: string; _match_id: string }
        Returns: {
          is_suspended: boolean
          jersey_number: number
          player_name: string
          red_cards: number
          roster_id: string
          suspension_reason: string
          yellow_cards: number
        }[]
      }
      grant_admin_mandate: {
        Args: {
          _end_date?: string
          _notes?: string
          _organization_id: string
          _position: string
          _role: Database["public"]["Enums"]["app_role"]
          _sk_date: string
          _sk_document_url?: string
          _sk_number: string
          _user_id: string
        }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      lock_and_finalize_match_report: {
        Args: {
          _away_score: number
          _home_score: number
          _match_id: string
          _penalty_away?: number
          _penalty_home?: number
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
      record_auth_consent: {
        Args: { _consent_type?: string; _terms_version?: string }
        Returns: string
      }
      record_match_result: {
        Args: {
          _away_score: number
          _home_score: number
          _match_id: string
          _notes?: string
          _penalty_away?: number
          _penalty_home?: number
          _status?: Database["public"]["Enums"]["match_status"]
        }
        Returns: Json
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
      register_referee_profile: {
        Args: { _regency_id?: string }
        Returns: string
      }
      register_team_to_competition: {
        Args: { _competition_id: string; _notes?: string; _team_id: string }
        Returns: string
      }
      remove_match_event: { Args: { _event_id: string }; Returns: Json }
      remove_player_from_competition_roster: {
        Args: { _roster_id: string }
        Returns: boolean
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
      review_competition_team: {
        Args: {
          _action: string
          _competition_team_id: string
          _group_name?: string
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
      review_referee_license: {
        Args: {
          _action: string
          _license_id: string
          _rejection_reason?: string
        }
        Returns: Json
      }
      revoke_admin_mandate: {
        Args: { _mandate_id: string; _reason: string }
        Returns: Json
      }
      revoke_consent: {
        Args: { _consent_id: string; _reason: string }
        Returns: Json
      }
      save_match_report: {
        Args: {
          _away_fair_play_score: number
          _best_player_roster_id?: string
          _commissioner_notes?: string
          _home_fair_play_score: number
          _match_id: string
          _pitch_condition: string
          _referee_notes?: string
          _special_incidents?: string
          _weather_condition: string
        }
        Returns: Json
      }
      schedule_competition_match: {
        Args: {
          _away_team_id: string
          _competition_id: string
          _home_team_id: string
          _match_date: string
          _match_number: number
          _notes?: string
          _round_name: string
          _venue?: string
        }
        Returns: Json
      }
      screen_competition_roster_player: {
        Args: { _action: string; _notes?: string; _roster_id: string }
        Returns: Json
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
      select_user_persona: {
        Args: { _metadata?: Json; _persona: string }
        Returns: Json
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
      submit_match_dsp: {
        Args: { _competition_team_id: string; _lineup: Json; _match_id: string }
        Returns: Json
      }
      submit_name_correction_request: {
        Args: {
          _legal_document_path: string
          _reason: string
          _requested_name: string
        }
        Returns: string
      }
      submit_referee_license: {
        Args: {
          _cert_number: string
          _expiry_date: string
          _file_hash: string
          _file_path: string
          _issued_date: string
          _license_level: Database["public"]["Enums"]["referee_license_level"]
        }
        Returns: string
      }
      submit_safeguarding_report: {
        Args: {
          _description: string
          _incident_category: string
          _incident_date: string
          _incident_location: string
          _is_anonymous: boolean
          _organization_id: string
          _reported_person_name: string
          _reported_person_role: string
          _reporter_contact_info: string
          _urgency: string
          _victim_approx_age: number
        }
        Returns: Json
      }
      toggle_competition_team_roster_lock: {
        Args: {
          _competition_team_id: string
          _locked: boolean
          _notes?: string
        }
        Returns: Json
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
      competition_format: "group_and_knockout" | "full_league" | "knockout"
      competition_status:
        | "draft"
        | "registration_open"
        | "ongoing"
        | "completed"
        | "cancelled"
      competition_team_status: "pending" | "approved" | "rejected" | "withdrawn"
      football_id_status: "pending" | "active" | "suspended" | "revoked"
      match_event_type:
        | "goal"
        | "penalty_goal"
        | "own_goal"
        | "yellow_card"
        | "red_card"
        | "substitution_in"
        | "substitution_out"
      match_report_status: "draft" | "submitted" | "verified" | "locked"
      match_status:
        | "scheduled"
        | "in_progress"
        | "completed"
        | "postponed"
        | "cancelled"
      organization_kind:
        | "pssi"
        | "apssi"
        | "ssb"
        | "club"
        | "academy"
        | "eo"
        | "venue"
        | "partner"
      referee_license_level:
        | "c3_regional"
        | "c2_provincial"
        | "c1_national"
        | "fifa"
      referee_status:
        | "draft"
        | "pending"
        | "verified"
        | "suspended"
        | "rejected"
      roster_screening_status: "pending" | "verified" | "rejected"
      roster_source_type: "permanent" | "loan"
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
      competition_format: ["group_and_knockout", "full_league", "knockout"],
      competition_status: [
        "draft",
        "registration_open",
        "ongoing",
        "completed",
        "cancelled",
      ],
      competition_team_status: ["pending", "approved", "rejected", "withdrawn"],
      football_id_status: ["pending", "active", "suspended", "revoked"],
      match_event_type: [
        "goal",
        "penalty_goal",
        "own_goal",
        "yellow_card",
        "red_card",
        "substitution_in",
        "substitution_out",
      ],
      match_report_status: ["draft", "submitted", "verified", "locked"],
      match_status: [
        "scheduled",
        "in_progress",
        "completed",
        "postponed",
        "cancelled",
      ],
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
      referee_license_level: [
        "c3_regional",
        "c2_provincial",
        "c1_national",
        "fifa",
      ],
      referee_status: ["draft", "pending", "verified", "suspended", "rejected"],
      roster_screening_status: ["pending", "verified", "rejected"],
      roster_source_type: ["permanent", "loan"],
    },
  },
} as const
