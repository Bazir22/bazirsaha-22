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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      announcements: {
        Row: {
          body: string
          created_at: string
          id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          body: string
          created_at?: string
          id?: string
          title: string
        }
        Update: {
          body?: string
          created_at?: string
          id?: string
          title?: string
        }
        Relationships: []
      }
      draft_keys: {
        Row: {
          blue_hash: string
          match_id: string
          preference_keys: NonNullable<Json>
          red_hash: string
        }
        ComputedFields: never
        Insert: {
          blue_hash: string
          match_id: string
          preference_keys?: NonNullable<Json>
          red_hash: string
        }
        Update: {
          blue_hash?: string
          match_id?: string
          preference_keys?: NonNullable<Json>
          red_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "draft_keys_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: true
            referencedRelation: "match_drafts"
            referencedColumns: ["match_id"]
          },
        ]
      }
      goals: {
        Row: {
          created_at: string
          goals: number
          id: string
          match_id: string
          player_id: string | null
          player_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          goals: number
          id?: string
          match_id: string
          player_id?: string | null
          player_name: string
        }
        Update: {
          created_at?: string
          goals?: number
          id?: string
          match_id?: string
          player_id?: string | null
          player_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "goals_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "goals_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      live_refresh_signals: {
        Row: {
          revision: string
          topic: string
        }
        ComputedFields: never
        Insert: {
          revision?: string
          topic: string
        }
        Update: {
          revision?: string
          topic?: string
        }
        Relationships: []
      }
      manual_goals: {
        Row: {
          created_at: string
          goals: number
          id: string
          player_id: string | null
          player_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          goals?: number
          id?: string
          player_id?: string | null
          player_name: string
        }
        Update: {
          created_at?: string
          goals?: number
          id?: string
          player_id?: string | null
          player_name?: string
        }
        Relationships: [
          {
            foreignKeyName: "manual_goals_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      match_drafts: {
        Row: {
          match_id: string
          state: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          match_id: string
          state: NonNullable<Json>
        }
        Update: {
          match_id?: string
          state?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "match_drafts_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: true
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      match_finance: {
        Row: {
          fee_per_player: number
          match_id: string
        }
        ComputedFields: never
        Insert: {
          fee_per_player?: number
          match_id: string
        }
        Update: {
          fee_per_player?: number
          match_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "match_finance_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: true
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      matches: {
        Row: {
          blue_score: number | null
          capacity: number
          created_at: string
          field_name: string
          formation_slots: string[] | null
          id: string
          is_open: boolean
          location: string | null
          manual_roster: boolean
          match_date: string
          match_time: string
          notes: string | null
          red_score: number | null
          roster_updated_at: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          blue_score?: number | null
          capacity?: number
          created_at?: string
          field_name: string
          formation_slots?: string[] | null
          id?: string
          is_open?: boolean
          location?: string | null
          manual_roster?: boolean
          match_date: string
          match_time: string
          notes?: string | null
          red_score?: number | null
          roster_updated_at?: string | null
          title?: string
        }
        Update: {
          blue_score?: number | null
          capacity?: number
          created_at?: string
          field_name?: string
          formation_slots?: string[] | null
          id?: string
          is_open?: boolean
          location?: string | null
          manual_roster?: boolean
          match_date?: string
          match_time?: string
          notes?: string | null
          red_score?: number | null
          roster_updated_at?: string | null
          title?: string
        }
        Relationships: []
      }
      media: {
        Row: {
          added_by: string | null
          created_at: string
          id: string
          kind: string
          match_id: string | null
          storage_path: string | null
          title: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          created_at?: string
          id?: string
          kind: string
          match_id?: string | null
          storage_path?: string | null
          title: string
          url?: string | null
        }
        Update: {
          added_by?: string | null
          created_at?: string
          id?: string
          kind?: string
          match_id?: string | null
          storage_path?: string | null
          title?: string
          url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "media_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
        ]
      }
      media_uploads: {
        Row: {
          consumed_at: string | null
          created_at: string
          kind: string
          owner_hash: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          consumed_at?: string | null
          created_at?: string
          kind: string
          owner_hash: string
          storage_path: string
        }
        Update: {
          consumed_at?: string | null
          created_at?: string
          kind?: string
          owner_hash?: string
          storage_path?: string
        }
        Relationships: []
      }
      player_devices: {
        Row: {
          created_at: string
          player_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          player_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          player_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "player_devices_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      players: {
        Row: {
          created_at: string
          id: string
          name: string
          photo_url: string | null
          position: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          photo_url?: string | null
          position?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          photo_url?: string | null
          position?: string | null
        }
        Relationships: []
      }
      push_devices: {
        Row: {
          id: string
          owner_hash: string
          platform: string
          token: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          owner_hash: string
          platform: string
          token: string
          updated_at?: string
        }
        Update: {
          id?: string
          owner_hash?: string
          platform?: string
          token?: string
          updated_at?: string
        }
        Relationships: []
      }
      ratings: {
        Row: {
          created_at: string
          id: string
          match_id: string
          ratee_name: string
          ratee_player_id: string | null
          rater_name: string
          rater_player_id: string | null
          rater_token: string
          score: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          match_id: string
          ratee_name: string
          ratee_player_id?: string | null
          rater_name: string
          rater_player_id?: string | null
          rater_token: string
          score: number
        }
        Update: {
          created_at?: string
          id?: string
          match_id?: string
          ratee_name?: string
          ratee_player_id?: string | null
          rater_name?: string
          rater_player_id?: string | null
          rater_token?: string
          score?: number
        }
        Relationships: [
          {
            foreignKeyName: "ratings_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_ratee_player_id_fkey"
            columns: ["ratee_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ratings_rater_player_id_fkey"
            columns: ["rater_player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
      signup_payments: {
        Row: {
          paid: boolean
          signup_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          paid?: boolean
          signup_id: string
          updated_at?: string
        }
        Update: {
          paid?: boolean
          signup_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "signup_payments_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: true
            referencedRelation: "signups"
            referencedColumns: ["id"]
          },
        ]
      }
      signup_tokens: {
        Row: {
          signup_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          signup_id: string
          token: string
        }
        Update: {
          signup_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "signup_tokens_signup_id_fkey"
            columns: ["signup_id"]
            isOneToOne: true
            referencedRelation: "signups"
            referencedColumns: ["id"]
          },
        ]
      }
      signups: {
        Row: {
          avatar_path: string | null
          created_at: string
          id: string
          is_substitute: boolean
          match_id: string
          player_id: string | null
          player_name: string
          position: string | null
          slot: number | null
          team: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_path?: string | null
          created_at?: string
          id?: string
          is_substitute?: boolean
          match_id: string
          player_id?: string | null
          player_name: string
          position?: string | null
          slot?: number | null
          team?: string | null
        }
        Update: {
          avatar_path?: string | null
          created_at?: string
          id?: string
          is_substitute?: boolean
          match_id?: string
          player_id?: string | null
          player_name?: string
          position?: string | null
          slot?: number | null
          team?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "signups_match_id_fkey"
            columns: ["match_id"]
            isOneToOne: false
            referencedRelation: "matches"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "signups_player_id_fkey"
            columns: ["player_id"]
            isOneToOne: false
            referencedRelation: "players"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _draft_assign: {
        Args: { p_player: string; p_state: Json }
        Returns: Json
      }
      _draft_finish: {
        Args: { p_match_id: string; p_state: Json }
        Returns: undefined
      }
      _draft_hash: { Args: { p_token: string }; Returns: string }
      _draft_next: { Args: { p_last: string; p_state: Json }; Returns: Json }
      _draft_step: { Args: { p_match_id: string }; Returns: Json }
      _free_slot: {
        Args: { p_match_id: string; p_position: string; p_team: string }
        Returns: number
      }
      _join: {
        Args: {
          p_match_id: string
          p_name: string
          p_position: string
          p_slot: number
          p_strict: boolean
          p_team: string
        }
        Returns: {
          avatar_path: string | null
          created_at: string
          id: string
          is_substitute: boolean
          match_id: string
          player_id: string | null
          player_name: string
          position: string | null
          slot: number | null
          team: string | null
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      _player_identity: { Args: { p_name: string }; Returns: string }
      _rebalance: { Args: { p_match_id: string }; Returns: undefined }
      add_media:
        | {
            Args: {
              p_added_by: string
              p_kind: string
              p_match_id: string
              p_storage_path: string
              p_title: string
              p_url: string
            }
            Returns: {
              added_by: string | null
              created_at: string
              id: string
              kind: string
              match_id: string | null
              storage_path: string | null
              title: string
              url: string | null
            }
            SetofOptions: {
              from: "*"
              to: "media"
              isOneToOne: true
              isSetofReturn: false
            }
          }
        | {
            Args: {
              p_added_by: string
              p_kind: string
              p_match_id: string
              p_storage_path: string
              p_title: string
              p_token: string
              p_url: string
            }
            Returns: {
              added_by: string | null
              created_at: string
              id: string
              kind: string
              match_id: string | null
              storage_path: string | null
              title: string
              url: string | null
            }
            SetofOptions: {
              from: "*"
              to: "media"
              isOneToOne: true
              isSetofReturn: false
            }
          }
      admin_add_player: {
        Args: {
          p_match_id: string
          p_name: string
          p_position: string
          p_team: string
        }
        Returns: {
          avatar_path: string | null
          created_at: string
          id: string
          is_substitute: boolean
          match_id: string
          player_id: string | null
          player_name: string
          position: string | null
          slot: number | null
          team: string | null
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      admin_bench_all: { Args: { p_match_id: string }; Returns: undefined }
      admin_draft_action: {
        Args: { p_action: string; p_match_id: string }
        Returns: Json
      }
      admin_draft_advance: { Args: { p_match_id: string }; Returns: undefined }
      admin_draft_configure: {
        Args: {
          p_blue: string
          p_match_id: string
          p_red: string
          p_seconds: number
          p_slots: string[]
        }
        Returns: Json
      }
      admin_move_signup: {
        Args: { p_signup_id: string; p_target: string }
        Returns: undefined
      }
      admin_place_signup: {
        Args: {
          p_expected: Json
          p_match_id: string
          p_signup_id: string
          p_slot: number
          p_target: string
        }
        Returns: undefined
      }
      admin_rebalance: { Args: { p_match_id: string }; Returns: undefined }
      admin_remove_signup: { Args: { p_signup_id: string }; Returns: undefined }
      admin_set_position: {
        Args: { p_position: string; p_signup_id: string }
        Returns: undefined
      }
      admin_set_teams: {
        Args: { p_assignments: Json; p_match_id: string }
        Returns: undefined
      }
      draft_advance:
        | { Args: { p_match_id: string }; Returns: undefined }
        | { Args: { p_match_id: string; p_token: string }; Returns: undefined }
      draft_identity: {
        Args: { p_match_id: string; p_token: string }
        Returns: string
      }
      draft_pick: {
        Args: {
          p_match_id: string
          p_player: string
          p_revision: number
          p_token: string
        }
        Returns: undefined
      }
      draft_prefer: {
        Args: {
          p_match_id: string
          p_player: string
          p_preference: string
          p_token: string
        }
        Returns: undefined
      }
      formation: { Args: { p_per: number }; Returns: string[] }
      join_match: {
        Args: {
          p_match_id: string
          p_name: string
          p_position: string
          p_slot: number
          p_team: string
          p_token: string
        }
        Returns: {
          avatar_path: string | null
          created_at: string
          id: string
          is_substitute: boolean
          match_id: string
          player_id: string | null
          player_name: string
          position: string | null
          slot: number | null
          team: string | null
        }
        SetofOptions: {
          from: "*"
          to: "signups"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      leave_match: {
        Args: { p_signup_id: string; p_token: string }
        Returns: undefined
      }
      match_player_signups: {
        Args: { p_match_id: string }
        Returns: {
          created_at: string
          id: string
          is_substitute: boolean
          match_id: string
          player_id: string
          player_name: string
          position: string
          slot: number
          team: string
        }[]
      }
      match_rating_summary: {
        Args: { p_match_id: string }
        Returns: {
          avg_score: number
          player_name: string
          votes: number
        }[]
      }
      match_rating_voters: {
        Args: { p_match_id: string }
        Returns: {
          rater_name: string
        }[]
      }
      match_signup_counts: {
        Args: Record<PropertyKey, never>
        Returns: {
          bench_count: number
          main_count: number
          match_id: string
        }[]
      }
      match_signups: {
        Args: { p_match_id: string }
        Returns: {
          avatar_path: string
          created_at: string
          id: string
          is_substitute: boolean
          match_id: string
          player_name: string
          position: string
          slot: number
          team: string
        }[]
      }
      player_rating_leaderboard: {
        Args: Record<PropertyKey, never>
        Returns: {
          avg_score: number
          matches: number
          motm: number
          player_id: string
          player_name: string
          votes: number
        }[]
      }
      player_rating_summary: {
        Args: { p_match_id: string }
        Returns: {
          avg_score: number
          player_id: string
          player_name: string
          votes: number
        }[]
      }
      rating_leaderboard: {
        Args: Record<PropertyKey, never>
        Returns: {
          avg_score: number
          matches: number
          motm: number
          player_name: string
          votes: number
        }[]
      }
      register_push_device: {
        Args: { p_device: string; p_platform: string; p_token: string }
        Returns: undefined
      }
      remove_push_device: { Args: { p_device: string }; Returns: undefined }
      submit_ratings: {
        Args: {
          p_match_id: string
          p_rater: string
          p_scores: Json
          p_token: string
        }
        Returns: number
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
