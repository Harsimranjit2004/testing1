import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL as string;
const SUPABASE_PUBLISHABLE_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY) {
  throw new Error(
    `Missing Supabase env vars. VITE_SUPABASE_URL=${SUPABASE_URL ? "set" : "MISSING"}, VITE_SUPABASE_PUBLISHABLE_KEY=${SUPABASE_PUBLISHABLE_KEY ? "set" : "MISSING"}`,
  );
}

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export type AppRole = "admin" | "developer" | "observer";
export type CRSystem = "HKMIS" | "BWMIS";
export type CRPriority = "normal" | "urgent";
export type CRStatus = "submitted" | "in_progress" | "completed" | "approved" | "denied";

export const STATUS_LABEL: Record<CRStatus, string> = {
  submitted: "Submitted",
  in_progress: "In Progress",
  completed: "Completed",
  approved: "Approved",
  denied: "Denied",
};

export const PRIORITY_LABEL: Record<CRPriority, string> = {
  normal: "Normal",
  urgent: "Urgent",
};

export interface ChangeRequest {
  id: string;
  submitted_by: string | null;
  system: CRSystem;
  priority: CRPriority;
  heading: string;
  description: string;
  url: string;
  screenshots: string[] | null;
  voice_note: string | null;
  status: CRStatus;
  deny_reason: string | null;
  approved_at: string | null;
  denied_at: string | null;
  created_at: string;
  updated_at: string | null;
}

export interface RequestNote {
  id: string;
  request_id: string;
  author_id: string | null;
  body: string;
  created_at: string;
}
