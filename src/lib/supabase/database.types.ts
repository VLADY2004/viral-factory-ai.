
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "ai_usage": {
                  Row: {
                    "created_at": string,"id": number,"operation": string,"owner_id": string,"provider": string,"status": string,"tokens_in": number,"tokens_out": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: never,"operation": string,"owner_id"?: string,"provider": string,"status"?: string,"tokens_in"?: number,"tokens_out"?: number
                  }
                  Update: {
                    "created_at"?: string,"id"?: never,"operation"?: string,"owner_id"?: string,"provider"?: string,"status"?: string,"tokens_in"?: number,"tokens_out"?: number
                  }
                  Relationships: [
                    
                  ]
                },"approvals": {
                  Row: {
                    "approved_at": string,"approved_by": string,"consumed_at": string | null,"expires_at": string,"fingerprint": string,"id": string,"owner_id": string,"publication_target_id": string,"revoked_reason": string | null,"snapshot": NonNullable<Json>,"status": Database["public"]['Enums']["approval_status"]
                  }
                  ComputedFields: never
                  Insert: {
                    "approved_at"?: string,"approved_by": string,"consumed_at"?: string | null,"expires_at": string,"fingerprint": string,"id"?: string,"owner_id": string,"publication_target_id": string,"revoked_reason"?: string | null,"snapshot": NonNullable<Json>,"status"?: Database["public"]['Enums']["approval_status"]
                  }
                  Update: {
                    "approved_at"?: string,"approved_by"?: string,"consumed_at"?: string | null,"expires_at"?: string,"fingerprint"?: string,"id"?: string,"owner_id"?: string,"publication_target_id"?: string,"revoked_reason"?: string | null,"snapshot"?: NonNullable<Json>,"status"?: Database["public"]['Enums']["approval_status"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "approvals_publication_target_id_fkey"
      columns: ["publication_target_id"]
isOneToOne: false
      referencedRelation: "publication_targets"
      referencedColumns: ["id"]
    }
                  ]
                },"asset_versions": {
                  Row: {
                    "audio_codec": string | null,"content_item_id": string,"created_at": string,"duration_s": number | null,"edit_recipe": Json | null,"height": number | null,"id": string,"metadata_source": string,"mime_type": string,"owner_id": string,"parent_version_id": string | null,"sha256": string,"size_bytes": number,"source": string,"storage_deleted_at": string | null,"storage_path": string,"version": number,"video_codec": string | null,"width": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "audio_codec"?: string | null,"content_item_id": string,"created_at"?: string,"duration_s"?: number | null,"edit_recipe"?: Json | null,"height"?: number | null,"id"?: string,"metadata_source"?: string,"mime_type": string,"owner_id"?: string,"parent_version_id"?: string | null,"sha256": string,"size_bytes": number,"source"?: string,"storage_deleted_at"?: string | null,"storage_path": string,"version"?: number,"video_codec"?: string | null,"width"?: number | null
                  }
                  Update: {
                    "audio_codec"?: string | null,"content_item_id"?: string,"created_at"?: string,"duration_s"?: number | null,"edit_recipe"?: Json | null,"height"?: number | null,"id"?: string,"metadata_source"?: string,"mime_type"?: string,"owner_id"?: string,"parent_version_id"?: string | null,"sha256"?: string,"size_bytes"?: number,"source"?: string,"storage_deleted_at"?: string | null,"storage_path"?: string,"version"?: number,"video_codec"?: string | null,"width"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "asset_versions_content_item_id_fkey"
      columns: ["content_item_id"]
isOneToOne: false
      referencedRelation: "content_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asset_versions_parent_version_id_fkey"
      columns: ["parent_version_id"]
isOneToOne: false
      referencedRelation: "asset_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor_id": string | null,"after": Json | null,"before": Json | null,"created_at": string,"entity": string,"entity_id": string | null,"id": number,"owner_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"entity": string,"entity_id"?: string | null,"id"?: never,"owner_id"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"after"?: Json | null,"before"?: Json | null,"created_at"?: string,"entity"?: string,"entity_id"?: string | null,"id"?: never,"owner_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"captions": {
                  Row: {
                    "asset_version_id": string,"created_at": string,"edited": boolean,"id": string,"language": string,"owner_id": string,"segments": NonNullable<Json>,"source": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_version_id": string,"created_at"?: string,"edited"?: boolean,"id"?: string,"language"?: string,"owner_id": string,"segments": NonNullable<Json>,"source": string
                  }
                  Update: {
                    "asset_version_id"?: string,"created_at"?: string,"edited"?: boolean,"id"?: string,"language"?: string,"owner_id"?: string,"segments"?: NonNullable<Json>,"source"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "captions_asset_version_id_fkey"
      columns: ["asset_version_id"]
isOneToOne: true
      referencedRelation: "asset_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"content_items": {
                  Row: {
                    "created_at": string,"hooks": NonNullable<Json>,"id": string,"idea_id": string | null,"owner_id": string,"script": string | null,"selected_hook": string | null,"status": Database["public"]['Enums']["content_status"],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"hooks"?: NonNullable<Json>,"id"?: string,"idea_id"?: string | null,"owner_id"?: string,"script"?: string | null,"selected_hook"?: string | null,"status"?: Database["public"]['Enums']["content_status"],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"hooks"?: NonNullable<Json>,"id"?: string,"idea_id"?: string | null,"owner_id"?: string,"script"?: string | null,"selected_hook"?: string | null,"status"?: Database["public"]['Enums']["content_status"],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "content_items_idea_id_fkey"
      columns: ["idea_id"]
isOneToOne: false
      referencedRelation: "ideas"
      referencedColumns: ["id"]
    }
                  ]
                },"ideas": {
                  Row: {
                    "angle": string | null,"content_item_id": string | null,"created_at": string,"hook": string | null,"id": string,"owner_id": string,"source": string,"status": string,"title": string,"trend_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "angle"?: string | null,"content_item_id"?: string | null,"created_at"?: string,"hook"?: string | null,"id"?: string,"owner_id"?: string,"source"?: string,"status"?: string,"title": string,"trend_id"?: string | null
                  }
                  Update: {
                    "angle"?: string | null,"content_item_id"?: string | null,"created_at"?: string,"hook"?: string | null,"id"?: string,"owner_id"?: string,"source"?: string,"status"?: string,"title"?: string,"trend_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "ideas_content_item_id_fkey"
      columns: ["content_item_id"]
isOneToOne: false
      referencedRelation: "content_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ideas_trend_id_fkey"
      columns: ["trend_id"]
isOneToOne: false
      referencedRelation: "trends"
      referencedColumns: ["id"]
    }
                  ]
                },"jobs": {
                  Row: {
                    "attempts": number,"created_at": string,"error": string | null,"id": string,"idempotency_key": string,"is_paid": boolean,"locked_at": string | null,"locked_by": string | null,"max_attempts": number,"owner_id": string,"payload": NonNullable<Json>,"result": Json | null,"run_after": string,"status": Database["public"]['Enums']["job_status"],"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "attempts"?: number,"created_at"?: string,"error"?: string | null,"id"?: string,"idempotency_key": string,"is_paid"?: boolean,"locked_at"?: string | null,"locked_by"?: string | null,"max_attempts"?: number,"owner_id"?: string,"payload"?: NonNullable<Json>,"result"?: Json | null,"run_after"?: string,"status"?: Database["public"]['Enums']["job_status"],"type": string,"updated_at"?: string
                  }
                  Update: {
                    "attempts"?: number,"created_at"?: string,"error"?: string | null,"id"?: string,"idempotency_key"?: string,"is_paid"?: boolean,"locked_at"?: string | null,"locked_by"?: string | null,"max_attempts"?: number,"owner_id"?: string,"payload"?: NonNullable<Json>,"result"?: Json | null,"run_after"?: string,"status"?: Database["public"]['Enums']["job_status"],"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"post_metrics": {
                  Row: {
                    "avg_view_duration_s": number | null,"captured_at": string,"comments": number,"id": number,"is_mock": boolean,"likes": number,"owner_id": string,"publication_id": string,"views": number
                  }
                  ComputedFields: never
                  Insert: {
                    "avg_view_duration_s"?: number | null,"captured_at"?: string,"comments"?: number,"id"?: never,"is_mock"?: boolean,"likes"?: number,"owner_id": string,"publication_id": string,"views"?: number
                  }
                  Update: {
                    "avg_view_duration_s"?: number | null,"captured_at"?: string,"comments"?: number,"id"?: never,"is_mock"?: boolean,"likes"?: number,"owner_id"?: string,"publication_id"?: string,"views"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "post_metrics_publication_id_fkey"
      columns: ["publication_id"]
isOneToOne: false
      referencedRelation: "publications"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "created_at": string,"display_name": string | null,"id": string,"role": Database["public"]['Enums']["app_role"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name"?: string | null,"id": string,"role"?: Database["public"]['Enums']["app_role"]
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string | null,"id"?: string,"role"?: Database["public"]['Enums']["app_role"]
                  }
                  Relationships: [
                    
                  ]
                },"provider_configs": {
                  Row: {
                    "config": NonNullable<Json>,"id": string,"is_paid": boolean,"kind": string,"missing_requirements": NonNullable<Json>,"owner_id": string,"provider": string,"status": Database["public"]['Enums']["provider_status"],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "config"?: NonNullable<Json>,"id"?: string,"is_paid"?: boolean,"kind": string,"missing_requirements"?: NonNullable<Json>,"owner_id"?: string,"provider": string,"status"?: Database["public"]['Enums']["provider_status"],"updated_at"?: string
                  }
                  Update: {
                    "config"?: NonNullable<Json>,"id"?: string,"is_paid"?: boolean,"kind"?: string,"missing_requirements"?: NonNullable<Json>,"owner_id"?: string,"provider"?: string,"status"?: Database["public"]['Enums']["provider_status"],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"publication_targets": {
                  Row: {
                    "asset_version_id": string,"caption": string,"content_item_id": string,"created_at": string,"fingerprint": string,"id": string,"last_error": string | null,"owner_id": string,"pinned_comment": string,"platform": Database["public"]['Enums']["platform"],"privacy": Database["public"]['Enums']["privacy"],"scheduled_at": string | null,"social_account_id": string,"status": string,"tags": (string)[],"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_version_id": string,"caption"?: string,"content_item_id": string,"created_at"?: string,"fingerprint"?: string,"id"?: string,"last_error"?: string | null,"owner_id"?: string,"pinned_comment"?: string,"platform": Database["public"]['Enums']["platform"],"privacy"?: Database["public"]['Enums']["privacy"],"scheduled_at"?: string | null,"social_account_id": string,"status"?: string,"tags"?: (string)[],"title": string,"updated_at"?: string
                  }
                  Update: {
                    "asset_version_id"?: string,"caption"?: string,"content_item_id"?: string,"created_at"?: string,"fingerprint"?: string,"id"?: string,"last_error"?: string | null,"owner_id"?: string,"pinned_comment"?: string,"platform"?: Database["public"]['Enums']["platform"],"privacy"?: Database["public"]['Enums']["privacy"],"scheduled_at"?: string | null,"social_account_id"?: string,"status"?: string,"tags"?: (string)[],"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "publication_targets_asset_version_id_fkey"
      columns: ["asset_version_id"]
isOneToOne: false
      referencedRelation: "asset_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "publication_targets_content_item_id_fkey"
      columns: ["content_item_id"]
isOneToOne: false
      referencedRelation: "content_items"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "publication_targets_social_account_id_fkey"
      columns: ["social_account_id"]
isOneToOne: false
      referencedRelation: "social_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"publications": {
                  Row: {
                    "approval_id": string,"asset_version_id": string,"error": string | null,"external_id": string | null,"external_url": string | null,"id": string,"idempotency_key": string,"owner_id": string,"platform": Database["public"]['Enums']["platform"],"publication_target_id": string,"published_at": string | null,"response": Json | null,"social_account_id": string,"started_at": string,"status": Database["public"]['Enums']["publication_status"],"worker": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "approval_id": string,"asset_version_id": string,"error"?: string | null,"external_id"?: string | null,"external_url"?: string | null,"id"?: string,"idempotency_key": string,"owner_id": string,"platform": Database["public"]['Enums']["platform"],"publication_target_id": string,"published_at"?: string | null,"response"?: Json | null,"social_account_id": string,"started_at"?: string,"status"?: Database["public"]['Enums']["publication_status"],"worker"?: string | null
                  }
                  Update: {
                    "approval_id"?: string,"asset_version_id"?: string,"error"?: string | null,"external_id"?: string | null,"external_url"?: string | null,"id"?: string,"idempotency_key"?: string,"owner_id"?: string,"platform"?: Database["public"]['Enums']["platform"],"publication_target_id"?: string,"published_at"?: string | null,"response"?: Json | null,"social_account_id"?: string,"started_at"?: string,"status"?: Database["public"]['Enums']["publication_status"],"worker"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "publications_approval_id_fkey"
      columns: ["approval_id"]
isOneToOne: true
      referencedRelation: "approvals"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "publications_asset_version_id_fkey"
      columns: ["asset_version_id"]
isOneToOne: false
      referencedRelation: "asset_versions"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "publications_publication_target_id_fkey"
      columns: ["publication_target_id"]
isOneToOne: false
      referencedRelation: "publication_targets"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "publications_social_account_id_fkey"
      columns: ["social_account_id"]
isOneToOne: false
      referencedRelation: "social_accounts"
      referencedColumns: ["id"]
    }
                  ]
                },"qc_reports": {
                  Row: {
                    "asset_version_id": string,"checks": NonNullable<Json>,"created_at": string,"id": string,"notes": string | null,"owner_id": string,"passed": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "asset_version_id": string,"checks": NonNullable<Json>,"created_at"?: string,"id"?: string,"notes"?: string | null,"owner_id"?: string,"passed": boolean
                  }
                  Update: {
                    "asset_version_id"?: string,"checks"?: NonNullable<Json>,"created_at"?: string,"id"?: string,"notes"?: string | null,"owner_id"?: string,"passed"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "qc_reports_asset_version_id_fkey"
      columns: ["asset_version_id"]
isOneToOne: false
      referencedRelation: "asset_versions"
      referencedColumns: ["id"]
    }
                  ]
                },"settings": {
                  Row: {
                    "ai_provider": string,"approval_ttl_hours": number,"brand_kit": NonNullable<Json>,"daily_ai_limit": number,"free_mode": boolean,"manual_trends": string,"max_video_seconds": number,"niche_topics": (string)[],"owner_id": string,"radar_auto": boolean,"radar_region": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "ai_provider"?: string,"approval_ttl_hours"?: number,"brand_kit"?: NonNullable<Json>,"daily_ai_limit"?: number,"free_mode"?: boolean,"manual_trends"?: string,"max_video_seconds"?: number,"niche_topics"?: (string)[],"owner_id": string,"radar_auto"?: boolean,"radar_region"?: string,"updated_at"?: string
                  }
                  Update: {
                    "ai_provider"?: string,"approval_ttl_hours"?: number,"brand_kit"?: NonNullable<Json>,"daily_ai_limit"?: number,"free_mode"?: boolean,"manual_trends"?: string,"max_video_seconds"?: number,"niche_topics"?: (string)[],"owner_id"?: string,"radar_auto"?: boolean,"radar_region"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"social_accounts": {
                  Row: {
                    "created_at": string,"display_name": string,"external_account_id": string,"id": string,"owner_id": string,"platform": Database["public"]['Enums']["platform"],"scopes": (string)[],"status": string,"token_expires_at": string | null,"token_secret_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"display_name": string,"external_account_id": string,"id"?: string,"owner_id"?: string,"platform": Database["public"]['Enums']["platform"],"scopes"?: (string)[],"status"?: string,"token_expires_at"?: string | null,"token_secret_id"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"display_name"?: string,"external_account_id"?: string,"id"?: string,"owner_id"?: string,"platform"?: Database["public"]['Enums']["platform"],"scopes"?: (string)[],"status"?: string,"token_expires_at"?: string | null,"token_secret_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"suggestions": {
                  Row: {
                    "angle": string,"content_item_id": string | null,"created_at": string,"format": string,"hook": string,"id": string,"origin": string,"own_take": string,"owner_id": string,"refs": NonNullable<Json>,"status": string,"title": string,"tone": string | null,"why_now": string
                  }
                  ComputedFields: never
                  Insert: {
                    "angle"?: string,"content_item_id"?: string | null,"created_at"?: string,"format"?: string,"hook": string,"id"?: string,"origin"?: string,"own_take"?: string,"owner_id"?: string,"refs"?: NonNullable<Json>,"status"?: string,"title": string,"tone"?: string | null,"why_now"?: string
                  }
                  Update: {
                    "angle"?: string,"content_item_id"?: string | null,"created_at"?: string,"format"?: string,"hook"?: string,"id"?: string,"origin"?: string,"own_take"?: string,"owner_id"?: string,"refs"?: NonNullable<Json>,"status"?: string,"title"?: string,"tone"?: string | null,"why_now"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "suggestions_content_item_id_fkey"
      columns: ["content_item_id"]
isOneToOne: false
      referencedRelation: "content_items"
      referencedColumns: ["id"]
    }
                  ]
                },"trends": {
                  Row: {
                    "category": string | null,"channel_title": string | null,"comments": number | null,"duration_s": number | null,"external_id": string | null,"fetched_at": string,"id": string,"likes": number | null,"owner_id": string,"published_at": string | null,"region": string,"source": string,"tags": (string)[],"thumbnail_url": string | null,"title": string,"views": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "category"?: string | null,"channel_title"?: string | null,"comments"?: number | null,"duration_s"?: number | null,"external_id"?: string | null,"fetched_at"?: string,"id"?: string,"likes"?: number | null,"owner_id"?: string,"published_at"?: string | null,"region"?: string,"source": string,"tags"?: (string)[],"thumbnail_url"?: string | null,"title": string,"views"?: number | null
                  }
                  Update: {
                    "category"?: string | null,"channel_title"?: string | null,"comments"?: number | null,"duration_s"?: number | null,"external_id"?: string | null,"fetched_at"?: string,"id"?: string,"likes"?: number | null,"owner_id"?: string,"published_at"?: string | null,"region"?: string,"source"?: string,"tags"?: (string)[],"thumbnail_url"?: string | null,"title"?: string,"views"?: number | null
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "ai_calls_today":
{ Args: Record<PropertyKey, never>; Returns: number
                           },
"approve_publication":
{ Args: { "p_fingerprint": string,"p_target_id": string }; Returns: {
              "approved_at": string,
"approved_by": string,
"consumed_at": string | null,
"expires_at": string,
"fingerprint": string,
"id": string,
"owner_id": string,
"publication_target_id": string,
"revoked_reason": string | null,
"snapshot": NonNullable<Json>,
"status": Database["public"]['Enums']["approval_status"]
            }
                          SetofOptions: {
        from: "*"
        to: "approvals"
        isOneToOne: true
        isSetofReturn: false
      } },
"can_approve":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"can_edit":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"cancel_job":
{ Args: { "p_job_id": string }; Returns: undefined
                           },
"claim_jobs":
{ Args: { "p_limit"?: number,"p_owner"?: string,"p_worker": string }; Returns: {
              "attempts": number,
"created_at": string,
"error": string | null,
"id": string,
"idempotency_key": string,
"is_paid": boolean,
"locked_at": string | null,
"locked_by": string | null,
"max_attempts": number,
"owner_id": string,
"payload": NonNullable<Json>,
"result": Json | null,
"run_after": string,
"status": Database["public"]['Enums']["job_status"],
"type": string,
"updated_at": string
            }[]
                          SetofOptions: {
        from: "*"
        to: "jobs"
        isOneToOne: false
        isSetofReturn: true
      } },
"complete_publication":
{ Args: { "p_external_id": string,"p_external_url"?: string,"p_publication_id": string,"p_response"?: Json }; Returns: Json
                           },
"content_transition_allowed":
{ Args: { "p_from": Database["public"]['Enums']["content_status"],"p_to": Database["public"]['Enums']["content_status"] }; Returns: boolean
                           },
"current_app_role":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["app_role"]
                           },
"fail_job":
{ Args: { "p_error": string,"p_job_id": string,"p_retry"?: boolean }; Returns: Database["public"]['Enums']["job_status"]
                           },
"fail_publication":
{ Args: { "p_error": string,"p_publication_id": string }; Returns: Json
                           },
"finish_ai_call":
{ Args: { "p_id": number,"p_ok": boolean,"p_tokens_in"?: number,"p_tokens_out"?: number }; Returns: undefined
                           },
"finish_job":
{ Args: { "p_job_id": string,"p_result"?: Json }; Returns: undefined
                           },
"normalize_publication_tags":
{ Args: { "p_tags": (string)[] }; Returns: (string)[]
                           },
"normalize_publication_text":
{ Args: { "p_text": string }; Returns: string
                           },
"publication_fingerprint":
{ Args: { "p_caption": string,"p_platform": Database["public"]['Enums']["platform"],"p_privacy": Database["public"]['Enums']["privacy"],"p_scheduled_at": string,"p_sha256": string,"p_social_account_id": string,"p_tags": (string)[],"p_title": string }; Returns: string
                           } |
{ Args: { "p_caption": string,"p_pinned_comment": string,"p_platform": Database["public"]['Enums']["platform"],"p_privacy": Database["public"]['Enums']["privacy"],"p_scheduled_at": string,"p_sha256": string,"p_social_account_id": string,"p_tags": (string)[],"p_title": string }; Returns: string
                           },
"register_asset_version":
{ Args: { "p_actor": string,"p_audio_codec": string,"p_caption"?: Json,"p_content_item_id": string,"p_duration_s": number,"p_edit_recipe": Json,"p_height": number,"p_mime_type": string,"p_parent_version_id": string,"p_qc_checks": Json,"p_qc_notes": string,"p_qc_passed": boolean,"p_sha256": string,"p_size_bytes": number,"p_source": string,"p_storage_path": string,"p_video_codec": string,"p_width": number }; Returns: Json
                           },
"register_manual_publication":
{ Args: { "p_target_id": string,"p_url": string }; Returns: {
              "approval_id": string,
"asset_version_id": string,
"error": string | null,
"external_id": string | null,
"external_url": string | null,
"id": string,
"idempotency_key": string,
"owner_id": string,
"platform": Database["public"]['Enums']["platform"],
"publication_target_id": string,
"published_at": string | null,
"response": Json | null,
"social_account_id": string,
"started_at": string,
"status": Database["public"]['Enums']["publication_status"],
"worker": string | null
            }
                          SetofOptions: {
        from: "*"
        to: "publications"
        isOneToOne: true
        isSetofReturn: false
      } },
"reserve_ai_call":
{ Args: { "p_operation": string,"p_provider": string }; Returns: number
                           },
"reserve_ai_call_for":
{ Args: { "p_operation": string,"p_owner": string,"p_provider": string }; Returns: number
                           },
"reset_failed_target":
{ Args: { "p_target_id": string }; Returns: undefined
                           },
"revoke_approval":
{ Args: { "p_approval_id": string,"p_reason"?: string }; Returns: {
              "approved_at": string,
"approved_by": string,
"consumed_at": string | null,
"expires_at": string,
"fingerprint": string,
"id": string,
"owner_id": string,
"publication_target_id": string,
"revoked_reason": string | null,
"snapshot": NonNullable<Json>,
"status": Database["public"]['Enums']["approval_status"]
            }
                          SetofOptions: {
        from: "*"
        to: "approvals"
        isOneToOne: true
        isSetofReturn: false
      } },
"start_publication":
{ Args: { "p_target_id": string,"p_worker": string }; Returns: Json
                           }
          }
          Enums: {
            "app_role": "owner"|"admin"|"editor"|"reviewer"|"viewer","approval_status": "granted"|"revoked"|"consumed"|"expired","content_status": "idea"|"script"|"editing"|"qc"|"ready"|"published"|"archived","job_status": "queued"|"running"|"succeeded"|"failed"|"cancelled","platform": "youtube"|"instagram"|"tiktok","privacy": "private"|"unlisted"|"public","provider_status": "pending"|"active"|"disabled","publication_status": "publishing"|"published"|"failed"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "app_role": ["owner", "admin", "editor", "reviewer", "viewer"],"approval_status": ["granted", "revoked", "consumed", "expired"],"content_status": ["idea", "script", "editing", "qc", "ready", "published", "archived"],"job_status": ["queued", "running", "succeeded", "failed", "cancelled"],"platform": ["youtube", "instagram", "tiktok"],"privacy": ["private", "unlisted", "public"],"provider_status": ["pending", "active", "disabled"],"publication_status": ["publishing", "published", "failed"]
          }
        }
} as const
