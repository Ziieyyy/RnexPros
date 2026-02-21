-- WARNING: This schema is for context only and is not meant to be run.
-- Table order and constraints may not be valid for execution.

CREATE TABLE public.daily_logs (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  job_id uuid,
  user_id uuid,
  date date NOT NULL,
  start_time time without time zone,
  end_time time without time zone,
  workers_on_site integer,
  weather_condition character varying,
  temperature character varying,
  humidity character varying,
  summary text,
  safety_incident boolean DEFAULT false,
  safety_details text,
  work_items jsonb DEFAULT '[]'::jsonb,
  materials_used jsonb DEFAULT '[]'::jsonb,
  equipment jsonb DEFAULT '[]'::jsonb,
  issues jsonb DEFAULT '[]'::jsonb,
  safety_incidents jsonb DEFAULT '[]'::jsonb,
  photos jsonb DEFAULT '[]'::jsonb,
  status character varying DEFAULT 'draft'::character varying,
  approved_by uuid,
  approved_at timestamp with time zone,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  log_type character varying DEFAULT 'general'::character varying,
  work_done text,
  work_pending text,
  progress_status character varying,
  CONSTRAINT daily_logs_pkey PRIMARY KEY (id),
  CONSTRAINT daily_logs_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.jobs(id),
  CONSTRAINT daily_logs_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id),
  CONSTRAINT daily_logs_approved_by_fkey FOREIGN KEY (approved_by) REFERENCES public.users(id)
);
CREATE TABLE public.gantt_charts (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  job_id uuid,
  name character varying NOT NULL,
  data jsonb DEFAULT '{}'::jsonb,
  created_by uuid,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  CONSTRAINT gantt_charts_pkey PRIMARY KEY (id),
  CONSTRAINT gantt_charts_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.jobs(id),
  CONSTRAINT gantt_charts_created_by_fkey FOREIGN KEY (created_by) REFERENCES public.users(id)
);
CREATE TABLE public.jobs (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  schedule_id uuid,
  title character varying NOT NULL,
  description text,
  client character varying,
  location character varying,
  start_date date,
  end_date date,
  status character varying DEFAULT 'pending'::character varying,
  progress integer DEFAULT 0,
  team_size integer DEFAULT 0,
  total_logs integer DEFAULT 0,
  last_log_date date,
  created_at timestamp with time zone DEFAULT now(),
  reference_no text,
  project_type text,
  contract_price numeric DEFAULT 0,
  project_manager text,
  client_name text,
  client_ic text,
  client_phone text,
  client_email text,
  address_street text,
  address_city text,
  address_postcode text,
  address_state text,
  property_type text,
  square_meters numeric DEFAULT 0,
  specification text,
  project_file_url text,
  access_control jsonb DEFAULT '[]'::jsonb,
  CONSTRAINT jobs_pkey PRIMARY KEY (id),
  CONSTRAINT jobs_schedule_id_fkey FOREIGN KEY (schedule_id) REFERENCES public.schedules(id)
);
CREATE TABLE public.log_attachments (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  log_id uuid,
  file_url text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT log_attachments_pkey PRIMARY KEY (id),
  CONSTRAINT log_attachments_log_id_fkey FOREIGN KEY (log_id) REFERENCES public.daily_logs(id)
);
CREATE TABLE public.log_comments (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  log_id uuid,
  user_id uuid,
  comment text NOT NULL,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT log_comments_pkey PRIMARY KEY (id),
  CONSTRAINT log_comments_log_id_fkey FOREIGN KEY (log_id) REFERENCES public.daily_logs(id),
  CONSTRAINT log_comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id)
);
CREATE TABLE public.schedules (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  name character varying NOT NULL,
  status character varying DEFAULT 'active'::character varying,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT schedules_pkey PRIMARY KEY (id)
);
CREATE TABLE public.users (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  name character varying NOT NULL,
  role character varying DEFAULT 'Sub-Contractor'::character varying,
  created_at timestamp with time zone DEFAULT now(),
  CONSTRAINT users_pkey PRIMARY KEY (id)
);
CREATE TABLE public.variation_orders (
  id uuid NOT NULL DEFAULT uuid_generate_v4(),
  job_id uuid,
  title character varying NOT NULL,
  description text,
  requested_by uuid,
  reviewed_by uuid,
  status character varying DEFAULT 'pending'::character varying,
  amount numeric,
  created_at timestamp with time zone DEFAULT now(),
  updated_at timestamp with time zone DEFAULT now(),
  review_comment text,
  CONSTRAINT variation_orders_pkey PRIMARY KEY (id),
  CONSTRAINT variation_orders_job_id_fkey FOREIGN KEY (job_id) REFERENCES public.jobs(id),
  CONSTRAINT variation_orders_requested_by_fkey FOREIGN KEY (requested_by) REFERENCES public.users(id),
  CONSTRAINT variation_orders_reviewed_by_fkey FOREIGN KEY (reviewed_by) REFERENCES public.users(id)
);