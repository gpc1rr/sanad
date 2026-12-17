export type Role = "employee" | "manager" | "hr_admin";
export type Availability = "available" | "busy_light" | "unavailable";
export type Urgency = "normal" | "urgent" | "critical";
export type TaskStatus = "open" | "in_progress" | "review" | "completed" | "cancelled";

export interface Profile {
  id: string;
  org_id: string;
  full_name: string;
  email: string;
  department: string | null;
  job_title: string | null;
  manager_id: string | null;
  role: Role;
  availability_status: Availability;
  avatar_url: string | null;
  help_requests_quota: number;
  points_balance: number;
  total_xp: number;
  created_at: string;
}

export interface Skill {
  id: string;
  user_id: string;
  skill_name: string;
  skill_type: "core" | "hidden";
  proficiency: "beginner" | "intermediate" | "expert";
}

export interface Task {
  id: string;
  org_id: string;
  creator_id: string;
  helper_id: string | null;
  title: string;
  original_description: string;
  ai_refined_description: string | null;
  ai_draft_solution: string | null;
  required_skills: string[];
  estimated_minutes: number;
  urgency: Urgency;
  points_reward: number;
  status: TaskStatus;
  ai_handover_summary: string | null;
  final_file_url: string | null;
  rating: number | null;
  created_at: string;
  accepted_at: string | null;
  completed_at: string | null;
}

export interface TaskMessage {
  id: string;
  task_id: string;
  sender_id: string | null;
  is_ai: boolean;
  message: string;
  attachment_url: string | null;
  created_at: string;
}

export interface Reward {
  id: string;
  title: string;
  description: string | null;
  points_cost: number;
  is_active: boolean;
}

export interface PointTx {
  id: string;
  user_id: string;
  task_id: string | null;
  reward_id: string | null;
  amount: number;
  transaction_type: string;
  status: "pending_hr" | "approved" | "rejected";
  created_at: string;
}

export interface RefinedTask {
  refined_title: string;
  refined_description: string;
  skills: string[];
  estimated_minutes: number;
  draft_solution: string;
}
