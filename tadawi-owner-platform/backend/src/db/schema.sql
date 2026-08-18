-- Tadawi Owner Cloud Reporting Schema v1
-- Stage 3

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS organizations (
  id VARCHAR(128) PRIMARY KEY,
  name VARCHAR(255) NOT NULL,
  license_id VARCHAR(64),
  package VARCHAR(64),
  subscription_status VARCHAR(32) NOT NULL DEFAULT 'active',
  expires_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS branches (
  id VARCHAR(128) NOT NULL,
  organization_id VARCHAR(128) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  last_report_at TIMESTAMPTZ,
  last_sync_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (organization_id, id)
);

CREATE TABLE IF NOT EXISTS devices (
  id VARCHAR(128) NOT NULL,
  organization_id VARCHAR(128) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id VARCHAR(128),
  name VARCHAR(255) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'unknown',
  last_seen_at TIMESTAMPTZ,
  last_sync_at TIMESTAMPTZ,
  app_version VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (organization_id, id)
);

CREATE TABLE IF NOT EXISTS owner_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id VARCHAR(128) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  username VARCHAR(128) NOT NULL,
  email VARCHAR(255),
  password_hash TEXT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'active',
  credential_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_login_at TIMESTAMPTZ,
  UNIQUE (organization_id, username)
);

CREATE TABLE IF NOT EXISTS owner_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_account_id UUID NOT NULL REFERENCES owner_accounts(id) ON DELETE CASCADE,
  organization_id VARCHAR(128) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  refresh_token_hash TEXT NOT NULL,
  device_label VARCHAR(255),
  expires_at TIMESTAMPTZ NOT NULL,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS publisher_credentials (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id VARCHAR(128) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id VARCHAR(128),
  device_id VARCHAR(128),
  key_hash TEXT NOT NULL,
  label VARCHAR(255),
  status VARCHAR(32) NOT NULL DEFAULT 'active',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS daily_branch_summary (
  organization_id VARCHAR(128) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id VARCHAR(128) NOT NULL,
  business_date DATE NOT NULL,
  revenue NUMERIC(14,2) NOT NULL DEFAULT 0,
  expenses NUMERIC(14,2) NOT NULL DEFAULT 0,
  net_revenue NUMERIC(14,2) NOT NULL DEFAULT 0,
  cases_count INTEGER NOT NULL DEFAULT 0,
  appointments_count INTEGER NOT NULL DEFAULT 0,
  customers_count INTEGER NOT NULL DEFAULT 0,
  new_customers_count INTEGER NOT NULL DEFAULT 0,
  cash_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  card_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  transfer_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  other_payment_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  discount_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  tax_amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  employees_present INTEGER NOT NULL DEFAULT 0,
  employees_absent INTEGER NOT NULL DEFAULT 0,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  source_revision VARCHAR(128),
  schema_version INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (organization_id, branch_id, business_date)
);

CREATE TABLE IF NOT EXISTS inventory_summary (
  organization_id VARCHAR(128) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id VARCHAR(128) NOT NULL,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  total_items INTEGER NOT NULL DEFAULT 0,
  low_stock_count INTEGER NOT NULL DEFAULT 0,
  out_of_stock_count INTEGER NOT NULL DEFAULT 0,
  inventory_value NUMERIC(14,2) NOT NULL DEFAULT 0,
  critical_items JSONB NOT NULL DEFAULT '[]',
  schema_version INTEGER NOT NULL DEFAULT 1,
  PRIMARY KEY (organization_id, branch_id)
);

CREATE TABLE IF NOT EXISTS employee_summary (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id VARCHAR(128) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id VARCHAR(128) NOT NULL,
  employee_id VARCHAR(128) NOT NULL,
  display_name VARCHAR(255),
  period_start DATE,
  period_end DATE,
  attendance_days INTEGER NOT NULL DEFAULT 0,
  absence_days INTEGER NOT NULL DEFAULT 0,
  late_count INTEGER NOT NULL DEFAULT 0,
  cases_count INTEGER NOT NULL DEFAULT 0,
  revenue_attributed NUMERIC(14,2) NOT NULL DEFAULT 0,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  schema_version INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS report_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id VARCHAR(128) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id VARCHAR(128),
  report_type VARCHAR(64) NOT NULL,
  period_start DATE,
  period_end DATE,
  payload JSONB NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  generated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS alerts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id VARCHAR(128) NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  branch_id VARCHAR(128),
  alert_type VARCHAR(64) NOT NULL,
  severity VARCHAR(32) NOT NULL DEFAULT 'info',
  message TEXT NOT NULL,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  acknowledged_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS audit_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  organization_id VARCHAR(128),
  owner_account_id UUID,
  event_type VARCHAR(64) NOT NULL,
  detail JSONB,
  ip_address VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS owner_notification_prefs (
  owner_account_id UUID PRIMARY KEY REFERENCES owner_accounts(id) ON DELETE CASCADE,
  branch_sync_delayed BOOLEAN NOT NULL DEFAULT TRUE,
  sales_threshold BOOLEAN NOT NULL DEFAULT FALSE,
  sales_threshold_amount NUMERIC(14,2) DEFAULT 0,
  low_stock BOOLEAN NOT NULL DEFAULT TRUE,
  license_expiring BOOLEAN NOT NULL DEFAULT TRUE,
  device_offline BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE INDEX IF NOT EXISTS idx_daily_summary_org_date ON daily_branch_summary (organization_id, business_date);
CREATE INDEX IF NOT EXISTS idx_report_snapshots_org_type ON report_snapshots (organization_id, report_type, generated_at DESC);
CREATE INDEX IF NOT EXISTS idx_alerts_org ON alerts (organization_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_org ON audit_log (organization_id, created_at DESC);
