export type LearningCategoryName =
  | "C++ DSA"
  | "Python Programming"
  | "Web Development"
  | "AI/ML Engineering"
  | "Core Computer Science"
  | "Projects"
  | "Other";

export const LEARNING_CATEGORIES: {
  code: string;
  name: LearningCategoryName;
  color: string;
}[] = [
  { code: "A", name: "C++ DSA", color: "#3b82f6" },
  { code: "B", name: "Python Programming", color: "#10b981" },
  { code: "C", name: "Web Development", color: "#8b5cf6" },
  { code: "D", name: "AI/ML Engineering", color: "#f59e0b" },
  { code: "E", name: "Core Computer Science", color: "#ec4899" },
  { code: "F", name: "Projects", color: "#06b6d4" },
  { code: "G", name: "Other", color: "#64748b" },
];

export type TaskPriority = "high" | "medium" | "low";
export type TaskStatus = "planned" | "completed" | "partially_completed" | "not_completed";
export type TopicStatus = "not_started" | "learning" | "practising" | "completed" | "revised";
export type ProjectStatus = "idea" | "planning" | "in_progress" | "deployed" | "completed" | "paused";
export type NotificationChannel = "push" | "email" | "in_app";
export type DeliveryStatus =
  | "pending"
  | "sent"
  | "delivered"
  | "failed"
  | "retrying"
  | "permanently_failed"
  | "skipped";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  timezone: string;
  target_role: string;
  target_graduation_year: number | null;
  daily_study_target_minutes: number;
  active_streak: number;
  longest_streak: number;
  last_completed_audit_date: string | null;
  created_at: string;
  updated_at: string;
}

export interface DailyPlan {
  id: string;
  user_id: string;
  plan_date: string;
  commitment_note: string;
  status: "draft" | "active" | "audited";
  created_at: string;
  updated_at: string;
}

export interface DailyTask {
  id: string;
  plan_id: string;
  user_id: string;
  title: string;
  category: LearningCategoryName;
  description: string;
  priority: TaskPriority;
  estimated_minutes: number;
  expected_outcome: string;
  task_date: string;
  status: TaskStatus;
  sort_order: number;
  carried_over_from_task_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface TaskReview {
  id: string;
  report_id: string;
  task_id: string;
  user_id: string;
  status: "completed" | "partially_completed" | "not_completed";
  did_complete: boolean;
  understood_summary: string;
  coded_independently: boolean;
  built_something: boolean;
  built_details: string;
  difficulties: string;
  remaining_incomplete: string;
  tutorial_only: boolean;
  created_at: string;
  updated_at: string;
}

export interface ProgressReport {
  id: string;
  user_id: string;
  report_date: string;
  plan_id: string | null;
  total_planned: number;
  completed_count: number;
  partial_count: number;
  not_completed_count: number;
  completion_percentage: number;
  partial_percentage: number;
  content_consumed_summary: string;
  concepts_understood_summary: string;
  code_written_summary: string;
  projects_built_summary: string;
  what_learned: string;
  what_built: string;
  problem_solving_improved: string;
  difficulties_faced: string;
  missed_commitments_reason: string;
  tomorrow_improvements: string;
  dsa_problems_solved_count: number;
  python_programs_count: number;
  study_minutes: number;
  submitted_at: string;
  created_at: string;
  updated_at: string;
}

export interface LearningTopic {
  id: string;
  user_id: string;
  track_name: string;
  title: string;
  description: string;
  status: TopicStatus;
  sort_order: number;
  is_custom: boolean;
  notes: string;
  started_at: string | null;
  completed_at: string | null;
  last_revised_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TopicHistory {
  id: string;
  user_id: string;
  topic_id: string;
  previous_status: TopicStatus | null;
  new_status: TopicStatus;
  note: string;
  changed_at: string;
}

export interface Project {
  id: string;
  user_id: string;
  name: string;
  description: string;
  tech_stack: string[];
  github_url: string;
  live_url: string;
  start_date: string | null;
  completion_date: string | null;
  status: ProjectStatus;
  features_implemented: string;
  problems_encountered: string;
  future_improvements: string;
  created_at: string;
  updated_at: string;
  project_milestones?: ProjectMilestone[];
}

export interface ProjectMilestone {
  id: string;
  project_id: string;
  user_id: string;
  title: string;
  description: string;
  is_completed: boolean;
  due_date: string | null;
  completed_at: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface NotificationPreferences {
  id: string;
  user_id: string;
  push_enabled: boolean;
  email_enabled: boolean;
  in_app_enabled: boolean;
  timezone: string;
  email_override: string | null;
  created_at: string;
  updated_at: string;
}

export interface NotificationSchedule {
  id: string;
  user_id: string;
  schedule_type: "daily_planner" | "daily_progress_audit" | "custom";
  label: string;
  title: string;
  body: string;
  target_url: string;
  scheduled_time: string; // HH:MM:SS
  timezone: string;
  is_enabled: boolean;
  channels: NotificationChannel[];
  created_at: string;
  updated_at: string;
}

export interface PushSubscriptionRecord {
  id: string;
  user_id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
  user_agent: string;
  device_label: string;
  is_active: boolean;
  last_seen_at: string;
  created_at: string;
  updated_at: string;
}

export interface NotificationDelivery {
  id: string;
  user_id: string;
  schedule_id: string | null;
  scheduled_local_date: string;
  delivery_key: string;
  channel: NotificationChannel;
  title: string;
  body: string;
  target_url: string;
  status: DeliveryStatus;
  attempt_count: number;
  max_attempts: number;
  next_retry_at: string | null;
  provider_status_code: number | null;
  provider_response: Record<string, unknown> | null;
  error_message: string | null;
  sent_at: string | null;
  clicked_at: string | null;
  read_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface WeeklyReport {
  id: string;
  user_id: string;
  week_start_date: string;
  week_end_date: string;
  total_planned: number;
  total_completed: number;
  partial_completed: number;
  missed_tasks: number;
  completion_percentage: number;
  strongest_area: string;
  weakest_area: string;
  recurring_problems: string[];
  recommended_improvements: string[];
  report_data: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ActivityLog {
  id: string;
  user_id: string;
  activity_type: string;
  entity_type: string;
  entity_id: string | null;
  title: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface AiMentorReview {
  id: string;
  user_id: string;
  review_date: string;
  prompt_focus: string;
  feedback: string;
  model_used: string;
  context_snapshot: Record<string, unknown>;
  created_at: string;
}
