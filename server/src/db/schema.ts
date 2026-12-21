import { db } from './index';

export function initializeSchema(): void {
  db.exec(`
    -- Roles & Users
    CREATE TABLE IF NOT EXISTS roles (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      category TEXT NOT NULL CHECK (category IN ('external', 'internal')),
      description TEXT NOT NULL,
      permissions_json TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role_id TEXT NOT NULL REFERENCES roles(id),
      department TEXT NOT NULL,
      customer_id TEXT,
      supplier_id TEXT,
      site_ids_json TEXT NOT NULL DEFAULT '[]',
      avatar_initials TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      last_login TEXT
    );

    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL
    );

    -- Master Entities
    CREATE TABLE IF NOT EXISTS sites (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      region TEXT NOT NULL,
      country TEXT NOT NULL,
      timezone TEXT NOT NULL,
      capacity_utilization REAL NOT NULL DEFAULT 0,
      active_lines INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'Operational',
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS customer_accounts (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      industry TEXT NOT NULL,
      tier TEXT NOT NULL,
      account_manager TEXT NOT NULL,
      otd_target REAL NOT NULL DEFAULT 98.0,
      otd_actual REAL NOT NULL DEFAULT 96.5,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      country TEXT NOT NULL,
      category TEXT NOT NULL,
      lead_time_days INTEGER NOT NULL,
      otd_pct REAL NOT NULL,
      quality_ppm INTEGER NOT NULL,
      risk_level TEXT NOT NULL CHECK (risk_level IN ('Low', 'Medium', 'High')),
      scorecard_grade TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    -- Module A: Programs & Projects
    CREATE TABLE IF NOT EXISTS programs (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      customer_id TEXT NOT NULL REFERENCES customer_accounts(id),
      director TEXT NOT NULL,
      status TEXT NOT NULL,
      budget_usd REAL NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS projects (
      id TEXT PRIMARY KEY,
      code TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      program_id TEXT NOT NULL REFERENCES programs(id),
      customer_id TEXT NOT NULL REFERENCES customer_accounts(id),
      site_id TEXT NOT NULL REFERENCES sites(id),
      owner_id TEXT REFERENCES users(id),
      owner_name TEXT NOT NULL,
      stage_gate TEXT NOT NULL,
      health TEXT NOT NULL CHECK (health IN ('Green', 'Yellow', 'Red')),
      planned_progress INTEGER NOT NULL,
      actual_progress INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      target_date TEXT NOT NULL,
      critical_path TEXT NOT NULL,
      delay_reason TEXT,
      fai_status TEXT NOT NULL DEFAULT 'Pending',
      ppap_status TEXT NOT NULL DEFAULT 'Pending',
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS milestones (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      gate TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      planned_date TEXT NOT NULL,
      actual_date TEXT,
      status TEXT NOT NULL CHECK (status IN ('Completed', 'In Progress', 'At Risk', 'Delayed', 'Pending')),
      dependency_id TEXT,
      progress INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS boms (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
      bom_number TEXT NOT NULL,
      revision TEXT NOT NULL,
      status TEXT NOT NULL,
      total_parts INTEGER NOT NULL,
      updated_at TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS bom_items (
      id TEXT PRIMARY KEY,
      bom_id TEXT NOT NULL REFERENCES boms(id) ON DELETE CASCADE,
      part_number TEXT NOT NULL,
      description TEXT NOT NULL,
      manufacturer TEXT NOT NULL,
      qty_per_unit INTEGER NOT NULL,
      lifecycle_status TEXT NOT NULL CHECK (lifecycle_status IN ('Active', 'NRND', 'EOL')),
      stock_status TEXT NOT NULL CHECK (stock_status IN ('In Stock', 'Low Stock', 'Shortage')),
      alternate_part TEXT
    );

    CREATE TABLE IF NOT EXISTS ecos (
      id TEXT PRIMARY KEY,
      eco_number TEXT NOT NULL UNIQUE,
      type TEXT NOT NULL CHECK (type IN ('ECO', 'ECR')),
      project_id TEXT NOT NULL REFERENCES projects(id),
      title TEXT NOT NULL,
      reason TEXT NOT NULL,
      initiator TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Draft', 'Review', 'Approved', 'Implemented', 'Rejected')),
      priority TEXT NOT NULL CHECK (priority IN ('Low', 'Medium', 'High', 'Critical')),
      created_at TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS test_records (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL REFERENCES projects(id),
      type TEXT NOT NULL CHECK (type IN ('Test Plan', 'Test Result', 'FAI', 'PPAP', 'Qualification')),
      title TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      status TEXT NOT NULL,
      pass_rate REAL,
      updated_at TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    -- Module B: Production & MES
    CREATE TABLE IF NOT EXISTS production_lines (
      id TEXT PRIMARY KEY,
      site_id TEXT NOT NULL REFERENCES sites(id),
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      project_id TEXT REFERENCES projects(id),
      shift TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Running', 'Changeover', 'Maintenance', 'Down')),
      planned_output INTEGER NOT NULL,
      actual_output INTEGER NOT NULL,
      wip_count INTEGER NOT NULL,
      yield_pct REAL NOT NULL,
      rework_pct REAL NOT NULL,
      downtime_mins INTEGER NOT NULL,
      oee_pct REAL NOT NULL,
      bottleneck_station TEXT,
      updated_at TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS stations (
      id TEXT PRIMARY KEY,
      line_id TEXT NOT NULL REFERENCES production_lines(id) ON DELETE CASCADE,
      code TEXT NOT NULL,
      name TEXT NOT NULL,
      station_type TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Running', 'Idle', 'Warning', 'Down')),
      cycle_time_sec REAL NOT NULL,
      aoi_pass_pct REAL,
      xray_pass_pct REAL,
      visual_pass_pct REAL,
      defect_count INTEGER NOT NULL DEFAULT 0,
      top_defect_mode TEXT,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS work_orders (
      id TEXT PRIMARY KEY,
      wo_number TEXT NOT NULL UNIQUE,
      project_id TEXT NOT NULL REFERENCES projects(id),
      line_id TEXT NOT NULL REFERENCES production_lines(id),
      site_id TEXT NOT NULL REFERENCES sites(id),
      part_number TEXT NOT NULL,
      planned_qty INTEGER NOT NULL,
      completed_qty INTEGER NOT NULL,
      scrap_qty INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL CHECK (status IN ('Scheduled', 'In Progress', 'Completed', 'Hold')),
      due_date TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    -- Module C: Quality & Compliance
    CREATE TABLE IF NOT EXISTS compliance_documents (
      id TEXT PRIMARY KEY,
      doc_number TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      standard TEXT NOT NULL,
      site_id TEXT REFERENCES sites(id),
      version TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Approved', 'Expiring Soon', 'Expired', 'In Review')),
      expiry_date TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS ncrs (
      id TEXT PRIMARY KEY,
      ncr_number TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      site_id TEXT NOT NULL REFERENCES sites(id),
      project_id TEXT REFERENCES projects(id),
      line_id TEXT REFERENCES production_lines(id),
      severity TEXT NOT NULL CHECK (severity IN ('Minor', 'Major', 'Critical')),
      status TEXT NOT NULL CHECK (status IN ('Open', 'Containment', 'RCA', 'Closed')),
      defect_mode TEXT NOT NULL,
      qty_affected INTEGER NOT NULL,
      containment_action TEXT,
      root_cause_5why TEXT,
      fishbone_category TEXT,
      owner_name TEXT NOT NULL,
      created_at TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS capas (
      id TEXT PRIMARY KEY,
      capa_number TEXT NOT NULL UNIQUE,
      ncr_id TEXT REFERENCES ncrs(id),
      title TEXT NOT NULL,
      site_id TEXT NOT NULL REFERENCES sites(id),
      owner_name TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Open', 'Action Plan', 'Verification', 'Closed')),
      eight_d_stage TEXT NOT NULL,
      due_date TEXT NOT NULL,
      effectiveness_verified INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS audits (
      id TEXT PRIMARY KEY,
      audit_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      standard TEXT NOT NULL,
      site_id TEXT NOT NULL REFERENCES sites(id),
      audit_type TEXT NOT NULL CHECK (audit_type IN ('Internal', 'External', 'Customer', 'Calibration', 'Gage R&R')),
      scheduled_date TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Scheduled', 'In Progress', 'Findings Open', 'Closed')),
      findings_count INTEGER NOT NULL DEFAULT 0,
      lead_auditor TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS spc_metrics (
      id TEXT PRIMARY KEY,
      site_id TEXT NOT NULL REFERENCES sites(id),
      line_id TEXT NOT NULL REFERENCES production_lines(id),
      parameter_name TEXT NOT NULL,
      sample_time TEXT NOT NULL,
      measured_value REAL NOT NULL,
      ucl REAL NOT NULL,
      lcl REAL NOT NULL,
      nominal REAL NOT NULL,
      cpk REAL NOT NULL,
      out_of_control INTEGER NOT NULL DEFAULT 0,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    -- Module D: Supply Chain, Inventory & Logistics
    CREATE TABLE IF NOT EXISTS purchase_orders (
      id TEXT PRIMARY KEY,
      po_number TEXT NOT NULL UNIQUE,
      supplier_id TEXT NOT NULL REFERENCES suppliers(id),
      site_id TEXT NOT NULL REFERENCES sites(id),
      project_id TEXT REFERENCES projects(id),
      part_number TEXT NOT NULL,
      description TEXT NOT NULL,
      qty INTEGER NOT NULL,
      total_usd REAL NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Draft', 'Issued', 'In Transit', 'Incoming Inspection', 'Received', 'Delayed')),
      eta_date TEXT NOT NULL,
      inspection_status TEXT NOT NULL DEFAULT 'Pending',
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS inventory_items (
      id TEXT PRIMARY KEY,
      part_number TEXT NOT NULL,
      description TEXT NOT NULL,
      site_id TEXT NOT NULL REFERENCES sites(id),
      location_bin TEXT NOT NULL,
      lot_number TEXT NOT NULL,
      available_qty INTEGER NOT NULL,
      allocated_qty INTEGER NOT NULL,
      consignment_qty INTEGER NOT NULL DEFAULT 0,
      min_threshold INTEGER NOT NULL,
      max_threshold INTEGER NOT NULL,
      lifecycle_status TEXT NOT NULL CHECK (lifecycle_status IN ('Active', 'NRND', 'EOL')),
      alternate_part TEXT,
      ltb_date TEXT,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS shipments (
      id TEXT PRIMARY KEY,
      tracking_number TEXT NOT NULL UNIQUE,
      direction TEXT NOT NULL CHECK (direction IN ('Inbound', 'Outbound', 'Inter-Site')),
      carrier TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      customer_id TEXT REFERENCES customer_accounts(id),
      project_id TEXT REFERENCES projects(id),
      status TEXT NOT NULL CHECK (status IN ('Booked', 'In Transit', 'Customs Hold', 'Out for Delivery', 'Delivered', 'Exception')),
      customs_milestone TEXT NOT NULL,
      eta_date TEXT NOT NULL,
      exception_note TEXT,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS forecasts (
      id TEXT PRIMARY KEY,
      customer_id TEXT NOT NULL REFERENCES customer_accounts(id),
      project_id TEXT NOT NULL REFERENCES projects(id),
      period TEXT NOT NULL,
      forecast_qty INTEGER NOT NULL,
      mrp_planned_qty INTEGER NOT NULL,
      capacity_committed_qty INTEGER NOT NULL,
      accuracy_pct REAL NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    -- Module E: After-Sales Service
    CREATE TABLE IF NOT EXISTS rmas (
      id TEXT PRIMARY KEY,
      rma_number TEXT NOT NULL UNIQUE,
      customer_id TEXT NOT NULL REFERENCES customer_accounts(id),
      project_id TEXT REFERENCES projects(id),
      part_number TEXT NOT NULL,
      serial_number TEXT NOT NULL,
      reason_code TEXT NOT NULL,
      triage_route TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Requested', 'Approved', 'In Transit', 'Received', 'In Repair', 'Closed')),
      tracking_number TEXT,
      created_at TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS repair_cases (
      id TEXT PRIMARY KEY,
      case_number TEXT NOT NULL UNIQUE,
      rma_id TEXT NOT NULL REFERENCES rmas(id),
      site_id TEXT NOT NULL REFERENCES sites(id),
      technician TEXT NOT NULL,
      diagnosis TEXT NOT NULL,
      quote_usd REAL NOT NULL,
      quote_approved INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL CHECK (status IN ('Diagnostics', 'Quote Pending', 'Repairing', 'Final Test', 'Shipped')),
      final_test_result TEXT,
      outbound_tracking TEXT,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS warranty_claims (
      id TEXT PRIMARY KEY,
      claim_number TEXT NOT NULL UNIQUE,
      customer_id TEXT NOT NULL REFERENCES customer_accounts(id),
      part_number TEXT NOT NULL,
      failure_mode TEXT NOT NULL,
      coverage_status TEXT NOT NULL CHECK (coverage_status IN ('Covered', 'Out of Warranty', 'Extended')),
      claim_amount_usd REAL NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Submitted', 'Under Review', 'Approved', 'Rejected')),
      created_at TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS spare_parts (
      id TEXT PRIMARY KEY,
      part_number TEXT NOT NULL UNIQUE,
      name TEXT NOT NULL,
      cross_reference TEXT,
      available_qty INTEGER NOT NULL,
      unit_price_usd REAL NOT NULL,
      lead_time_days INTEGER NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS eol_notices (
      id TEXT PRIMARY KEY,
      notice_number TEXT NOT NULL UNIQUE,
      part_number TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('NRND', 'EOL Announced', 'LTB Active', 'Migrated')),
      ltb_deadline TEXT NOT NULL,
      replacement_part TEXT,
      storage_program TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    -- Module F: Collaboration, Documents, Notifications, Integrations & Audit
    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY,
      doc_code TEXT NOT NULL UNIQUE,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      project_id TEXT REFERENCES projects(id),
      revision TEXT NOT NULL,
      approval_status TEXT NOT NULL CHECK (approval_status IN ('Draft', 'In Review', 'Approved', 'Baseline')),
      author_name TEXT NOT NULL,
      file_type TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS threads (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      project_id TEXT REFERENCES projects(id),
      category TEXT NOT NULL,
      created_by TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      is_demo INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS thread_messages (
      id TEXT PRIMARY KEY,
      thread_id TEXT NOT NULL REFERENCES threads(id) ON DELETE CASCADE,
      author_name TEXT NOT NULL,
      author_role TEXT NOT NULL,
      body TEXT NOT NULL,
      attachment_name TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      role_target TEXT,
      severity TEXT NOT NULL CHECK (severity IN ('info', 'warning', 'critical')),
      category TEXT NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      entity_type TEXT,
      entity_id TEXT,
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS activity_history (
      id TEXT PRIMARY KEY,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT NOT NULL,
      details TEXT NOT NULL,
      is_live INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS integration_connectors (
      id TEXT PRIMARY KEY,
      system_type TEXT NOT NULL CHECK (system_type IN ('ERP', 'MES', 'PLM', 'QMS', 'WMS', 'Logistics')),
      name TEXT NOT NULL,
      endpoint_url TEXT NOT NULL,
      auth_mode TEXT NOT NULL,
      status TEXT NOT NULL CHECK (status IN ('Connected', 'Demo Connector', 'Error', 'Syncing')),
      last_sync_at TEXT NOT NULL,
      records_synced INTEGER NOT NULL DEFAULT 0,
      retry_count INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS sync_logs (
      id TEXT PRIMARY KEY,
      connector_id TEXT NOT NULL REFERENCES integration_connectors(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK (status IN ('Success', 'Warning', 'Failed')),
      records_processed INTEGER NOT NULL,
      message TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);
}
