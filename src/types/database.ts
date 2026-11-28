/**
 * Database type definitions.
 * In production, generate with: npm run db:types
 * This file provides the type structure for development.
 */

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type AppRole = "super_admin" | "org_admin" | "manager" | "member" | "guest";
export type TaskStatus = "backlog" | "todo" | "in_progress" | "in_review" | "done" | "cancelled";
export type TaskPriority = "none" | "low" | "medium" | "high" | "urgent";
export type InvitationStatus = "pending" | "accepted" | "declined" | "expired";
export type ProjectStatus = "active" | "paused" | "completed" | "archived";
export type SprintStatus = "planning" | "active" | "completed" | "cancelled";
export type MriFileFormat = "jpeg" | "png" | "dicom" | "nifti" | "nifti-gzip";
export type MriAnalysisStatus = "uploaded" | "processing" | "complete" | "failed" | "model_unavailable";

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          full_name: string | null;
          email: string | null;
          avatar_url: string | null;
          bio: string | null;
          timezone: string;
          is_platform_admin: boolean;
          onboarding_completed: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["profiles"]["Row"], "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["profiles"]["Insert"]>;
        Relationships: [];
      };
      organizations: {
        Row: {
          id: string;
          name: string;
          slug: string;
          logo_url: string | null;
          billing_email: string | null;
          metadata: Json;
          created_by: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: Omit<Database["public"]["Tables"]["organizations"]["Row"], "id" | "created_at" | "updated_at" | "deleted_at">;
        Update: Partial<Database["public"]["Tables"]["organizations"]["Insert"]>;
        Relationships: [];
      };
      organization_members: {
        Row: {
          id: string;
          org_id: string;
          user_id: string;
          role: AppRole;
          joined_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["organization_members"]["Row"], "id" | "joined_at">;
        Update: Partial<Pick<Database["public"]["Tables"]["organization_members"]["Row"], "role">>;
        Relationships: [
          {
            foreignKeyName: "organization_members_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      teams: {
        Row: {
          id: string;
          org_id: string;
          name: string;
          description: string | null;
          identifier: string;
          created_by: string | null;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: Omit<Database["public"]["Tables"]["teams"]["Row"], "id" | "created_at" | "updated_at" | "deleted_at">;
        Update: Partial<Database["public"]["Tables"]["teams"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "teams_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      projects: {
        Row: {
          id: string;
          org_id: string;
          team_id: string | null;
          name: string;
          description: string | null;
          identifier: string;
          status: ProjectStatus;
          lead_id: string | null;
          created_by: string | null;
          task_counter: number;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: Omit<Database["public"]["Tables"]["projects"]["Row"], "id" | "task_counter" | "created_at" | "updated_at" | "deleted_at">;
        Update: Partial<Database["public"]["Tables"]["projects"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "projects_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "projects_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      tasks: {
        Row: {
          id: string;
          project_id: string;
          org_id: string;
          sprint_id: string | null;
          parent_task_id: string | null;
          identifier: string | null;
          title: string;
          description: string | null;
          status: TaskStatus;
          priority: TaskPriority;
          assignee_id: string | null;
          reporter_id: string | null;
          position: number;
          estimated_points: number | null;
          due_date: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["tasks"]["Row"], "id" | "identifier" | "org_id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["tasks"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "tasks_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_parent_task_id_fkey";
            columns: ["parent_task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tasks_sprint_id_fkey";
            columns: ["sprint_id"];
            isOneToOne: false;
            referencedRelation: "sprints";
            referencedColumns: ["id"];
          },
        ];
      };
      task_comments: {
        Row: {
          id: string;
          task_id: string;
          org_id: string;
          author_id: string;
          content: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["task_comments"]["Row"], "id" | "org_id" | "created_at" | "updated_at">;
        Update: Partial<Pick<Database["public"]["Tables"]["task_comments"]["Row"], "content">>;
        Relationships: [
          {
            foreignKeyName: "task_comments_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_comments_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      sprints: {
        Row: {
          id: string;
          project_id: string;
          org_id: string;
          name: string;
          goal: string | null;
          start_date: string | null;
          end_date: string | null;
          status: SprintStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["sprints"]["Row"], "id" | "org_id" | "created_at" | "updated_at">;
        Update: Partial<Database["public"]["Tables"]["sprints"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "sprints_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "sprints_project_id_fkey";
            columns: ["project_id"];
            isOneToOne: false;
            referencedRelation: "projects";
            referencedColumns: ["id"];
          },
        ];
      };
      labels: {
        Row: {
          id: string;
          org_id: string;
          name: string;
          color: string;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["labels"]["Row"], "id" | "created_at">;
        Update: Partial<Database["public"]["Tables"]["labels"]["Insert"]>;
        Relationships: [
          {
            foreignKeyName: "labels_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      invitations: {
        Row: {
          id: string;
          org_id: string;
          email: string;
          role: AppRole;
          invited_by: string;
          status: InvitationStatus;
          token: string;
          expires_at: string;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["invitations"]["Row"], "id" | "token" | "expires_at" | "created_at">;
        Update: Partial<Pick<Database["public"]["Tables"]["invitations"]["Row"], "status">>;
        Relationships: [
          {
            foreignKeyName: "invitations_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          org_id: string | null;
          type: string;
          title: string;
          body: string | null;
          data: Json;
          read_at: string | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["notifications"]["Row"], "id" | "created_at">;
        Update: Partial<Pick<Database["public"]["Tables"]["notifications"]["Row"], "read_at">>;
        Relationships: [
          {
            foreignKeyName: "notifications_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      audit_logs: {
        Row: {
          id: string;
          org_id: string | null;
          actor_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          old_data: Json;
          new_data: Json;
          ip_address: string | null;
          user_agent: string | null;
          created_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["audit_logs"]["Row"], "id" | "created_at">;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "audit_logs_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      team_members: {
        Row: {
          id: string;
          team_id: string;
          user_id: string;
          added_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["team_members"]["Row"], "id" | "added_at">;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "team_members_team_id_fkey";
            columns: ["team_id"];
            isOneToOne: false;
            referencedRelation: "teams";
            referencedColumns: ["id"];
          },
        ];
      };
      task_labels: {
        Row: {
          task_id: string;
          label_id: string;
          assigned_at: string;
        };
        Insert: Omit<Database["public"]["Tables"]["task_labels"]["Row"], "assigned_at">;
        Update: never;
        Relationships: [
          {
            foreignKeyName: "task_labels_label_id_fkey";
            columns: ["label_id"];
            isOneToOne: false;
            referencedRelation: "labels";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "task_labels_task_id_fkey";
            columns: ["task_id"];
            isOneToOne: false;
            referencedRelation: "tasks";
            referencedColumns: ["id"];
          },
        ];
      };
      mri_analyses: {
        Row: {
          id: string;
          org_id: string;
          user_id: string;
          file_name: string;
          file_format: MriFileFormat;
          storage_path: string;
          file_size: number;
          status: MriAnalysisStatus;
          result: Json | null;
          metadata: Json;
          error_message: string | null;
          model_version: string | null;
          completed_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Omit<
          Database["public"]["Tables"]["mri_analyses"]["Row"],
          "id" | "status" | "result" | "metadata" | "error_message" | "model_version" | "completed_at" | "created_at" | "updated_at"
        > & {
          id?: string;
          status?: MriAnalysisStatus;
          result?: Json | null;
          metadata?: Json;
          error_message?: string | null;
          model_version?: string | null;
          completed_at?: string | null;
        };
        Update: Partial<
          Omit<
            Database["public"]["Tables"]["mri_analyses"]["Row"],
            "id" | "org_id" | "user_id" | "created_at" | "updated_at"
          >
        >;
        Relationships: [
          {
            foreignKeyName: "mri_analyses_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      authorize: {
        Args: { required_role: AppRole; target_org_id: string };
        Returns: boolean;
      };
      is_org_member: {
        Args: { target_org_id: string };
        Returns: boolean;
      };
      create_organization: {
        Args: { org_name: string; org_slug: string; org_logo_url?: string | null; org_billing_email?: string | null };
        Returns: string;
      };
      accept_invitation: {
        Args: { invitation_token: string };
        Returns: Json;
      };
    };
    Enums: {
      app_role: AppRole;
      task_status: TaskStatus;
      task_priority: TaskPriority;
      invitation_status: InvitationStatus;
      project_status: ProjectStatus;
      sprint_status: SprintStatus;
    };
  };
}
