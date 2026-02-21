import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || 'https://xkrnhqqjisfajobygjyb.supabase.co';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_Ea-6w1BVq2NvcvcJkgMyDg_mZSd2eTS';

console.log('Supabase config:', { supabaseUrl, hasKey: !!supabaseAnonKey });

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: window.localStorage,
    storageKey: 'rnexpro-auth-token',
    flowType: 'pkce'
  }
});

// Types for our database
export type User = {
  id: string;
  name: string;
  role: 'Client' | 'Sub-Contractor' | 'Project Coordinator' | 'Main-Contractor';
  created_at: string;
};

export type Schedule = {
  id: string;
  name: string;
  status: string;
  created_at: string;
};

export type Job = {
  id: string;
  schedule_id: string;
  title: string;
  description: string;
  client: string;
  location: string;
  start_date: string;
  end_date: string;
  status: string;
  progress: number;
  team_size: number;
  total_logs: number;
  last_log_date: string | null;
  created_at: string;
  // New fields from Job Creation Form
  reference_no?: string;
  project_type?: string;
  contract_price?: number;
  project_manager?: string;
  client_ic?: string;
  client_phone?: string;
  client_email?: string;
  address_street?: string;
  address_city?: string;
  address_postcode?: string;
  address_state?: string;
  property_type?: string;
  square_meters?: number;
  specification?: string;
  project_file_url?: string;
  access_control?: any[];
};

export type DailyLog = {
  id: string;
  job_id: string;
  user_id: string;
  date: string;
  start_time: string;
  end_time: string;
  workers_on_site: number;
  weather_condition: string;
  temperature: string;
  humidity: string;
  summary: string;
  safety_incident: boolean;
  safety_details: string;
  work_items: { description: string }[];
  materials_used: { name: string; quantity: string }[];
  equipment: { name: string; hours_used: string }[];
  issues: { type: string; description: string; resolved: boolean }[];
  safety_incidents: { description: string; severity: string; action_taken: string }[];
  photos: { name: string; size: number; type: string }[];
  status: 'draft' | 'pending' | 'approved' | 'rejected';
  approved_by?: string;
  approved_at?: string;
  created_at: string;
  updated_at: string;
  log_type: 'subcon_log' | 'client_log' | 'general';
  work_done?: string; // New
  work_pending?: string; // New
  progress_status?: 'On Track' | 'Delayed'; // New
  scope?: number[]; // Scope tracking
  other_scope?: string; // Other scope description
  viewed_by?: string[]; // Array of user IDs who viewed this log
  is_final?: boolean; // TRUE for Final_Daily_Log, FALSE for Working
  parent_log_id?: string; // Links Final_Daily_Log to Working version
  user?: {
    name: string;
    role: string;
  };
  job?: {
    title: string;
    client: string;
  };
};

export type VariationOrder = {
  id: string;
  job_id: string;
  title: string;
  description: string;
  requested_by: string;
  reviewed_by: string;
  status: 'pending' | 'accepted' | 'rejected';
  amount: number;
  created_at: string;
  updated_at: string;
  job?: {
    title: string;
    client: string;
  };
  requested_by_user?: {
    name: string;
    role: string;
  };
  reviewed_by_user?: {
    name: string;
    role: string;
  };
};

export type GanttChart = {
  id: string;
  job_id: string;
  name: string;
  data: Record<string, any>; // Stores gantt chart data
  created_by: string;
  created_at: string;
  updated_at: string;
  job?: {
    title: string;
    client: string;
  };
  created_by_user?: {
    name: string;
  };
};

export type LogComment = {
  id: string;
  log_id: string;
  user_id: string;
  comment: string;
  created_at: string;
  user?: {
    name: string;
    role: string;
  };
};

export type LogAttachment = {
  id: string;
  log_id: string;
  file_url: string;
  created_at: string;
};