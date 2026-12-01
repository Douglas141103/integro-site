-- Isolated PostgreSQL fixture for the cash ledger. No production data.
create schema private;
create schema auth;
create role anon;
create role authenticated;
create function auth.uid() returns uuid language sql stable as $$ select current_setting('app.test_user')::uuid $$;
create table public.finance_entries (
  id uuid primary key default gen_random_uuid(),
  receipt_number bigserial,
  school_id uuid,
  student_id uuid,
  student_name_snapshot text,
  payer_name text,
  payer_document text,
  package_id uuid,
  package_name_snapshot text,
  discount_id uuid,
  discount_name_snapshot text,
  gross_amount numeric,
  discount_amount numeric,
  amount_paid numeric,
  payment_method text,
  competence_month text,
  description text,
  created_by uuid,
  created_at timestamp with time zone default now(),
  entry_type text,
  entry_date date,
  updated_at timestamp with time zone,
  updated_by uuid,
  course_id uuid,
  course_enrollment_id uuid,
  tuition_cycle_start date,
  intgem_order_id uuid,
  cash_cycle_id uuid,
  infinitepay_order_id uuid,
  infinitepay_item_index integer,
  asaas_order_id uuid,
  asaas_item_index integer,
  pos_sale_id uuid,
  pos_item_index integer,
  constraint finance_entries_gross_amount_check check (gross_amount >= 0),
  constraint finance_entries_discount_amount_check check (discount_amount >= 0),
  constraint finance_entries_amount_paid_check check (amount_paid >= 0)
);
create table public.finance_expenses (
  id uuid primary key default gen_random_uuid(),
  school_id uuid,
  description text,
  amount numeric,
  paid_to text,
  paid_by_name text,
  category text,
  expense_date date,
  notes text,
  created_by uuid,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone,
  updated_by uuid,
  cash_cycle_id uuid,
  allocation_bucket text,
  related_cash_movement_id uuid,
  asaas_order_id uuid,
  constraint finance_expenses_amount_check check (amount>=0)
);
create table public.finance_cash_cycle_movements (
  id uuid primary key default gen_random_uuid(),
  school_id uuid,
  cycle_id uuid,
  movement_type text,
  source_bucket text,
  destination_bucket text,
  amount numeric,
  movement_date date,
  description text,
  notes text,
  related_expense_id uuid,
  related_entry_id uuid,
  created_by uuid,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone
);
create table public.finance_cash_cycles (
  id uuid primary key default gen_random_uuid(),
  school_id uuid,
  cycle_key text,
  start_date date,
  end_date date,
  status text,
  closed_at timestamp with time zone,
  closed_by uuid,
  notes text,
  created_by uuid,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone
);
create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  full_name text,
  role text,
  school_id uuid,
  created_at timestamp with time zone default now(),
  contact_email text,
  contact_phone text,
  active boolean
);
create table public.students (
  id uuid primary key default gen_random_uuid(),
  full_name text,
  school_id uuid,
  active boolean,
  notes text,
  created_at timestamp with time zone default now(),
  birth_date date,
  guardian_1_name text,
  guardian_1_cpf text,
  guardian_1_phone text,
  guardian_2_name text,
  guardian_2_phone text,
  guardian_1_email text,
  monthly_due_day integer,
  package_id uuid,
  enrollment_status text,
  reserved_at timestamp with time zone,
  enrolled_at timestamp with time zone,
  shift text
);
create table public.finance_packages (
  id uuid primary key default gen_random_uuid(),
  school_id uuid,
  name text,
  description text,
  default_amount numeric,
  active boolean,
  created_by uuid,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone,
  is_reservation boolean
);
create table public.finance_discounts (
  id uuid primary key default gen_random_uuid(),
  school_id uuid,
  name text,
  discount_type text,
  value numeric,
  description text,
  active boolean,
  created_by uuid,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone,
  is_reservation_credit boolean
);
create table private.finance_paid_destinations (
  id uuid primary key default gen_random_uuid(),
  school_id uuid,
  student_id uuid,
  provider text,
  sale_id uuid,
  item_index integer,
  snapshot jsonb,
  received_at timestamp with time zone,
  decided_by uuid,
  advance_id uuid,
  entry_id uuid
);
create table private.finance_reservation_credits (
  id uuid primary key default gen_random_uuid(),
  school_id uuid,
  student_id uuid,
  source_entry_id uuid,
  amount numeric,
  created_at timestamp with time zone default now(),
  hold_provider text,
  hold_id uuid,
  hold_user_id uuid,
  used_entry_id uuid,
  used_at timestamp with time zone
);
create table private.finance_tuition_advances (
  id uuid primary key default gen_random_uuid(),
  school_id uuid,
  student_id uuid,
  cycle_start date,
  cycle_end date,
  cycle_key text,
  requested_by_name text,
  created_at timestamp with time zone default now(),
  received_at timestamp with time zone,
  received_by uuid,
  payment_token uuid,
  amount numeric,
  payment_method text,
  payer_name text,
  payer_document text,
  reservation_discount uuid,
  released_at timestamp with time zone,
  released_by uuid,
  entry_id uuid
);
create table private.finance_admin_adjustment_archive (
  id uuid primary key default gen_random_uuid(),
  source_table text,
  source_id uuid,
  school_id uuid,
  cycle_id uuid,
  classification text,
  payload jsonb,
  archived_at timestamp with time zone
);
