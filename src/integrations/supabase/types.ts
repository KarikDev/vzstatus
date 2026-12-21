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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      performance_events: {
        Row: {
          created_at: string
          event_type: string
          id: number
          message: string
          performance_state: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: never
          message: string
          performance_state?: string | null
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: never
          message?: string
          performance_state?: string | null
        }
        Relationships: []
      }
      performance_state: {
        Row: {
          active_cue: string | null
          controller_blocker_active: boolean
          controller_blocker_at: string | null
          controller_blocker_message: string | null
          countdown_active: boolean
          countdown_duration: number
          countdown_ends_at: string | null
          countdown_id: string | null
          cue_conflict: boolean
          cue_last_changed_at: string | null
          cue_last_changed_by: string | null
          cue_list: NonNullable<Json>
          cue_list_enabled: boolean
          cue_previous_value: string | null
          current_performance_state: string
          display_test_started_at: string | null
          id: string
          previous_performance_state: string | null
          revision: number
          technical_problem_active: boolean
          technical_problem_code: string | null
          technical_problem_message: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_cue?: string | null
          controller_blocker_active?: boolean
          controller_blocker_at?: string | null
          controller_blocker_message?: string | null
          countdown_active?: boolean
          countdown_duration?: number
          countdown_ends_at?: string | null
          countdown_id?: string | null
          cue_conflict?: boolean
          cue_last_changed_at?: string | null
          cue_last_changed_by?: string | null
          cue_list?: NonNullable<Json>
          cue_list_enabled?: boolean
          cue_previous_value?: string | null
          current_performance_state?: string
          display_test_started_at?: string | null
          id: string
          previous_performance_state?: string | null
          revision?: number
          technical_problem_active?: boolean
          technical_problem_code?: string | null
          technical_problem_message?: string | null
          updated_at?: string
        }
        Update: {
          active_cue?: string | null
          controller_blocker_active?: boolean
          controller_blocker_at?: string | null
          controller_blocker_message?: string | null
          countdown_active?: boolean
          countdown_duration?: number
          countdown_ends_at?: string | null
          countdown_id?: string | null
          cue_conflict?: boolean
          cue_last_changed_at?: string | null
          cue_last_changed_by?: string | null
          cue_list?: NonNullable<Json>
          cue_list_enabled?: boolean
          cue_previous_value?: string | null
          current_performance_state?: string
          display_test_started_at?: string | null
          id?: string
          previous_performance_state?: string | null
          revision?: number
          technical_problem_active?: boolean
          technical_problem_code?: string | null
          technical_problem_message?: string | null
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      backtrack_performance_state: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cancel_performance_countdown: {
        Args: { p_countdown_id: string }
        Returns: boolean
      }
      clear_controller_blocker: {
        Args: { p_actor: string }
        Returns: undefined
      }
      complete_performance_countdown: {
        Args: { p_countdown_id: string }
        Returns: boolean
      }
      get_performance_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      raise_technical_problem: {
        Args: { p_code: string; p_message: string }
        Returns: undefined
      }
      report_controller_blocker: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      resolve_technical_problem: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      set_active_cue: {
        Args: { p_actor: string; p_cue: string }
        Returns: undefined
      }
      set_performance_state: { Args: { p_state: string }; Returns: undefined }
      start_display_test: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      start_performance_countdown: {
        Args: { p_duration: number }
        Returns: {
          countdown_ends_at: string
          countdown_id: string
        }[]
      }
      toggle_cue_list_enabled: {
        Args: { p_enabled: boolean }
        Returns: undefined
      }
      update_cue_list: { Args: { p_items: Json }; Returns: undefined }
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
