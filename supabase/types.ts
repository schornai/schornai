export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  public: {
    Tables: {
      activities: {
        Row: {
          content: NonNullable<Json>;
          created_at: string;
          id: string;
          label: string;
          pinned: boolean;
          type: Database["public"]["Enums"]["activity_type"];
          user_id: string;
          worker_state:
            Database["public"]["Enums"]["activity_worker_state"] | null;
        };
        ComputedFields: never;
        Insert: {
          content: NonNullable<Json>;
          created_at?: string;
          id?: string;
          label: string;
          pinned: boolean;
          type: Database["public"]["Enums"]["activity_type"];
          user_id: string;
          worker_state?:
            Database["public"]["Enums"]["activity_worker_state"] | null;
        };
        Update: {
          content?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          label?: string;
          pinned?: boolean;
          type?: Database["public"]["Enums"]["activity_type"];
          user_id?: string;
          worker_state?:
            Database["public"]["Enums"]["activity_worker_state"] | null;
        };
        Relationships: [];
      };
      agent_mcp_credentials: {
        Row: {
          agent_id: string;
          headers: NonNullable<Json>;
          mcp_id: string;
          role_id: string;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          agent_id: string;
          headers: NonNullable<Json>;
          mcp_id: string;
          role_id: string;
          url: string;
        };
        Update: {
          agent_id?: string;
          headers?: NonNullable<Json>;
          mcp_id?: string;
          role_id?: string;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: "agent_mcp_credentials_agent_id_fkey";
            columns: ["agent_id"];
            isOneToOne: false;
            referencedRelation: "chatbots";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_model_credentials: {
        Row: {
          api_key: string;
          model_id: string;
        };
        ComputedFields: never;
        Insert: {
          api_key: string;
          model_id: string;
        };
        Update: {
          api_key?: string;
          model_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "ai_model_credentials_model_id_fkey";
            columns: ["model_id"];
            isOneToOne: true;
            referencedRelation: "ai_models";
            referencedColumns: ["id"];
          },
        ];
      };
      ai_models: {
        Row: {
          config: NonNullable<Json>;
          created_at: string;
          description: string | null;
          id: string;
          identifier: string;
          image: Json | null;
          name: string;
          type: Database["public"]["Enums"]["ai_model_type"];
        };
        ComputedFields: never;
        Insert: {
          config: NonNullable<Json>;
          created_at?: string;
          description?: string | null;
          id?: string;
          identifier: string;
          image?: Json | null;
          name: string;
          type: Database["public"]["Enums"]["ai_model_type"];
        };
        Update: {
          config?: NonNullable<Json>;
          created_at?: string;
          description?: string | null;
          id?: string;
          identifier?: string;
          image?: Json | null;
          name?: string;
          type?: Database["public"]["Enums"]["ai_model_type"];
        };
        Relationships: [];
      };
      artifact_catalog: {
        Row: {
          created_at: string;
          deleted_at: string | null;
          id: string;
          metadata: NonNullable<Json>;
          object_path: string;
          purged_at: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          deleted_at?: string | null;
          id: string;
          metadata: NonNullable<Json>;
          object_path: string;
          purged_at?: string | null;
        };
        Update: {
          created_at?: string;
          deleted_at?: string | null;
          id?: string;
          metadata?: NonNullable<Json>;
          object_path?: string;
          purged_at?: string | null;
        };
        Relationships: [];
      };
      artifact_publications: {
        Row: {
          announced_at: string | null;
          artifact_id: string | null;
          attempts: number;
          cleaned_at: string | null;
          created_at: string;
          error_code: string | null;
          id: string;
          lease_until: string | null;
          name: string;
          owner_token: string | null;
          retained_object_id: string | null;
          retry_at: string;
          state: string;
          updated_at: string;
          upload_path: string;
        };
        ComputedFields: never;
        Insert: {
          announced_at?: string | null;
          artifact_id?: string | null;
          attempts?: number;
          cleaned_at?: string | null;
          created_at?: string;
          error_code?: string | null;
          id?: string;
          lease_until?: string | null;
          name: string;
          owner_token?: string | null;
          retained_object_id?: string | null;
          retry_at?: string;
          state?: string;
          updated_at?: string;
          upload_path: string;
        };
        Update: {
          announced_at?: string | null;
          artifact_id?: string | null;
          attempts?: number;
          cleaned_at?: string | null;
          created_at?: string;
          error_code?: string | null;
          id?: string;
          lease_until?: string | null;
          name?: string;
          owner_token?: string | null;
          retained_object_id?: string | null;
          retry_at?: string;
          state?: string;
          updated_at?: string;
          upload_path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "artifact_publications_artifact_id_fkey";
            columns: ["artifact_id"];
            isOneToOne: false;
            referencedRelation: "artifact_catalog";
            referencedColumns: ["id"];
          },
        ];
      };
      automation_runs: {
        Row: {
          activity_id: string;
          automation_id: string;
          created_at: string;
          error_code: string | null;
          event: Json | null;
          finished_at: string | null;
          id: string;
          occurrence: string;
          revision: string;
          started_at: string | null;
          state: string;
        };
        ComputedFields: never;
        Insert: {
          activity_id?: string;
          automation_id: string;
          created_at?: string;
          error_code?: string | null;
          event?: Json | null;
          finished_at?: string | null;
          id?: string;
          occurrence: string;
          revision: string;
          started_at?: string | null;
          state?: string;
        };
        Update: {
          activity_id?: string;
          automation_id?: string;
          created_at?: string;
          error_code?: string | null;
          event?: Json | null;
          finished_at?: string | null;
          id?: string;
          occurrence?: string;
          revision?: string;
          started_at?: string | null;
          state?: string;
        };
        Relationships: [
          {
            foreignKeyName: "automation_runs_automation_id_fkey";
            columns: ["automation_id"];
            isOneToOne: false;
            referencedRelation: "automations";
            referencedColumns: ["id"];
          },
        ];
      };
      automations: {
        Row: {
          access_level: string;
          agent_id: string;
          color: Json | null;
          created_at: string;
          description: string;
          enabled: boolean;
          icon: Json | null;
          id: string;
          message: string;
          name: string;
          next_run_at: string | null;
          revision: string;
          storage_bucket: string | null;
          storage_prefix: string | null;
          trigger: NonNullable<Json>;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          access_level?: string;
          agent_id: string;
          color?: Json | null;
          created_at?: string;
          description?: string;
          enabled?: boolean;
          icon?: Json | null;
          id?: string;
          message: string;
          name: string;
          next_run_at?: string | null;
          revision?: string;
          storage_bucket?: string | null;
          storage_prefix?: string | null;
          trigger: NonNullable<Json>;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          access_level?: string;
          agent_id?: string;
          color?: Json | null;
          created_at?: string;
          description?: string;
          enabled?: boolean;
          icon?: Json | null;
          id?: string;
          message?: string;
          name?: string;
          next_run_at?: string | null;
          revision?: string;
          storage_bucket?: string | null;
          storage_prefix?: string | null;
          trigger?: NonNullable<Json>;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "automations_agent_id_fkey";
            columns: ["agent_id"];
            isOneToOne: false;
            referencedRelation: "chatbots";
            referencedColumns: ["id"];
          },
        ];
      };
      box_runtime_states: {
        Row: {
          box_id: string;
          created_at: string;
          current_streams: number;
          expires_at: string;
          id: string;
          model_identifier: string;
        };
        ComputedFields: never;
        Insert: {
          box_id: string;
          created_at?: string;
          current_streams: number;
          expires_at: string;
          id?: string;
          model_identifier: string;
        };
        Update: {
          box_id?: string;
          created_at?: string;
          current_streams?: number;
          expires_at?: string;
          id?: string;
          model_identifier?: string;
        };
        Relationships: [
          {
            foreignKeyName: "box_runtime_states_box_id_fkey";
            columns: ["box_id"];
            isOneToOne: false;
            referencedRelation: "boxes";
            referencedColumns: ["id"];
          },
        ];
      };
      box_xrag_actions: {
        Row: {
          box_id: string;
          created_at: string;
          id: string;
          state: Database["public"]["Enums"]["box_xrag_action_state"];
          xrag_file_name: string;
        };
        ComputedFields: never;
        Insert: {
          box_id: string;
          created_at?: string;
          id?: string;
          state: Database["public"]["Enums"]["box_xrag_action_state"];
          xrag_file_name: string;
        };
        Update: {
          box_id?: string;
          created_at?: string;
          id?: string;
          state?: Database["public"]["Enums"]["box_xrag_action_state"];
          xrag_file_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "box_xrag_actions_box_fkey";
            columns: ["box_id"];
            isOneToOne: false;
            referencedRelation: "boxes";
            referencedColumns: ["id"];
          },
        ];
      };
      boxes: {
        Row: {
          created_at: string;
          description: string | null;
          id: string;
          location: string | null;
          name: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          description?: string | null;
          id: string;
          location?: string | null;
          name?: string | null;
        };
        Update: {
          created_at?: string;
          description?: string | null;
          id?: string;
          location?: string | null;
          name?: string | null;
        };
        Relationships: [];
      };
      chat_states: {
        Row: {
          chat_id: string;
          created_at: string;
          id: string;
          messages: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          chat_id: string;
          created_at?: string;
          id?: string;
          messages: NonNullable<Json>;
        };
        Update: {
          chat_id?: string;
          created_at?: string;
          id?: string;
          messages?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "chat_states_chat_id_fkey";
            columns: ["chat_id"];
            isOneToOne: false;
            referencedRelation: "chats";
            referencedColumns: ["id"];
          },
        ];
      };
      chatbot_favorites: {
        Row: {
          chatbot_id: string;
          created_at: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          chatbot_id: string;
          created_at?: string;
          id?: string;
          user_id?: string;
        };
        Update: {
          chatbot_id?: string;
          created_at?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "chatbot_favorites_chatbot_id_fkey";
            columns: ["chatbot_id"];
            isOneToOne: false;
            referencedRelation: "chatbots";
            referencedColumns: ["id"];
          },
        ];
      };
      chatbots: {
        Row: {
          config: NonNullable<Json>;
          created_at: string;
          description: string;
          id: string;
          name: string;
          organization_id: string;
          roles: NonNullable<Json>;
          visibility: Database["public"]["Enums"]["chatbot_visibility"];
        };
        ComputedFields: never;
        Insert: {
          config: NonNullable<Json>;
          created_at?: string;
          description: string;
          id?: string;
          name: string;
          organization_id: string;
          roles: NonNullable<Json>;
          visibility?: Database["public"]["Enums"]["chatbot_visibility"];
        };
        Update: {
          config?: NonNullable<Json>;
          created_at?: string;
          description?: string;
          id?: string;
          name?: string;
          organization_id?: string;
          roles?: NonNullable<Json>;
          visibility?: Database["public"]["Enums"]["chatbot_visibility"];
        };
        Relationships: [
          {
            foreignKeyName: "chatbots_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      chats: {
        Row: {
          chatbot_id: string | null;
          created_at: string;
          id: string;
          label: string;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          chatbot_id?: string | null;
          created_at?: string;
          id?: string;
          label: string;
          user_id?: string | null;
        };
        Update: {
          chatbot_id?: string | null;
          created_at?: string;
          id?: string;
          label?: string;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "chats_chatbot_id_fkey";
            columns: ["chatbot_id"];
            isOneToOne: false;
            referencedRelation: "chatbots";
            referencedColumns: ["id"];
          },
        ];
      };
      database_attachments: {
        Row: {
          expires_at: string;
          history_table_id: string | null;
          metadata: NonNullable<Json>;
          path: string;
          pending_import_id: string | null;
          row_id: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          expires_at?: string;
          history_table_id?: string | null;
          metadata: NonNullable<Json>;
          path: string;
          pending_import_id?: string | null;
          row_id?: string | null;
          user_id?: string | null;
        };
        Update: {
          expires_at?: string;
          history_table_id?: string | null;
          metadata?: NonNullable<Json>;
          path?: string;
          pending_import_id?: string | null;
          row_id?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "database_attachments_history_table_id_fkey";
            columns: ["history_table_id"];
            isOneToOne: false;
            referencedRelation: "database_tables";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "database_attachments_history_table_id_fkey";
            columns: ["history_table_id"];
            isOneToOne: false;
            referencedRelation: "visible_database_tables";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "database_attachments_pending_import_id_fkey";
            columns: ["pending_import_id"];
            isOneToOne: false;
            referencedRelation: "xrag_import_transactions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "database_attachments_row_id_fkey";
            columns: ["row_id"];
            isOneToOne: false;
            referencedRelation: "database_rows";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "database_attachments_row_id_fkey";
            columns: ["row_id"];
            isOneToOne: false;
            referencedRelation: "visible_database_rows";
            referencedColumns: ["id"];
          },
        ];
      };
      database_changes: {
        Row: {
          affected_columns: string[] | null;
          agent_id: string | null;
          agent_name: string | null;
          cells: NonNullable<Json>;
          columns_after: NonNullable<Json>;
          columns_before: NonNullable<Json>;
          created_at: string;
          from_row_automation: boolean;
          id: string;
          operation: string;
          ordinal: number;
          original_change_id: string;
          row_created_at: string | null;
          row_id: string | null;
          row_label: string | null;
          row_owner_id: string | null;
          row_xrag_origin_id: string | null;
          table_id: string;
          undo_of: string | null;
          undone_by: string | null;
          user_id: string;
          user_name: string;
        };
        ComputedFields: never;
        Insert: {
          affected_columns?: string[] | null;
          agent_id?: string | null;
          agent_name?: string | null;
          cells?: NonNullable<Json>;
          columns_after?: NonNullable<Json>;
          columns_before?: NonNullable<Json>;
          created_at?: string;
          from_row_automation?: boolean;
          id?: string;
          operation: string;
          ordinal?: never;
          original_change_id: string;
          row_created_at?: string | null;
          row_id?: string | null;
          row_label?: string | null;
          row_owner_id?: string | null;
          row_xrag_origin_id?: string | null;
          table_id: string;
          undo_of?: string | null;
          undone_by?: string | null;
          user_id: string;
          user_name: string;
        };
        Update: {
          affected_columns?: string[] | null;
          agent_id?: string | null;
          agent_name?: string | null;
          cells?: NonNullable<Json>;
          columns_after?: NonNullable<Json>;
          columns_before?: NonNullable<Json>;
          created_at?: string;
          from_row_automation?: boolean;
          id?: string;
          operation?: string;
          ordinal?: never;
          original_change_id?: string;
          row_created_at?: string | null;
          row_id?: string | null;
          row_label?: string | null;
          row_owner_id?: string | null;
          row_xrag_origin_id?: string | null;
          table_id?: string;
          undo_of?: string | null;
          undone_by?: string | null;
          user_id?: string;
          user_name?: string;
        };
        Relationships: [
          {
            foreignKeyName: "database_changes_table_id_fkey";
            columns: ["table_id"];
            isOneToOne: false;
            referencedRelation: "database_tables";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "database_changes_table_id_fkey";
            columns: ["table_id"];
            isOneToOne: false;
            referencedRelation: "visible_database_tables";
            referencedColumns: ["id"];
          },
        ];
      };
      database_notifications: {
        Row: {
          database_id: string | null;
          generation: string;
          id: string;
        };
        ComputedFields: never;
        Insert: {
          database_id?: string | null;
          generation?: string;
          id?: string;
        };
        Update: {
          database_id?: string | null;
          generation?: string;
          id?: string;
        };
        Relationships: [];
      };
      database_removed_cells: {
        Row: {
          change_id: string;
          column_id: string;
          row_id: string;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          change_id: string;
          column_id: string;
          row_id: string;
          value: NonNullable<Json>;
        };
        Update: {
          change_id?: string;
          column_id?: string;
          row_id?: string;
          value?: NonNullable<Json>;
        };
        Relationships: [
          {
            foreignKeyName: "database_removed_cells_change_id_fkey";
            columns: ["change_id"];
            isOneToOne: false;
            referencedRelation: "database_changes";
            referencedColumns: ["id"];
          },
        ];
      };
      database_revisions: {
        Row: {
          id: string;
          revision: string;
        };
        ComputedFields: never;
        Insert: {
          id: string;
          revision: string;
        };
        Update: {
          id?: string;
          revision?: string;
        };
        Relationships: [
          {
            foreignKeyName: "database_revisions_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "visible_workspace_databases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "database_revisions_id_fkey";
            columns: ["id"];
            isOneToOne: true;
            referencedRelation: "workspace_databases";
            referencedColumns: ["id"];
          },
        ];
      };
      database_rows: {
        Row: {
          created_at: string;
          id: string;
          lock_avatar_url: string | null;
          lock_expires_at: string | null;
          lock_name: string | null;
          lock_token: string | null;
          lock_user_id: string | null;
          owner_id: string | null;
          owner_name: string | null;
          table_id: string;
          values: NonNullable<Json>;
          xrag_origin_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          lock_avatar_url?: string | null;
          lock_expires_at?: string | null;
          lock_name?: string | null;
          lock_token?: string | null;
          lock_user_id?: string | null;
          owner_id?: string | null;
          owner_name?: string | null;
          table_id: string;
          values?: NonNullable<Json>;
          xrag_origin_id?: string | null;
        };
        Update: {
          created_at?: string;
          id?: string;
          lock_avatar_url?: string | null;
          lock_expires_at?: string | null;
          lock_name?: string | null;
          lock_token?: string | null;
          lock_user_id?: string | null;
          owner_id?: string | null;
          owner_name?: string | null;
          table_id?: string;
          values?: NonNullable<Json>;
          xrag_origin_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "database_rows_table_id_fkey";
            columns: ["table_id"];
            isOneToOne: false;
            referencedRelation: "database_tables";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "database_rows_table_id_fkey";
            columns: ["table_id"];
            isOneToOne: false;
            referencedRelation: "visible_database_tables";
            referencedColumns: ["id"];
          },
        ];
      };
      database_tables: {
        Row: {
          access_generation: string;
          columns: NonNullable<Json>;
          created_at: string;
          database_id: string;
          editors_read_only: boolean;
          id: string;
          name: string;
          own_rows_only: boolean;
          row_access: Json | null;
          views: NonNullable<Json>;
          xrag_origin_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          access_generation?: string;
          columns?: NonNullable<Json>;
          created_at?: string;
          database_id: string;
          editors_read_only?: boolean;
          id?: string;
          name: string;
          own_rows_only?: boolean;
          row_access?: Json | null;
          views?: NonNullable<Json>;
          xrag_origin_id?: string | null;
        };
        Update: {
          access_generation?: string;
          columns?: NonNullable<Json>;
          created_at?: string;
          database_id?: string;
          editors_read_only?: boolean;
          id?: string;
          name?: string;
          own_rows_only?: boolean;
          row_access?: Json | null;
          views?: NonNullable<Json>;
          xrag_origin_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "database_tables_database_id_fkey";
            columns: ["database_id"];
            isOneToOne: false;
            referencedRelation: "visible_workspace_databases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "database_tables_database_id_fkey";
            columns: ["database_id"];
            isOneToOne: false;
            referencedRelation: "workspace_databases";
            referencedColumns: ["id"];
          },
        ];
      };
      databases: {
        Row: {
          config: NonNullable<Json>;
          created_at: string;
          description: string;
          id: string;
          name: string;
          organization_id: string | null;
          user_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          config: NonNullable<Json>;
          created_at?: string;
          description: string;
          id?: string;
          name: string;
          organization_id?: string | null;
          user_id?: string | null;
        };
        Update: {
          config?: NonNullable<Json>;
          created_at?: string;
          description?: string;
          id?: string;
          name?: string;
          organization_id?: string | null;
          user_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "databases_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      embeddings_1024: {
        Row: {
          created_at: string;
          database_id: string;
          embedding: string | null;
          id: string;
          object_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          database_id: string;
          embedding?: string | null;
          id?: string;
          object_id: string;
        };
        Update: {
          created_at?: string;
          database_id?: string;
          embedding?: string | null;
          id?: string;
          object_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "embeddings_1024_database_id_fkey";
            columns: ["database_id"];
            isOneToOne: false;
            referencedRelation: "databases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "embeddings_1024_object_id_fkey";
            columns: ["object_id"];
            isOneToOne: false;
            referencedRelation: "source_objects";
            referencedColumns: ["id"];
          },
        ];
      };
      embeddings_1536: {
        Row: {
          created_at: string;
          database_id: string;
          embedding: string | null;
          id: string;
          object_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          database_id: string;
          embedding?: string | null;
          id?: string;
          object_id: string;
        };
        Update: {
          created_at?: string;
          database_id?: string;
          embedding?: string | null;
          id?: string;
          object_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "embeddings_1536_database_id_fkey";
            columns: ["database_id"];
            isOneToOne: false;
            referencedRelation: "databases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "embeddings_1536_object_id_fkey";
            columns: ["object_id"];
            isOneToOne: false;
            referencedRelation: "source_objects";
            referencedColumns: ["id"];
          },
        ];
      };
      embeddings_384: {
        Row: {
          created_at: string;
          database_id: string;
          embedding: string | null;
          id: string;
          object_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          database_id: string;
          embedding?: string | null;
          id?: string;
          object_id: string;
        };
        Update: {
          created_at?: string;
          database_id?: string;
          embedding?: string | null;
          id?: string;
          object_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "embeddings_384_database_id_fkey";
            columns: ["database_id"];
            isOneToOne: false;
            referencedRelation: "databases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "embeddings_384_object_id_fkey";
            columns: ["object_id"];
            isOneToOne: false;
            referencedRelation: "source_objects";
            referencedColumns: ["id"];
          },
        ];
      };
      embeddings_768: {
        Row: {
          created_at: string;
          database_id: string;
          embedding: string | null;
          id: string;
          object_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          database_id: string;
          embedding?: string | null;
          id?: string;
          object_id: string;
        };
        Update: {
          created_at?: string;
          database_id?: string;
          embedding?: string | null;
          id?: string;
          object_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "embeddings_768_database_id_fkey";
            columns: ["database_id"];
            isOneToOne: false;
            referencedRelation: "databases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "embeddings_768_object_id_fkey";
            columns: ["object_id"];
            isOneToOne: false;
            referencedRelation: "source_objects";
            referencedColumns: ["id"];
          },
        ];
      };
      mcp_oauth_sessions: {
        Row: {
          data: NonNullable<Json>;
          server_url: string;
          state: string | null;
          state_expires_at: string | null;
          user_id: string;
          version: string;
        };
        ComputedFields: never;
        Insert: {
          data?: NonNullable<Json>;
          server_url: string;
          state?: string | null;
          state_expires_at?: string | null;
          user_id: string;
          version: string;
        };
        Update: {
          data?: NonNullable<Json>;
          server_url?: string;
          state?: string | null;
          state_expires_at?: string | null;
          user_id?: string;
          version?: string;
        };
        Relationships: [];
      };
      ollama_models: {
        Row: {
          context_size: number;
          created_at: string;
          description: string;
          embedding_vector_size: number | null;
          feature_embedding: boolean;
          feature_tools: boolean;
          feature_vision: boolean;
          id: string;
          identifier: string;
          image: Json | null;
          name: string;
        };
        ComputedFields: never;
        Insert: {
          context_size?: number;
          created_at?: string;
          description?: string;
          embedding_vector_size?: number | null;
          feature_embedding?: boolean;
          feature_tools?: boolean;
          feature_vision?: boolean;
          id?: string;
          identifier: string;
          image?: Json | null;
          name: string;
        };
        Update: {
          context_size?: number;
          created_at?: string;
          description?: string;
          embedding_vector_size?: number | null;
          feature_embedding?: boolean;
          feature_tools?: boolean;
          feature_vision?: boolean;
          id?: string;
          identifier?: string;
          image?: Json | null;
          name?: string;
        };
        Relationships: [];
      };
      organizations: {
        Row: {
          auto_join: boolean | null;
          created_at: string;
          description: string;
          id: string;
          name: string;
          saml_mapping_editor: string | null;
          saml_mapping_user: string | null;
        };
        ComputedFields: never;
        Insert: {
          auto_join?: boolean | null;
          created_at?: string;
          description: string;
          id?: string;
          name: string;
          saml_mapping_editor?: string | null;
          saml_mapping_user?: string | null;
        };
        Update: {
          auto_join?: boolean | null;
          created_at?: string;
          description?: string;
          id?: string;
          name?: string;
          saml_mapping_editor?: string | null;
          saml_mapping_user?: string | null;
        };
        Relationships: [];
      };
      platform_mcp_clients: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          redirect_uris: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          redirect_uris: NonNullable<Json>;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          redirect_uris?: NonNullable<Json>;
        };
        Relationships: [];
      };
      platform_mcp_grants: {
        Row: {
          access_expires_at: string | null;
          access_hash: string | null;
          access_level: string;
          challenge: string;
          client_id: string;
          code_expires_at: string;
          code_hash: string | null;
          created_at: string;
          id: string;
          redirect_uri: string;
          refresh_expires_at: string | null;
          resource: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          access_expires_at?: string | null;
          access_hash?: string | null;
          access_level: string;
          challenge: string;
          client_id: string;
          code_expires_at: string;
          code_hash?: string | null;
          created_at?: string;
          id?: string;
          redirect_uri: string;
          refresh_expires_at?: string | null;
          resource: string;
          user_id: string;
        };
        Update: {
          access_expires_at?: string | null;
          access_hash?: string | null;
          access_level?: string;
          challenge?: string;
          client_id?: string;
          code_expires_at?: string;
          code_hash?: string | null;
          created_at?: string;
          id?: string;
          redirect_uri?: string;
          refresh_expires_at?: string | null;
          resource?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "platform_mcp_grants_client_id_fkey";
            columns: ["client_id"];
            isOneToOne: false;
            referencedRelation: "platform_mcp_clients";
            referencedColumns: ["id"];
          },
        ];
      };
      platform_mcp_refresh_tokens: {
        Row: {
          consumed_at: string | null;
          grant_id: string;
          token_hash: string;
        };
        ComputedFields: never;
        Insert: {
          consumed_at?: string | null;
          grant_id: string;
          token_hash: string;
        };
        Update: {
          consumed_at?: string | null;
          grant_id?: string;
          token_hash?: string;
        };
        Relationships: [
          {
            foreignKeyName: "platform_mcp_refresh_tokens_grant_id_fkey";
            columns: ["grant_id"];
            isOneToOne: false;
            referencedRelation: "platform_mcp_grants";
            referencedColumns: ["id"];
          },
        ];
      };
      provider_connections: {
        Row: {
          client_id: string | null;
          id: string;
          issuer: string | null;
          kind: string;
          market: string | null;
          name: string;
          secret: string | null;
          version: string;
        };
        ComputedFields: never;
        Insert: {
          client_id?: string | null;
          id?: string;
          issuer?: string | null;
          kind: string;
          market?: string | null;
          name: string;
          secret?: string | null;
          version?: string;
        };
        Update: {
          client_id?: string | null;
          id?: string;
          issuer?: string | null;
          kind?: string;
          market?: string | null;
          name?: string;
          secret?: string | null;
          version?: string;
        };
        Relationships: [];
      };
      realtime_document_access: {
        Row: {
          document_id: string;
          id: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          document_id: string;
          id?: string;
          user_id: string;
        };
        Update: {
          document_id?: string;
          id?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "realtime_document_access_document_id_fkey";
            columns: ["document_id"];
            isOneToOne: false;
            referencedRelation: "realtime_documents";
            referencedColumns: ["id"];
          },
        ];
      };
      realtime_documents: {
        Row: {
          created_at: string;
          deleted_at: string | null;
          document_data: string | null;
          document_name: string;
          expires_at: string | null;
          expiry_seconds: number | null;
          id: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          deleted_at?: string | null;
          document_data?: string | null;
          document_name: string;
          expires_at?: string | null;
          expiry_seconds?: number | null;
          id?: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          deleted_at?: string | null;
          document_data?: string | null;
          document_name?: string;
          expires_at?: string | null;
          expiry_seconds?: number | null;
          id?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      repository_file_versions: {
        Row: {
          agent_id: string | null;
          agent_name: string | null;
          created_at: string;
          entry_id: string;
          id: string;
          is_trash_entry: boolean | null;
          parts: string[] | null;
          path: string;
          pending_import_id: string | null;
          pending_source: Json | null;
          removed_by: string | null;
          removed_by_agent: string | null;
          removed_by_agent_name: string | null;
          removed_by_name: string | null;
          repository_id: string;
          size: number;
          trash_id: string | null;
          trashed_at: string | null;
          user_id: string | null;
          user_name: string | null;
        };
        ComputedFields: never;
        Insert: {
          agent_id?: string | null;
          agent_name?: string | null;
          created_at?: string;
          entry_id?: string;
          id?: string;
          is_trash_entry?: never;
          parts?: string[] | null;
          path: string;
          pending_import_id?: string | null;
          pending_source?: Json | null;
          removed_by?: string | null;
          removed_by_agent?: string | null;
          removed_by_agent_name?: string | null;
          removed_by_name?: string | null;
          repository_id: string;
          size: number;
          trash_id?: string | null;
          trashed_at?: string | null;
          user_id?: string | null;
          user_name?: string | null;
        };
        Update: {
          agent_id?: string | null;
          agent_name?: string | null;
          created_at?: string;
          entry_id?: string;
          id?: string;
          is_trash_entry?: never;
          parts?: string[] | null;
          path?: string;
          pending_import_id?: string | null;
          pending_source?: Json | null;
          removed_by?: string | null;
          removed_by_agent?: string | null;
          removed_by_agent_name?: string | null;
          removed_by_name?: string | null;
          repository_id?: string;
          size?: number;
          trash_id?: string | null;
          trashed_at?: string | null;
          user_id?: string | null;
          user_name?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "repository_file_versions_pending_import_id_fkey";
            columns: ["pending_import_id"];
            isOneToOne: false;
            referencedRelation: "xrag_import_transactions";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "repository_file_versions_repository_id_fkey";
            columns: ["repository_id"];
            isOneToOne: false;
            referencedRelation: "databases";
            referencedColumns: ["id"];
          },
        ];
      };
      scheduled_jobs: {
        Row: {
          attempts: number;
          id: string;
          interval_seconds: number | null;
          kind: string;
          lease_token: string | null;
          lease_until: string | null;
          max_attempts: number;
          payload: NonNullable<Json>;
          run_at: string;
          state: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          id: string;
          interval_seconds?: number | null;
          kind: string;
          lease_token?: string | null;
          lease_until?: string | null;
          max_attempts?: number;
          payload?: NonNullable<Json>;
          run_at?: string;
          state?: string;
          updated_at?: string;
        };
        Update: {
          attempts?: number;
          id?: string;
          interval_seconds?: number | null;
          kind?: string;
          lease_token?: string | null;
          lease_until?: string | null;
          max_attempts?: number;
          payload?: NonNullable<Json>;
          run_at?: string;
          state?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      settings_user: {
        Row: {
          created_at: string;
          id: string;
          key: string;
          user_id: string;
          value: NonNullable<Json>;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          key: string;
          user_id?: string;
          value: NonNullable<Json>;
        };
        Update: {
          created_at?: string;
          id?: string;
          key?: string;
          user_id?: string;
          value?: NonNullable<Json>;
        };
        Relationships: [];
      };
      source_folders: {
        Row: {
          created_at: string;
          database_id: string;
          id: string;
          name: string;
          parent_folder_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          database_id: string;
          id?: string;
          name: string;
          parent_folder_id?: string | null;
        };
        Update: {
          created_at?: string;
          database_id?: string;
          id?: string;
          name?: string;
          parent_folder_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "source_folders_database_id_fkey";
            columns: ["database_id"];
            isOneToOne: false;
            referencedRelation: "databases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "source_folders_parent_folder_id_fkey";
            columns: ["parent_folder_id"];
            isOneToOne: false;
            referencedRelation: "source_folders";
            referencedColumns: ["id"];
          },
        ];
      };
      source_objects: {
        Row: {
          content: string;
          created_at: string;
          id: string;
          page: number | null;
          source_id: string;
        };
        ComputedFields: never;
        Insert: {
          content: string;
          created_at?: string;
          id?: string;
          page?: number | null;
          source_id: string;
        };
        Update: {
          content?: string;
          created_at?: string;
          id?: string;
          page?: number | null;
          source_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "source_objects_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
        ];
      };
      sources: {
        Row: {
          created_at: string;
          database_id: string;
          id: string;
          mime_type: string;
          name: string;
          source_folder_id: string | null;
          url: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          database_id: string;
          id?: string;
          mime_type: string;
          name: string;
          source_folder_id?: string | null;
          url: string;
        };
        Update: {
          created_at?: string;
          database_id?: string;
          id?: string;
          mime_type?: string;
          name?: string;
          source_folder_id?: string | null;
          url?: string;
        };
        Relationships: [
          {
            foreignKeyName: "sources_database_id_fkey";
            columns: ["database_id"];
            isOneToOne: false;
            referencedRelation: "databases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sources_source_folder_id_fkey";
            columns: ["source_folder_id"];
            isOneToOne: false;
            referencedRelation: "source_folders";
            referencedColumns: ["id"];
          },
        ];
      };
      storage_file_locks: {
        Row: {
          bucket: string;
          expires_at: string;
          path: string;
          token: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          bucket: string;
          expires_at: string;
          path: string;
          token: string;
          user_id: string;
        };
        Update: {
          bucket?: string;
          expires_at?: string;
          path?: string;
          token?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      system_settings: {
        Row: {
          created_at: string;
          id: string;
          key: string;
          value: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          key: string;
          value: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          key?: string;
          value?: string;
        };
        Relationships: [];
      };
      task_claims: {
        Row: {
          chat_document_name: string | null;
          completed_at: string | null;
          expires_at: string;
          owner_token: string;
          recovery_pending: boolean;
          snapshot: string | null;
          state: string;
          task_id: string;
        };
        ComputedFields: never;
        Insert: {
          chat_document_name?: string | null;
          completed_at?: string | null;
          expires_at: string;
          owner_token: string;
          recovery_pending?: boolean;
          snapshot?: string | null;
          state: string;
          task_id: string;
        };
        Update: {
          chat_document_name?: string | null;
          completed_at?: string | null;
          expires_at?: string;
          owner_token?: string;
          recovery_pending?: boolean;
          snapshot?: string | null;
          state?: string;
          task_id?: string;
        };
        Relationships: [];
      };
      text_searches: {
        Row: {
          created_at: string;
          database_id: string;
          id: string;
          object_id: string;
          text_search_vector: unknown;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          database_id: string;
          id?: string;
          object_id: string;
          text_search_vector: unknown;
        };
        Update: {
          created_at?: string;
          database_id?: string;
          id?: string;
          object_id?: string;
          text_search_vector?: unknown;
        };
        Relationships: [
          {
            foreignKeyName: "text_searches_database_id_fkey";
            columns: ["database_id"];
            isOneToOne: false;
            referencedRelation: "databases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "text_searches_object_id_fkey";
            columns: ["object_id"];
            isOneToOne: false;
            referencedRelation: "source_objects";
            referencedColumns: ["id"];
          },
        ];
      };
      transcribers: {
        Row: {
          ai_model_id: string | null;
          config: Json | null;
          created_at: string;
          description: string | null;
          id: string;
          name: string | null;
          organization_id: string;
          prompt: string | null;
        };
        ComputedFields: never;
        Insert: {
          ai_model_id?: string | null;
          config?: Json | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string | null;
          organization_id: string;
          prompt?: string | null;
        };
        Update: {
          ai_model_id?: string | null;
          config?: Json | null;
          created_at?: string;
          description?: string | null;
          id?: string;
          name?: string | null;
          organization_id?: string;
          prompt?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "transcribers_ai_model_id_fkey";
            columns: ["ai_model_id"];
            isOneToOne: false;
            referencedRelation: "ai_models";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "transcribers_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      transcriptions: {
        Row: {
          content: Json | null;
          created_at: string;
          file_full_path: string | null;
          id: string;
          summary: string | null;
          transcriber_id: string | null;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          content?: Json | null;
          created_at?: string;
          file_full_path?: string | null;
          id?: string;
          summary?: string | null;
          transcriber_id?: string | null;
          user_id: string;
        };
        Update: {
          content?: Json | null;
          created_at?: string;
          file_full_path?: string | null;
          id?: string;
          summary?: string | null;
          transcriber_id?: string | null;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "transcriptions_transcriber_id_fkey";
            columns: ["transcriber_id"];
            isOneToOne: false;
            referencedRelation: "transcribers";
            referencedColumns: ["id"];
          },
        ];
      };
      user_password_reset_key: {
        Row: {
          created_at: string;
          expires: string;
          for_user_id: string;
          id: string;
          reset_key: string;
          used: string | null;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          expires: string;
          for_user_id: string;
          id?: string;
          reset_key: string;
          used?: string | null;
        };
        Update: {
          created_at?: string;
          expires?: string;
          for_user_id?: string;
          id?: string;
          reset_key?: string;
          used?: string | null;
        };
        Relationships: [];
      };
      user_profiles: {
        Row: {
          avatar_url: string | null;
          first_name: string | null;
          id: string;
          last_name: string | null;
        };
        ComputedFields: never;
        Insert: {
          avatar_url?: string | null;
          first_name?: string | null;
          id: string;
          last_name?: string | null;
        };
        Update: {
          avatar_url?: string | null;
          first_name?: string | null;
          id?: string;
          last_name?: string | null;
        };
        Relationships: [];
      };
      user_roles: {
        Row: {
          created_at: string;
          id: string;
          organization_id: string | null;
          role: Database["public"]["Enums"]["user_role"];
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          organization_id?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          organization_id?: string | null;
          role?: Database["public"]["Enums"]["user_role"];
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "public_user_roles_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      workspace_databases: {
        Row: {
          color: Json | null;
          description: string;
          icon: Json | null;
          id: string;
          name: string;
          organization_id: string;
          revision: string;
        };
        ComputedFields: never;
        Insert: {
          color?: Json | null;
          description?: string;
          icon?: Json | null;
          id?: string;
          name: string;
          organization_id: string;
          revision?: string;
        };
        Update: {
          color?: Json | null;
          description?: string;
          icon?: Json | null;
          id?: string;
          name?: string;
          organization_id?: string;
          revision?: string;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_databases_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      xrag_export_jobs: {
        Row: {
          attempts: number;
          bytes_uploaded: number;
          claims: NonNullable<Json>;
          created_at: string;
          id: string;
          lease_until: string | null;
          name: string;
          object_path: string | null;
          owner_token: string | null;
          package_id: string | null;
          retry_at: string;
          selections: NonNullable<Json>;
          state: string;
          total_bytes: number | null;
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          bytes_uploaded?: number;
          claims: NonNullable<Json>;
          created_at?: string;
          id?: string;
          lease_until?: string | null;
          name: string;
          object_path?: string | null;
          owner_token?: string | null;
          package_id?: string | null;
          retry_at?: string;
          selections: NonNullable<Json>;
          state?: string;
          total_bytes?: number | null;
          updated_at?: string;
          user_id: string;
        };
        Update: {
          attempts?: number;
          bytes_uploaded?: number;
          claims?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          lease_until?: string | null;
          name?: string;
          object_path?: string | null;
          owner_token?: string | null;
          package_id?: string | null;
          retry_at?: string;
          selections?: NonNullable<Json>;
          state?: string;
          total_bytes?: number | null;
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "xrag_export_jobs_package_id_fkey";
            columns: ["package_id"];
            isOneToOne: false;
            referencedRelation: "xrag_packages";
            referencedColumns: ["id"];
          },
        ];
      };
      xrag_import_reservations: {
        Row: {
          import_id: string;
          path: string;
        };
        ComputedFields: never;
        Insert: {
          import_id: string;
          path: string;
        };
        Update: {
          import_id?: string;
          path?: string;
        };
        Relationships: [
          {
            foreignKeyName: "xrag_import_reservations_import_id_fkey";
            columns: ["import_id"];
            isOneToOne: false;
            referencedRelation: "xrag_import_transactions";
            referencedColumns: ["id"];
          },
        ];
      };
      xrag_import_storage_tokens: {
        Row: {
          import_id: string;
          token: string;
        };
        ComputedFields: never;
        Insert: {
          import_id: string;
          token: string;
        };
        Update: {
          import_id?: string;
          token?: string;
        };
        Relationships: [
          {
            foreignKeyName: "xrag_import_storage_tokens_import_id_fkey";
            columns: ["import_id"];
            isOneToOne: false;
            referencedRelation: "xrag_import_transactions";
            referencedColumns: ["id"];
          },
        ];
      };
      xrag_import_transactions: {
        Row: {
          cleaned_at: string | null;
          created_at: string;
          expires_at: string;
          files_applied: boolean;
          id: string;
          plan: NonNullable<Json>;
          result: Json | null;
          state: string;
          token: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          cleaned_at?: string | null;
          created_at?: string;
          expires_at?: string;
          files_applied?: boolean;
          id: string;
          plan: NonNullable<Json>;
          result?: Json | null;
          state?: string;
          token: string;
          user_id: string;
        };
        Update: {
          cleaned_at?: string | null;
          created_at?: string;
          expires_at?: string;
          files_applied?: boolean;
          id?: string;
          plan?: NonNullable<Json>;
          result?: Json | null;
          state?: string;
          token?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      xrag_package_items: {
        Row: {
          kind: string;
          name: string;
          package_id: string;
          resource_id: string;
        };
        ComputedFields: never;
        Insert: {
          kind: string;
          name: string;
          package_id: string;
          resource_id: string;
        };
        Update: {
          kind?: string;
          name?: string;
          package_id?: string;
          resource_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "xrag_package_items_package_id_fkey";
            columns: ["package_id"];
            isOneToOne: false;
            referencedRelation: "xrag_packages";
            referencedColumns: ["id"];
          },
        ];
      };
      xrag_packages: {
        Row: {
          created_at: string;
          id: string;
          name: string;
          owner_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          name: string;
          owner_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          name?: string;
          owner_id?: string;
        };
        Relationships: [];
      };
      xrag_prepared_uploads: {
        Row: {
          created_at: string;
          digest: string;
          discarding: boolean;
          entries: NonNullable<Json>;
          id: string;
          name: string;
          prefix: string;
          size: number;
          source_path: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          digest: string;
          discarding?: boolean;
          entries: NonNullable<Json>;
          id: string;
          name: string;
          prefix: string;
          size: number;
          source_path: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          digest?: string;
          discarding?: boolean;
          entries?: NonNullable<Json>;
          id?: string;
          name?: string;
          prefix?: string;
          size?: number;
          source_path?: string;
          user_id?: string;
        };
        Relationships: [];
      };
      xrag_resource_origins: {
        Row: {
          kind: string;
          local_id: string;
          origin_id: string;
          workspace_id: string;
        };
        ComputedFields: never;
        Insert: {
          kind: string;
          local_id: string;
          origin_id: string;
          workspace_id: string;
        };
        Update: {
          kind?: string;
          local_id?: string;
          origin_id?: string;
          workspace_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "xrag_resource_origins_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      text_searches_with_sources: {
        Row: {
          created_at: string | null;
          database_id: string | null;
          id: string | null;
          object_id: string | null;
          source_id: string | null;
          text_search_vector: unknown;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "source_objects_source_id_fkey";
            columns: ["source_id"];
            isOneToOne: false;
            referencedRelation: "sources";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "text_searches_database_id_fkey";
            columns: ["database_id"];
            isOneToOne: false;
            referencedRelation: "databases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "text_searches_object_id_fkey";
            columns: ["object_id"];
            isOneToOne: false;
            referencedRelation: "source_objects";
            referencedColumns: ["id"];
          },
        ];
      };
      visible_database_rows: {
        Row: {
          can_write: boolean | null;
          created_at: string | null;
          database_id: string | null;
          id: string | null;
          lock_avatar_url: string | null;
          lock_expires_at: string | null;
          lock_name: string | null;
          lock_user_id: string | null;
          owner_id: string | null;
          owner_name: string | null;
          table_id: string | null;
          values: Json | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "database_rows_table_id_fkey";
            columns: ["table_id"];
            isOneToOne: false;
            referencedRelation: "database_tables";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "database_rows_table_id_fkey";
            columns: ["table_id"];
            isOneToOne: false;
            referencedRelation: "visible_database_tables";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "database_tables_database_id_fkey";
            columns: ["database_id"];
            isOneToOne: false;
            referencedRelation: "visible_workspace_databases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "database_tables_database_id_fkey";
            columns: ["database_id"];
            isOneToOne: false;
            referencedRelation: "workspace_databases";
            referencedColumns: ["id"];
          },
        ];
      };
      visible_database_tables: {
        Row: {
          access_modes: Json | null;
          columns: Json | null;
          created_at: string | null;
          database_id: string | null;
          editors_read_only: boolean | null;
          id: string | null;
          name: string | null;
          own_rows_only: boolean | null;
          row_access: Json | null;
          views: Json | null;
        };
        ComputedFields: never;
        Relationships: [
          {
            foreignKeyName: "database_tables_database_id_fkey";
            columns: ["database_id"];
            isOneToOne: false;
            referencedRelation: "visible_workspace_databases";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "database_tables_database_id_fkey";
            columns: ["database_id"];
            isOneToOne: false;
            referencedRelation: "workspace_databases";
            referencedColumns: ["id"];
          },
        ];
      };
      visible_workspace_databases: {
        Row: {
          color: Json | null;
          description: string | null;
          icon: Json | null;
          id: string | null;
          name: string | null;
          organization_id: string | null;
          revision: string | null;
        };
        ComputedFields: never;
        Insert: {
          color?: Json | null;
          description?: string | null;
          icon?: Json | null;
          id?: string | null;
          name?: string | null;
          organization_id?: string | null;
          revision?: never;
        };
        Update: {
          color?: Json | null;
          description?: string | null;
          icon?: Json | null;
          id?: string | null;
          name?: string | null;
          organization_id?: string | null;
          revision?: never;
        };
        Relationships: [
          {
            foreignKeyName: "workspace_databases_organization_id_fkey";
            columns: ["organization_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Functions: {
      acquire_storage_file_lock: {
        Args: { p_bucket: string; p_path: string; p_token: string };
        Returns: boolean;
      };
      agent_config_has_no_credentials: {
        Args: { p_config: Json };
        Returns: boolean;
      };
      authorize:
        | {
            Args: { p_role: Database["public"]["Enums"]["user_role"] };
            Returns: boolean;
          }
        | {
            Args: {
              p_organization_id: string;
              p_role: Database["public"]["Enums"]["user_role"];
            };
            Returns: boolean;
          };
      begin_automation_run: {
        Args: { p_id: string; p_token: string };
        Returns: {
          activity_id: string;
          automation_id: string;
          created_at: string;
          error_code: string | null;
          event: Json | null;
          finished_at: string | null;
          id: string;
          occurrence: string;
          revision: string;
          started_at: string | null;
          state: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "automation_runs";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      begin_chat_expiration: {
        Args: { p_document_name: string; p_token: string };
        Returns: {
          created_at: string;
          deleted_at: string | null;
          document_data: string | null;
          document_name: string;
          expires_at: string | null;
          expiry_seconds: number | null;
          id: string;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "realtime_documents";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      begin_xrag_import: {
        Args: {
          p_id: string;
          p_plan: Json;
          p_token: string;
          p_user_id: string;
        };
        Returns: Json;
      };
      can_access: {
        Args: {
          minimum_role: string;
          owner_id: string;
          user_id: string;
          user_role: string;
        };
        Returns: boolean;
      };
      can_view_endpoint: {
        Args: { user_role: string; visibility: string };
        Returns: boolean;
      };
      cancel_repository_trash: { Args: { p_id: string }; Returns: undefined };
      capture_repository_version: {
        Args: {
          p_id: string;
          p_parts: string[];
          p_path: string;
          p_repository: string;
        };
        Returns: undefined;
      };
      change_database_row: {
        Args: {
          p_activity_id?: string;
          p_agent_id?: string;
          p_columns?: Json;
          p_database_id: string;
          p_operation: string;
          p_row_id: string;
          p_table_id: string;
          p_token?: string;
          p_undo_of?: string;
          p_user_id: string;
          p_values?: Json;
          p_workspace_admin?: boolean;
        };
        Returns: Json;
      };
      change_reviewed_database_row: {
        Args: {
          p_columns: Json;
          p_database_id: string;
          p_expected_values: Json;
          p_operation: string;
          p_row_id: string;
          p_table_id: string;
          p_user_id: string;
          p_values?: Json;
          p_workspace_admin: boolean;
        };
        Returns: Json;
      };
      claim_artifact_publication: {
        Args: { p_owner_token: string };
        Returns: {
          announced_at: string | null;
          artifact_id: string | null;
          attempts: number;
          cleaned_at: string | null;
          created_at: string;
          error_code: string | null;
          id: string;
          lease_until: string | null;
          name: string;
          owner_token: string | null;
          retained_object_id: string | null;
          retry_at: string;
          state: string;
          updated_at: string;
          upload_path: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "artifact_publications";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      claim_background_task: {
        Args: {
          p_chat_document_name?: string;
          p_owner_token: string;
          p_snapshot: string;
          p_task_id: string;
        };
        Returns: {
          chat_document_name: string | null;
          completed_at: string | null;
          expires_at: string;
          owner_token: string;
          recovery_pending: boolean;
          snapshot: string | null;
          state: string;
          task_id: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "task_claims";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      claim_scheduled_job: {
        Args: { p_kinds: string[] };
        Returns: {
          attempts: number;
          id: string;
          interval_seconds: number | null;
          kind: string;
          lease_token: string | null;
          lease_until: string | null;
          max_attempts: number;
          payload: NonNullable<Json>;
          run_at: string;
          state: string;
          updated_at: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "scheduled_jobs";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      claim_xrag_export: {
        Args: { p_owner_token: string };
        Returns: {
          attempts: number;
          bytes_uploaded: number;
          claims: NonNullable<Json>;
          created_at: string;
          id: string;
          lease_until: string | null;
          name: string;
          object_path: string | null;
          owner_token: string | null;
          package_id: string | null;
          retry_at: string;
          selections: NonNullable<Json>;
          state: string;
          total_bytes: number | null;
          updated_at: string;
          user_id: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "xrag_export_jobs";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      commit_xrag_import: {
        Args: { p_id: string; p_token: string };
        Returns: Json;
      };
      create_agent_with_identity: {
        Args: {
          p_agent_id: string;
          p_config: Json;
          p_copy_agent_id?: string;
          p_copy_workspace_id?: string;
          p_description: string;
          p_fallback_global_id?: string;
          p_global_id: string;
          p_name: string;
          p_workspace_id: string;
        };
        Returns: undefined;
      };
      create_external_ai_model: {
        Args: {
          api_key: string;
          base_url: string;
          context_size?: number;
          embedding_vector_size?: number;
          external_model_id: string;
          model_name: string;
          model_type?: Database["public"]["Enums"]["ai_model_type"];
          provider?: string;
          region?: string;
        };
        Returns: string;
      };
      custom_access_token_hook: { Args: { event: Json }; Returns: Json };
      database_kanban_columns: {
        Args: { p_database_id: string; p_table_id: string; p_view_id: string };
        Returns: Json;
      };
      database_kanban_order: {
        Args: { p_database_id: string; p_table_id: string; p_view_id: string };
        Returns: string[];
      };
      database_session_deadline: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      database_visible_revision: {
        Args: { p_database_id: string; p_table_id?: string };
        Returns: string;
      };
      decrement_current_streams: {
        Args: { p_box_id: string; p_model_identifier: string };
        Returns: undefined;
      };
      enqueue_automation_manual: {
        Args: {
          p_event: Json;
          p_id: string;
          p_request_id: string;
          p_revision: string;
          p_user_id: string;
        };
        Returns: string;
      };
      enqueue_automation_storage_event: {
        Args: { bucket: string; event_name: string; object_name: string };
        Returns: undefined;
      };
      enqueue_automation_time: {
        Args: {
          p_due: string;
          p_id: string;
          p_next: string;
          p_revision: string;
        };
        Returns: undefined;
      };
      ensure_realtime_document: {
        Args: { p_document_name: string; p_user_ids: string[] };
        Returns: string;
      };
      exchange_platform_mcp_code: {
        Args: {
          p_access_hash: string;
          p_challenge: string;
          p_client_id: string;
          p_code_hash: string;
          p_redirect_uri: string;
          p_resource: string;
        };
        Returns: boolean;
      };
      exchange_platform_mcp_tokens: {
        Args: {
          p_access_hash: string;
          p_challenge: string;
          p_client_id: string;
          p_code_hash: string;
          p_redirect_uri: string;
          p_refresh_hash: string;
          p_resource: string;
        };
        Returns: string;
      };
      expire_artifact_uploads: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      expire_background_tasks: {
        Args: Record<PropertyKey, never>;
        Returns: {
          chat_document_name: string | null;
          completed_at: string | null;
          expires_at: string;
          owner_token: string;
          recovery_pending: boolean;
          snapshot: string | null;
          state: string;
          task_id: string;
        }[];
        SetofOptions: {
          from: "*";
          to: "task_claims";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      expire_repository_versions: {
        Args: Record<PropertyKey, never>;
        Returns: {
          bucket: string;
          object_path: string;
        }[];
      };
      expired_xrag_exports: {
        Args: Record<PropertyKey, never>;
        Returns: {
          name: string;
        }[];
      };
      expired_xrag_prepared_objects: {
        Args: Record<PropertyKey, never>;
        Returns: {
          name: string;
        }[];
      };
      expired_xrag_prepared_uploads: {
        Args: Record<PropertyKey, never>;
        Returns: {
          source_path: string;
        }[];
      };
      expired_xrag_transfers: {
        Args: Record<PropertyKey, never>;
        Returns: {
          name: string;
        }[];
      };
      fail_artifact_publication: {
        Args: { p_id: string; p_owner_token: string; p_retryable: boolean };
        Returns: boolean;
      };
      finish_artifact_publication: {
        Args: { p_id: string; p_metadata: Json; p_owner_token: string };
        Returns: string;
      };
      finish_background_task: {
        Args: {
          p_owner_token: string;
          p_snapshot: string;
          p_state: string;
          p_task_id: string;
        };
        Returns: boolean;
      };
      finish_scheduled_job: {
        Args: { p_id: string; p_success: boolean; p_token: string };
        Returns: boolean;
      };
      finish_xrag_import_rollback: {
        Args: { p_id: string; p_token: string };
        Returns: undefined;
      };
      generate_custom_id: { Args: Record<PropertyKey, never>; Returns: string };
      get_parent_folders: {
        Args: { folder_id: string };
        Returns: {
          created_at: string;
          database_id: string;
          id: string;
          name: string;
          parent_folder_id: string | null;
        }[];
        SetofOptions: {
          from: "*";
          to: "source_folders";
          isOneToOne: false;
          isSetofReturn: true;
        };
      };
      get_xrag_import_status: {
        Args: { p_upload_id: string };
        Returns: string;
      };
      import_xrag_resources: {
        Args: {
          p_entries: Json;
          p_new_workspace_name?: string;
          p_workspace_id: string;
        };
        Returns: undefined;
      };
      is_chat_deleted: { Args: { p_document_name: string }; Returns: boolean };
      list_storage_cleanup_batch: {
        Args: { p_bucket: string; p_root: string };
        Returns: {
          name: string;
        }[];
      };
      match_embeddings_1024: {
        Args: {
          match_count: number;
          match_threshold: number;
          param_database_id: string;
          query_embedding_1024: string;
        };
        Returns: Record<string, unknown>[];
      };
      match_embeddings_1024_v2: {
        Args: {
          param_database_id: string;
          param_embedding: string;
          param_limit: number;
          param_offset: number;
          param_threshold: number;
        };
        Returns: Record<string, unknown>[];
      };
      match_embeddings_1536: {
        Args: {
          match_count: number;
          match_threshold: number;
          param_database_id: string;
          query_embedding_1536: string;
        };
        Returns: Record<string, unknown>[];
      };
      match_embeddings_1536_v2: {
        Args: {
          param_database_id: string;
          param_embedding: string;
          param_limit: number;
          param_offset: number;
          param_threshold: number;
        };
        Returns: Record<string, unknown>[];
      };
      match_embeddings_384: {
        Args: {
          match_count: number;
          match_threshold: number;
          param_database_id: string;
          query_embedding_384: string;
        };
        Returns: Record<string, unknown>[];
      };
      match_embeddings_384_v2: {
        Args: {
          param_database_id: string;
          param_embedding: string;
          param_limit: number;
          param_offset: number;
          param_threshold: number;
        };
        Returns: Record<string, unknown>[];
      };
      match_embeddings_768: {
        Args: {
          match_count: number;
          match_threshold: number;
          param_database_id: string;
          query_embedding_768: string;
        };
        Returns: Record<string, unknown>[];
      };
      match_embeddings_768_v2: {
        Args: {
          param_database_id: string;
          param_embedding: string;
          param_limit: number;
          param_offset: number;
          param_threshold: number;
        };
        Returns: Record<string, unknown>[];
      };
      move_database_kanban_card: {
        Args: {
          p_activity_id?: string;
          p_agent_id?: string;
          p_before_row_id?: string;
          p_columns: Json;
          p_database_id: string;
          p_expected_values: Json;
          p_row_id: string;
          p_table_id: string;
          p_user_id: string;
          p_values: Json;
          p_view_id: string;
          p_workspace_admin: boolean;
        };
        Returns: undefined;
      };
      prune_task_claim_snapshots: {
        Args: Record<PropertyKey, never>;
        Returns: number;
      };
      prune_xrag_import_transactions: {
        Args: Record<PropertyKey, never>;
        Returns: undefined;
      };
      publish_repository_change: {
        Args: {
          p_agent?: string;
          p_move_from?: string;
          p_path: string;
          p_repository: string;
          p_restore?: string;
          p_trash?: string;
          p_user: string;
        };
        Returns: undefined;
      };
      purge_chat_task_snapshots: {
        Args: { p_document_name: string };
        Returns: undefined;
      };
      refresh_platform_mcp_tokens: {
        Args: {
          p_access_hash: string;
          p_client_id: string;
          p_next_refresh_hash: string;
          p_refresh_hash: string;
          p_resource?: string;
          p_scope?: string;
        };
        Returns: string;
      };
      reissue_password_reset_key: {
        Args: { new_reset_key: string; target_user_id: string };
        Returns: string;
      };
      release_storage_file_lock: {
        Args: { p_bucket: string; p_path: string; p_token: string };
        Returns: undefined;
      };
      removable_xrag_objects: {
        Args: { p_bucket: string; p_paths: string[]; p_source_path: string };
        Returns: string[];
      };
      renew_artifact_publication: {
        Args: { p_id: string; p_owner_token: string };
        Returns: boolean;
      };
      renew_background_task: {
        Args: { p_owner_token: string; p_task_id: string };
        Returns: boolean;
      };
      renew_database_row_lock: {
        Args: {
          p_database_id: string;
          p_row_id: string;
          p_table_id: string;
          p_token: string;
          p_user_id: string;
          p_workspace_admin?: boolean;
        };
        Returns: Json;
      };
      renew_scheduled_job: {
        Args: { p_id: string; p_token: string };
        Returns: boolean;
      };
      replace_database_columns: {
        Args: {
          p_agent_id?: string;
          p_columns: Json;
          p_database_id: string;
          p_removed_id?: string;
          p_revision: string;
          p_table_id: string;
          p_undo_of?: string;
          p_user_id: string;
        };
        Returns: string;
      };
      replace_file_index: {
        Args: {
          p_chunks: Json;
          p_embedding_dimension: number;
          p_keyword: boolean;
          p_mime_type: string;
          p_name: string;
          p_repository_id: string;
          p_url: string;
        };
        Returns: undefined;
      };
      repository_source_objects: { Args: { p_path: string }; Returns: Json };
      reserve_xrag_import: {
        Args: {
          p_id: string;
          p_plan: Json;
          p_token: string;
          p_user_id: string;
        };
        Returns: undefined;
      };
      revoke_platform_mcp_grant: {
        Args: { p_client_id: string; p_token_hash: string };
        Returns: undefined;
      };
      save_agent_with_mcp_credentials: {
        Args: {
          p_agent_id: string;
          p_config: Json;
          p_copy_agent_id?: string;
          p_copy_workspace_id?: string;
          p_description: string;
          p_expected_workspace_id?: string;
          p_name: string;
          p_workspace_id: string;
        };
        Returns: undefined;
      };
      set_chat_expiration: {
        Args: { p_document_name: string; p_seconds: number; p_user_id: string };
        Returns: string;
      };
      set_database_kanban_columns: {
        Args: {
          p_database_id: string;
          p_expected_order: Json;
          p_group_column_id: string;
          p_order: Json;
          p_table_id: string;
          p_view_id: string;
        };
        Returns: undefined;
      };
      set_database_views: {
        Args: {
          p_columns: Json;
          p_database_id: string;
          p_expected_views: Json;
          p_table_id: string;
          p_views: Json;
        };
        Returns: undefined;
      };
      set_xrag_import_plan: {
        Args: { p_id: string; p_plan: Json; p_token: string };
        Returns: Json;
      };
      supabase_url: { Args: Record<PropertyKey, never>; Returns: string };
      update_external_ai_model: {
        Args: {
          api_key: string;
          base_url: string;
          context_size?: number;
          embedding_vector_size?: number;
          external_model_id: string;
          model_type?: Database["public"]["Enums"]["ai_model_type"];
          provider: string;
          region?: string;
          target_model_id: string;
        };
        Returns: undefined;
      };
      update_xrag_export: {
        Args: {
          p_bytes?: number;
          p_id: string;
          p_owner_token: string;
          p_path?: string;
          p_state?: string;
          p_total?: number;
        };
        Returns: boolean;
      };
      upsert_current_streams: {
        Args: { p_box_id: string; p_model_identifier: string };
        Returns: undefined;
      };
      xrag_database_snapshot: { Args: { p_id: string }; Returns: Json };
      xrag_import_base_path: { Args: { p_path: string }; Returns: string };
      xrag_object_is_retained: {
        Args: { p_object_id: string };
        Returns: boolean;
      };
      xrag_resource_revision: {
        Args: { p_id: string; p_kind: string; p_workspace_id: string };
        Returns: string;
      };
    };
    Enums: {
      activity_type: "chat" | "transcribe";
      activity_worker_state: "pending" | "running" | "success" | "error";
      ai_model_type:
        | "ollama_llm_v1"
        | "ollama_embedding_v1"
        | "mlx_whisper_v1"
        | "external_llm_v1"
        | "external_embedding_v1"
        | "external_transcription_v1";
      box_xrag_action_state: "pending" | "running" | "success" | "error";
      chatbot_endpoint_visibility: "draft" | "internal" | "public";
      chatbot_visibility: "public" | "users" | "editors";
      user_role: "admin" | "editor" | "user" | "workspace-admin";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      activity_type: ["chat", "transcribe"],
      activity_worker_state: ["pending", "running", "success", "error"],
      ai_model_type: [
        "ollama_llm_v1",
        "ollama_embedding_v1",
        "mlx_whisper_v1",
        "external_llm_v1",
        "external_embedding_v1",
        "external_transcription_v1",
      ],
      box_xrag_action_state: ["pending", "running", "success", "error"],
      chatbot_endpoint_visibility: ["draft", "internal", "public"],
      chatbot_visibility: ["public", "users", "editors"],
      user_role: ["admin", "editor", "user", "workspace-admin"],
    },
  },
} as const;
