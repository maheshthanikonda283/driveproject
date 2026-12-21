import { db, execute, queryOne } from './index';
import { initializeSchema } from './schema';
import crypto from 'node:crypto';

function hashPassword(pw: string): string {
  return crypto.createHash('sha256').update(pw).digest('hex');
}

export function seedDatabase(force = false): void {
  initializeSchema();

  const existing = queryOne<{ cnt: number }>('SELECT COUNT(*) as cnt FROM roles');
  if (!force && existing && existing.cnt > 0) {
    return;
  }

  db.exec('PRAGMA foreign_keys = OFF;');
  const tables = [
    'sync_logs', 'integration_connectors', 'activity_history', 'notifications',
    'thread_messages', 'threads', 'documents', 'eol_notices', 'spare_parts',
    'warranty_claims', 'repair_cases', 'rmas', 'forecasts', 'shipments',
    'inventory_items', 'purchase_orders', 'spc_metrics', 'audits', 'capas',
    'ncrs', 'compliance_documents', 'work_orders', 'stations', 'production_lines',
    'test_records', 'ecos', 'bom_items', 'boms', 'milestones', 'projects',
    'programs', 'suppliers', 'customer_accounts', 'sites', 'sessions', 'users', 'roles'
  ];
  for (const t of tables) {
    db.exec(`DELETE FROM ${t};`);
  }
  db.exec('PRAGMA foreign_keys = ON;');

  // 1. Roles (13 Roles: 2 External, 11 Internal)
  const roles = [
    {
      id: 'role-sysadmin',
      name: 'System Administrator',
      category: 'internal',
      description: 'Full platform governance, RBAC, connectors, audit logs, and all operational modules.',
      permissions: ['*'],
    },
    {
      id: 'role-pm',
      name: 'Program and Project Management',
      category: 'internal',
      description: 'Portfolio governance, NPI stage-gates, milestones, critical path, and executive KPIs.',
      permissions: ['overview', 'programs', 'engineering', 'production:read', 'quality:read', 'supply_chain:read', 'logistics:read', 'collaboration', 'analytics'],
    },
    {
      id: 'role-eng',
      name: 'Engineering',
      category: 'internal',
      description: 'R&D, NPI design reviews, BOMs, ECO/ECR, CAD/Gerber, test plans, FAI/PPAP.',
      permissions: ['overview', 'programs', 'engineering', 'production:read', 'quality:read', 'collaboration', 'analytics'],
    },
    {
      id: 'role-mfg-ops',
      name: 'Manufacturing Operations',
      category: 'internal',
      description: 'Live factory floor monitoring, lines, stations, OEE, WIP, downtime, and MES events.',
      permissions: ['overview', 'production', 'quality:read', 'inventory:read', 'collaboration', 'analytics'],
    },
    {
      id: 'role-prod-plan',
      name: 'Production Planning',
      category: 'internal',
      description: 'Work order scheduling, capacity utilization, MRP, and line changeovers.',
      permissions: ['overview', 'programs:read', 'production', 'supply_chain:read', 'inventory', 'analytics'],
    },
    {
      id: 'role-quality',
      name: 'Quality and Compliance',
      category: 'internal',
      description: 'ISO/IATF/AS/FDA compliance, NCR, CAPA, 8D, SPC, audits, calibration & Gage R&R.',
      permissions: ['overview', 'engineering:read', 'production:read', 'quality', 'collaboration', 'analytics'],
    },
    {
      id: 'role-supply',
      name: 'Supply Chain and Procurement',
      category: 'internal',
      description: 'POs, supplier scorecards, lead times, inventory, obsolescence & LTB planning.',
      permissions: ['overview', 'supply_chain', 'inventory', 'logistics:read', 'collaboration', 'analytics'],
    },
    {
      id: 'role-logistics',
      name: 'Logistics',
      category: 'internal',
      description: 'Inbound/outbound shipments, customs milestones, exceptions, and carrier tracking.',
      permissions: ['overview', 'supply_chain:read', 'inventory', 'logistics', 'collaboration', 'analytics'],
    },
    {
      id: 'role-after-sales',
      name: 'After-Sales and Service',
      category: 'internal',
      description: 'RMA triage, warranty claims, spare parts, and EOL customer support.',
      permissions: ['overview', 'service', 'logistics:read', 'collaboration', 'analytics'],
    },
    {
      id: 'role-repair',
      name: 'Service and Repair',
      category: 'internal',
      description: 'Repair diagnostics, quote approvals, repair logs, final testing, and outbound shipping.',
      permissions: ['overview', 'service', 'inventory:read', 'collaboration'],
    },
    {
      id: 'role-csm',
      name: 'Customer Success and Account Management',
      category: 'internal',
      description: 'Customer delivery health, account programs, forecasts, and executive reporting.',
      permissions: ['overview', 'programs:read', 'logistics:read', 'service:read', 'collaboration', 'analytics'],
    },
    {
      id: 'role-customer',
      name: 'Customer',
      category: 'external',
      description: 'Segregated portal for authorized customer programs, shipments, forecasts, and RMAs.',
      permissions: ['overview', 'programs:read', 'logistics:read', 'service', 'collaboration', 'analytics:customer'],
    },
    {
      id: 'role-supplier',
      name: 'Supplier',
      category: 'external',
      description: 'Segregated portal for supplier POs, scorecards, quality notices, and ASN shipments.',
      permissions: ['overview', 'supply_chain', 'quality:read', 'collaboration'],
    },
  ];

  for (const r of roles) {
    execute(
      `INSERT INTO roles (id, name, category, description, permissions_json) VALUES (?, ?, ?, ?, ?)`,
      [r.id, r.name, r.category, r.description, JSON.stringify(r.permissions)]
    );
  }

  // 2. Sites
  const sites = [
    { id: 'site-aus', code: 'AUS-01', name: 'Austin Fab & NPI Center', region: 'North America', country: 'USA', tz: 'America/Chicago', util: 88.4, lines: 4, status: 'Operational' },
    { id: 'site-gdl', code: 'GDL-02', name: 'Guadalajara High-Volume Plant', region: 'LATAM', country: 'Mexico', tz: 'America/Mexico_City', util: 92.1, lines: 6, status: 'Operational' },
    { id: 'site-pen', code: 'PEN-03', name: 'Penang Semiconductor & SMT', region: 'APAC', country: 'Malaysia', tz: 'Asia/Kuala_Lumpur', util: 79.5, lines: 5, status: 'Operational' },
    { id: 'site-str', code: 'STR-04', name: 'Stuttgart Precision Mechatronics', region: 'EMEA', country: 'Germany', tz: 'Europe/Berlin', util: 84.0, lines: 3, status: 'Constraint Alert' },
  ];
  for (const s of sites) {
    execute(
      `INSERT INTO sites (id, code, name, region, country, timezone, capacity_utilization, active_lines, status, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [s.id, s.code, s.name, s.region, s.country, s.tz, s.util, s.lines, s.status]
    );
  }

  // 3. Customer Accounts
  const customers = [
    { id: 'cust-aero', code: 'CUST-AERO', name: 'AeroDyne Avionics Corp', industry: 'Aerospace & Defense', tier: 'Strategic Tier-1', am: 'Elena Rostova', target: 99.0, actual: 97.2 },
    { id: 'cust-med', code: 'CUST-MED', name: 'MedTech Surgical Robotics', industry: 'Medical Devices (FDA Class III)', tier: 'Strategic Tier-1', am: 'Marcus Vance', target: 99.5, actual: 99.1 },
    { id: 'cust-volt', code: 'CUST-VOLT', name: 'VoltDrive EV Powertrains', industry: 'Automotive / EV', tier: 'Enterprise', am: 'Elena Rostova', target: 98.0, actual: 94.6 },
    { id: 'cust-apex', code: 'CUST-APEX', name: 'Apex 5G Infrastructure', industry: 'Telecom & Networking', tier: 'Enterprise', am: 'Priya Nair', target: 97.5, actual: 97.8 },
  ];
  for (const c of customers) {
    execute(
      `INSERT INTO customer_accounts (id, code, name, industry, tier, account_manager, otd_target, otd_actual, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [c.id, c.code, c.name, c.industry, c.tier, c.am, c.target, c.actual]
    );
  }

  // 4. Suppliers
  const suppliers = [
    { id: 'sup-inf', code: 'SUP-INF', name: 'Infineon Power Semi', country: 'Germany', cat: 'Power Semiconductors', lt: 28, otd: 91.5, ppm: 145, risk: 'Medium', grade: 'B+' },
    { id: 'sup-mur', code: 'SUP-MUR', name: 'Murata Passive Components', country: 'Japan', cat: 'MLCC & Inductors', lt: 14, otd: 98.4, ppm: 32, risk: 'Low', grade: 'A+' },
    { id: 'sup-fox', code: 'SUP-FOX', name: 'Precision Enclosures Ltd', country: 'Mexico', cat: 'CNC & Die-Cast Housings', lt: 21, otd: 84.2, ppm: 410, risk: 'High', grade: 'C' },
    { id: 'sup-tdk', code: 'SUP-TDK', name: 'TDK Magnetics & Sensors', country: 'Malaysia', cat: 'Sensors & Ferrites', lt: 18, otd: 96.1, ppm: 68, risk: 'Low', grade: 'A' },
  ];
  for (const s of suppliers) {
    execute(
      `INSERT INTO suppliers (id, code, name, country, category, lead_time_days, otd_pct, quality_ppm, risk_level, scorecard_grade, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [s.id, s.code, s.name, s.country, s.cat, s.lt, s.otd, s.ppm, s.risk, s.grade]
    );
  }

  // 5. Users (one for every role for seamless testing & RBAC demonstration)
  const pwHash = hashPassword('FactoryIQ2026!');
  const users = [
    { id: 'usr-admin', name: 'Alex Mercer', email: 'admin@nexgile.io', role: 'role-sysadmin', dept: 'IT & Enterprise Systems', cust: null, sup: null, sites: ['site-aus', 'site-gdl', 'site-pen', 'site-str'], init: 'AM' },
    { id: 'usr-pm', name: 'Sarah Jenkins', email: 'pm@nexgile.io', role: 'role-pm', dept: 'PMO', cust: null, sup: null, sites: ['site-aus', 'site-gdl', 'site-pen', 'site-str'], init: 'SJ' },
    { id: 'usr-eng', name: 'Dr. Liam Chen', email: 'eng@nexgile.io', role: 'role-eng', dept: 'R&D & NPI Engineering', cust: null, sup: null, sites: ['site-aus', 'site-str'], init: 'LC' },
    { id: 'usr-ops', name: 'Carlos Mendoza', email: 'ops@nexgile.io', role: 'role-mfg-ops', dept: 'Manufacturing Operations', cust: null, sup: null, sites: ['site-aus', 'site-gdl'], init: 'CM' },
    { id: 'usr-plan', name: 'Hannah Abbott', email: 'planning@nexgile.io', role: 'role-prod-plan', dept: 'Production Planning', cust: null, sup: null, sites: ['site-aus', 'site-gdl', 'site-pen'], init: 'HA' },
    { id: 'usr-qa', name: 'Mei-Ling Tan', email: 'quality@nexgile.io', role: 'role-quality', dept: 'Quality & Regulatory', cust: null, sup: null, sites: ['site-aus', 'site-gdl', 'site-pen', 'site-str'], init: 'MT' },
    { id: 'usr-sc', name: 'David Okafor', email: 'supply@nexgile.io', role: 'role-supply', dept: 'Global Procurement', cust: null, sup: null, sites: ['site-aus', 'site-gdl', 'site-pen', 'site-str'], init: 'DO' },
    { id: 'usr-log', name: 'Sofia Lindqvist', email: 'logistics@nexgile.io', role: 'role-logistics', dept: 'Global Logistics', cust: null, sup: null, sites: ['site-aus', 'site-gdl', 'site-pen', 'site-str'], init: 'SL' },
    { id: 'usr-svc', name: 'Ryan Gallagher', email: 'service@nexgile.io', role: 'role-after-sales', dept: 'After-Sales Service', cust: null, sup: null, sites: ['site-aus', 'site-str'], init: 'RG' },
    { id: 'usr-rep', name: 'Victor Krum', email: 'repair@nexgile.io', role: 'role-repair', dept: 'Repair Depot', cust: null, sup: null, sites: ['site-aus'], init: 'VK' },
    { id: 'usr-csm', name: 'Elena Rostova', email: 'csm@nexgile.io', role: 'role-csm', dept: 'Customer Success', cust: null, sup: null, sites: ['site-aus', 'site-gdl', 'site-pen', 'site-str'], init: 'ER' },
    { id: 'usr-cust', name: 'Jonathan Vance (AeroDyne)', email: 'customer@aerodyne.com', role: 'role-customer', dept: 'External Customer', cust: 'cust-aero', sup: null, sites: ['site-aus', 'site-str'], init: 'JV' },
    { id: 'usr-sup', name: 'Klaus Weber (Infineon)', email: 'supplier@infineon-partner.com', role: 'role-supplier', dept: 'External Supplier', cust: null, sup: 'sup-inf', sites: [], init: 'KW' },
  ];
  for (const u of users) {
    execute(
      `INSERT INTO users (id, name, email, password_hash, role_id, department, customer_id, supplier_id, site_ids_json, avatar_initials, is_active, last_login) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
      [u.id, u.name, u.email, pwHash, u.role, u.dept, u.cust, u.sup, JSON.stringify(u.sites), u.init, '2026-12-21T09:15:00Z']
    );
  }

  // 6. Programs & Projects
  const programs = [
    { id: 'prog-1', code: 'PRG-AERO-26', name: 'Next-Gen Flight Control Avionics', cust: 'cust-aero', dir: 'Sarah Jenkins', status: 'Active', budget: 4850000 },
    { id: 'prog-2', code: 'PRG-MED-26', name: 'EndoBot Precision Articulation Suite', cust: 'cust-med', dir: 'Sarah Jenkins', status: 'Active', budget: 3200000 },
    { id: 'prog-3', code: 'PRG-EV-26', name: '800V SiC Inverter Platform', cust: 'cust-volt', dir: 'Marcus Vance', status: 'At Risk', budget: 6400000 },
    { id: 'prog-4', code: 'PRG-5G-26', name: 'mmWave Massive MIMO Transceiver', cust: 'cust-apex', dir: 'Priya Nair', status: 'Active', budget: 2950000 },
  ];
  for (const p of programs) {
    execute(
      `INSERT INTO programs (id, code, name, customer_id, director, status, budget_usd, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      [p.id, p.code, p.name, p.cust, p.dir, p.status, p.budget]
    );
  }

  const projects = [
    {
      id: 'proj-1', code: 'NPI-FCU-900', name: 'FCU-900 Flight Control Unit', prog: 'prog-1', cust: 'cust-aero', site: 'site-aus',
      ownerId: 'usr-pm', ownerName: 'Sarah Jenkins', gate: 'Gate 4 - PVT & FAI', health: 'Green',
      planned: 85, actual: 84, start: '2026-04-01', target: '2027-02-15',
      cp: 'AS9100 Thermal Chamber Qualification -> FAI Sign-off', delay: null, fai: 'Approved', ppap: 'In Review'
    },
    {
      id: 'proj-2', code: 'NPI-ENDO-4', name: 'EndoBot Wrist Actuator Rev4', prog: 'prog-2', cust: 'cust-med', site: 'site-str',
      ownerId: 'usr-eng', ownerName: 'Dr. Liam Chen', gate: 'Gate 3 - DVT & Biocompatibility', health: 'Yellow',
      planned: 70, actual: 62, start: '2026-05-15', target: '2027-03-30',
      cp: 'Sterilization Validation -> FDA 510(k) DHF Package', delay: 'CNC housing tolerance drift from Precision Enclosures', fai: 'In Progress', ppap: 'Pending'
    },
    {
      id: 'proj-3', code: 'NPI-SIC-800', name: '800V SiC Traction Inverter', prog: 'prog-3', cust: 'cust-volt', site: 'site-gdl',
      ownerId: 'usr-pm', ownerName: 'Sarah Jenkins', gate: 'Gate 5 - Mass Production Ramp', health: 'Red',
      planned: 92, actual: 74, start: '2026-01-10', target: '2027-01-20',
      cp: 'Infineon SiC Die Allocation -> Line GDL-SMT-02 Burn-In', delay: 'SiC MOSFET allocation shortage & AOI solder voiding NCR-2026-019', fai: 'Approved', ppap: 'Conditional'
    },
    {
      id: 'proj-4', code: 'MP-MIMO-64', name: '64T64R Massive MIMO Radio', prog: 'prog-4', cust: 'cust-apex', site: 'site-pen',
      ownerId: 'usr-ops', ownerName: 'Carlos Mendoza', gate: 'Production Sustaining', health: 'Green',
      planned: 95, actual: 96, start: '2026-02-01', target: '2026-12-30',
      cp: 'RF Anechoic Final Calibration -> Outbound Air Freight', delay: null, fai: 'Approved', ppap: 'Approved'
    },
    {
      id: 'proj-5', code: 'NPI-HUD-200', name: 'AeroDyne Cockpit HUD Driver', prog: 'prog-1', cust: 'cust-aero', site: 'site-aus',
      ownerId: 'usr-eng', ownerName: 'Dr. Liam Chen', gate: 'Gate 2 - EVT Prototype', health: 'Yellow',
      planned: 45, actual: 38, start: '2026-08-01', target: '2027-06-15',
      cp: 'Optical Waveguide Bonding -> EVT Vibration Test', delay: 'ECO-2026-044 optical driver IC substitution', fai: 'Pending', ppap: 'Pending'
    },
  ];
  for (const p of projects) {
    execute(
      `INSERT INTO projects (id, code, name, program_id, customer_id, site_id, owner_id, owner_name, stage_gate, health, planned_progress, actual_progress, start_date, target_date, critical_path, delay_reason, fai_status, ppap_status, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [p.id, p.code, p.name, p.prog, p.cust, p.site, p.ownerId, p.ownerName, p.gate, p.health, p.planned, p.actual, p.start, p.target, p.cp, p.delay, p.fai, p.ppap]
    );
  }

  // 7. Milestones
  const milestones = [
    { id: 'ms-1', proj: 'proj-1', name: 'EVT Hardware Freeze', gate: 'Gate 2', owner: 'Dr. Liam Chen', planned: '2026-06-15', actual: '2026-06-14', status: 'Completed', dep: null, prog: 100 },
    { id: 'ms-2', proj: 'proj-1', name: 'DVT Environmental & Thermal', gate: 'Gate 3', owner: 'Mei-Ling Tan', planned: '2026-09-30', actual: '2026-10-02', status: 'Completed', dep: 'ms-1', prog: 100 },
    { id: 'ms-3', proj: 'proj-1', name: 'PVT Pilot Run & FAI Sign-off', gate: 'Gate 4', owner: 'Sarah Jenkins', planned: '2026-12-28', actual: null, status: 'In Progress', dep: 'ms-2', prog: 82 },
    { id: 'ms-4', proj: 'proj-2', name: 'CNC Housing Tolerance Qualification', gate: 'Gate 3', owner: 'Dr. Liam Chen', planned: '2026-12-10', actual: null, status: 'At Risk', dep: null, prog: 65 },
    { id: 'ms-5', proj: 'proj-3', name: '800V Burn-In & PPAP Level 3', gate: 'Gate 5', owner: 'Carlos Mendoza', planned: '2026-12-05', actual: null, status: 'Delayed', dep: null, prog: 58 },
    { id: 'ms-6', proj: 'proj-4', name: 'Q4 Volume Ramp 5,000 Units', gate: 'Production', owner: 'Carlos Mendoza', planned: '2026-12-22', actual: '2026-12-20', status: 'Completed', dep: null, prog: 100 },
  ];
  for (const m of milestones) {
    execute(
      `INSERT INTO milestones (id, project_id, name, gate, owner_name, planned_date, actual_date, status, dependency_id, progress, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [m.id, m.proj, m.name, m.gate, m.owner, m.planned, m.actual, m.status, m.dep, m.prog]
    );
  }

  // 8. BOMs & BOM Items
  execute(`INSERT INTO boms (id, project_id, bom_number, revision, status, total_parts, updated_at, is_demo) VALUES ('bom-1', 'proj-1', 'BOM-FCU-900', 'Rev C.2', 'Released', 142, '2026-12-18', 1)`);
  execute(`INSERT INTO boms (id, project_id, bom_number, revision, status, total_parts, updated_at, is_demo) VALUES ('bom-2', 'proj-3', 'BOM-SIC-800', 'Rev B.4', 'ECO Pending', 218, '2026-12-20', 1)`);

  const bomItems = [
    { id: 'bi-1', bom: 'bom-1', pn: 'XIL-ZU9EG-2FFVB', desc: 'Zynq UltraScale+ MPSoC FPGA', mfg: 'AMD Xilinx', qty: 1, lc: 'Active', stock: 'In Stock', alt: 'XIL-ZU9EG-1FFVB' },
    { id: 'bi-2', bom: 'bom-1', pn: 'TI-TPS546D24A', desc: '40A Buck Converter PMIC', mfg: 'Texas Instruments', qty: 4, lc: 'Active', stock: 'In Stock', alt: null },
    { id: 'bi-3', bom: 'bom-1', pn: 'MAX-3232EEAE', desc: 'RS-232 Transceiver Industrial', mfg: 'Analog Devices', qty: 2, lc: 'NRND', stock: 'Low Stock', alt: 'TI-MAX3232EIDR' },
    { id: 'bi-4', bom: 'bom-2', pn: 'INF-FS03MR12A6MA1', desc: '1200V CoolSiC MOSFET Module', mfg: 'Infineon', qty: 6, lc: 'Active', stock: 'Shortage', alt: 'WOLF-CAB450M12XM3' },
    { id: 'bi-5', bom: 'bom-2', pn: 'MUR-GRM31CR71H106K', desc: '10uF 50V X7R 1206 MLCC', mfg: 'Murata', qty: 32, lc: 'Active', stock: 'In Stock', alt: 'TDK-C3216X7R1H106K' },
    { id: 'bi-6', bom: 'bom-2', pn: 'NXP-MPC5744P', desc: '32-bit Automotive Safety MCU', mfg: 'NXP', qty: 1, lc: 'EOL', stock: 'Low Stock', alt: 'NXP-S32K344' },
  ];
  for (const bi of bomItems) {
    execute(
      `INSERT INTO bom_items (id, bom_id, part_number, description, manufacturer, qty_per_unit, lifecycle_status, stock_status, alternate_part) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [bi.id, bi.bom, bi.pn, bi.desc, bi.mfg, bi.qty, bi.lc, bi.stock, bi.alt]
    );
  }

  // 9. ECOs / ECRs & Test Records
  const ecos = [
    { id: 'eco-1', num: 'ECO-2026-041', type: 'ECO', proj: 'proj-3', title: 'Approve Wolfspeed SiC Alternate Module', reason: 'Supply chain dual-source mitigation', init: 'Dr. Liam Chen', status: 'Review', prio: 'Critical', dt: '2026-12-19' },
    { id: 'eco-2', num: 'ECR-2026-044', type: 'ECR', proj: 'proj-5', title: 'Substitute Optical Waveguide Driver IC', reason: 'Thermal derating margin improvement', init: 'Dr. Liam Chen', status: 'Approved', prio: 'High', dt: '2026-12-15' },
    { id: 'eco-3', num: 'ECO-2026-038', type: 'ECO', proj: 'proj-1', title: 'Update Conformal Coat Thickness Spec', reason: 'AS9100 humidity qualification', init: 'Mei-Ling Tan', status: 'Implemented', prio: 'Medium', dt: '2026-12-04' },
  ];
  for (const e of ecos) {
    execute(
      `INSERT INTO ecos (id, eco_number, type, project_id, title, reason, initiator, status, priority, created_at, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [e.id, e.num, e.type, e.proj, e.title, e.reason, e.init, e.status, e.prio, e.dt]
    );
  }

  const tests = [
    { id: 'tst-1', proj: 'proj-1', type: 'FAI', title: 'AS9102 First Article Inspection - FCU-900', owner: 'Mei-Ling Tan', status: 'Approved', rate: 100.0, dt: '2026-12-12' },
    { id: 'tst-2', proj: 'proj-1', type: 'Test Result', title: 'DO-160G Thermal Shock & Vibration', owner: 'Dr. Liam Chen', status: 'Passed', rate: 98.5, dt: '2026-12-16' },
    { id: 'tst-3', proj: 'proj-3', type: 'PPAP', title: 'IATF 16949 Level 3 PPAP Package', owner: 'Mei-Ling Tan', status: 'Conditional', rate: 91.2, dt: '2026-12-20' },
    { id: 'tst-4', proj: 'proj-2', type: 'Qualification', title: 'ISO 13485 Sterilization Cycle Validation', owner: 'Dr. Liam Chen', status: 'In Progress', rate: 88.0, dt: '2026-12-19' },
  ];
  for (const t of tests) {
    execute(
      `INSERT INTO test_records (id, project_id, type, title, owner_name, status, pass_rate, updated_at, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [t.id, t.proj, t.type, t.title, t.owner, t.status, t.rate, t.dt]
    );
  }

  // 10. Production Lines, Stations, Work Orders
  const lines = [
    { id: 'line-aus-1', site: 'site-aus', code: 'AUS-SMT-01', name: 'Austin High-Rel SMT Line 1', proj: 'proj-1', shift: 'Shift A', status: 'Running', plan: 450, act: 438, wip: 64, yld: 98.6, rew: 1.1, dt: 12, oee: 89.4, bn: 'Reflow Oven Zone 4', upd: '2026-12-21T14:45:00Z' },
    { id: 'line-gdl-1', site: 'site-gdl', code: 'GDL-INV-02', name: 'Guadalajara Inverter Assembly 2', proj: 'proj-3', shift: 'Shift B', status: 'Running', plan: 800, act: 690, wip: 142, yld: 94.2, rew: 3.8, dt: 48, oee: 76.8, bn: 'X-Ray Void Inspection', upd: '2026-12-21T14:48:00Z' },
    { id: 'line-pen-1', site: 'site-pen', code: 'PEN-RF-01', name: 'Penang RF Module Line 1', proj: 'proj-4', shift: 'Shift C', status: 'Running', plan: 1200, act: 1215, wip: 95, yld: 99.1, rew: 0.6, dt: 5, oee: 93.2, bn: 'None', upd: '2026-12-21T14:47:00Z' },
    { id: 'line-str-1', site: 'site-str', code: 'STR-MED-01', name: 'Stuttgart Cleanroom Actuator Line', proj: 'proj-2', shift: 'Shift A', status: 'Changeover', plan: 300, act: 245, wip: 38, yld: 97.4, rew: 1.8, dt: 35, oee: 81.0, bn: 'Laser Micro-Weld', upd: '2026-12-21T14:40:00Z' },
  ];
  for (const l of lines) {
    execute(
      `INSERT INTO production_lines (id, site_id, code, name, project_id, shift, status, planned_output, actual_output, wip_count, yield_pct, rework_pct, downtime_mins, oee_pct, bottleneck_station, updated_at, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [l.id, l.site, l.code, l.name, l.proj, l.shift, l.status, l.plan, l.act, l.wip, l.yld, l.rew, l.dt, l.oee, l.bn, l.upd]
    );
  }

  const stations = [
    { id: 'st-1', line: 'line-aus-1', code: 'ST-SPI-01', name: '3D Solder Paste Inspection', type: 'SPI', status: 'Running', ct: 18.5, aoi: 99.4, xray: null, vis: 99.8, def: 3, mode: 'Insufficient Paste' },
    { id: 'st-2', line: 'line-aus-1', code: 'ST-AOI-02', name: 'Koh Young 3D AOI', type: 'AOI', status: 'Running', ct: 22.0, aoi: 98.7, xray: null, vis: 99.2, def: 6, mode: 'Tombstone 0402' },
    { id: 'st-3', line: 'line-gdl-1', code: 'ST-XRAY-01', name: 'Inline 3D X-Ray BGA/SiC', type: 'X-Ray', status: 'Warning', ct: 34.2, aoi: null, xray: 94.1, vis: 98.0, def: 28, mode: 'Solder Void >15%' },
    { id: 'st-4', line: 'line-gdl-1', code: 'ST-VIS-02', name: 'Final Conformal Visual', type: 'Visual', status: 'Running', ct: 19.0, aoi: null, xray: null, vis: 97.9, def: 11, mode: 'Coating Bubble' },
    { id: 'st-5', line: 'line-pen-1', code: 'ST-AOI-05', name: 'High-Speed RF AOI', type: 'AOI', status: 'Running', ct: 12.4, aoi: 99.5, xray: 99.2, vis: 99.7, def: 4, mode: 'Lead Coplanarity' },
  ];
  for (const st of stations) {
    execute(
      `INSERT INTO stations (id, line_id, code, name, station_type, status, cycle_time_sec, aoi_pass_pct, xray_pass_pct, visual_pass_pct, defect_count, top_defect_mode, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [st.id, st.line, st.code, st.name, st.type, st.status, st.ct, st.aoi, st.xray, st.vis, st.def, st.mode]
    );
  }

  const workOrders = [
    { id: 'wo-1', num: 'WO-2026-8801', proj: 'proj-1', line: 'line-aus-1', site: 'site-aus', pn: 'FCU-900-ASSY', plan: 500, comp: 438, scrap: 4, status: 'In Progress', due: '2026-12-23' },
    { id: 'wo-2', num: 'WO-2026-8802', proj: 'proj-3', line: 'line-gdl-1', site: 'site-gdl', pn: 'SIC-800-INV', plan: 1000, comp: 690, scrap: 24, status: 'In Progress', due: '2026-12-22' },
    { id: 'wo-3', num: 'WO-2026-8803', proj: 'proj-4', line: 'line-pen-1', site: 'site-pen', pn: 'MIMO-64-TRX', plan: 1200, comp: 1200, scrap: 6, status: 'Completed', due: '2026-12-21' },
    { id: 'wo-4', num: 'WO-2026-8804', proj: 'proj-2', line: 'line-str-1', site: 'site-str', pn: 'ENDO-WRIST-R4', plan: 300, comp: 245, scrap: 3, status: 'Hold', due: '2026-12-26' },
  ];
  for (const wo of workOrders) {
    execute(
      `INSERT INTO work_orders (id, wo_number, project_id, line_id, site_id, part_number, planned_qty, completed_qty, scrap_qty, status, due_date, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [wo.id, wo.num, wo.proj, wo.line, wo.site, wo.pn, wo.plan, wo.comp, wo.scrap, wo.status, wo.due]
    );
  }

  // 11. Quality: Compliance Docs, NCRs, CAPAs, Audits, SPC
  const compDocs = [
    { id: 'cd-1', num: 'CERT-AS9100-AUS', title: 'AS9100D Aerospace Quality Management', std: 'AS9100', site: 'site-aus', ver: 'Rev 4.0', status: 'Approved', exp: '2028-05-14', owner: 'Mei-Ling Tan' },
    { id: 'cd-2', num: 'CERT-IATF-GDL', title: 'IATF 16949 Automotive QMS Certificate', std: 'IATF 16949', site: 'site-gdl', ver: 'Rev 3.2', status: 'Approved', exp: '2027-11-30', owner: 'Mei-Ling Tan' },
    { id: 'cd-3', num: 'CERT-FDA-STR', title: 'FDA 21 CFR Part 820 & ISO 13485', std: 'FDA / ISO 13485', site: 'site-str', ver: 'Rev 2.1', status: 'Expiring Soon', exp: '2027-01-31', owner: 'Mei-Ling Tan' },
    { id: 'cd-4', num: 'CERT-NADCAP-AUS', title: 'NADCAP Electronics Soldering Accreditation', std: 'NADCAP', site: 'site-aus', ver: 'Rev 5.0', status: 'Approved', exp: '2027-09-20', owner: 'Mei-Ling Tan' },
    { id: 'cd-5', num: 'CERT-IRIS-PEN', title: 'IRIS / ISO 9001 Semiconductor Assembly', std: 'IRIS / ISO 9001', site: 'site-pen', ver: 'Rev 6.1', status: 'Approved', exp: '2028-03-10', owner: 'Mei-Ling Tan' },
  ];
  for (const cd of compDocs) {
    execute(
      `INSERT INTO compliance_documents (id, doc_number, title, standard, site_id, version, status, expiry_date, owner_name, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [cd.id, cd.num, cd.title, cd.std, cd.site, cd.ver, cd.status, cd.exp, cd.owner]
    );
  }

  const ncrs = [
    {
      id: 'ncr-1', num: 'NCR-2026-019', title: 'SiC Module Solder Voiding Exceeding 15% Limit', site: 'site-gdl', proj: 'proj-3', line: 'line-gdl-1',
      sev: 'Critical', status: 'RCA', mode: 'Solder Void >15%', qty: 28,
      cont: '100% X-Ray containment on Lot GDL-8802; quarantined 28 assemblies.',
      why: '1. Voiding at DBC substrate -> 2. Outgassing during reflow -> 3. Vacuum dwell profile too short -> 4. Profile not updated after paste vendor lot change.',
      fish: 'Process / Material', owner: 'Mei-Ling Tan', dt: '2026-12-19'
    },
    {
      id: 'ncr-2', num: 'NCR-2026-021', title: 'CNC Housing Bore Diameter Out-of-Tolerance (+0.04mm)', site: 'site-str', proj: 'proj-2', line: 'line-str-1',
      sev: 'Major', status: 'Containment', mode: 'Dimensional Drift', qty: 14,
      cont: 'Incoming CMM 100% screening on Precision Enclosures Lot PE-441.',
      why: 'Supplier fixture wear on CNC Spindle #3.',
      fish: 'Supplier / Tooling', owner: 'Dr. Liam Chen', dt: '2026-12-20'
    },
    {
      id: 'ncr-3', num: 'NCR-2026-015', title: '0402 Resistor Tombstoning on Reflow Zone 2', site: 'site-aus', proj: 'proj-1', line: 'line-aus-1',
      sev: 'Minor', status: 'Closed', mode: 'Tombstone 0402', qty: 6,
      cont: 'Reworked 6 boards per IPC-7711; verified AOI.',
      why: 'Uneven thermal relief pad wetting due to stencil aperture misalignment.',
      fish: 'Machine', owner: 'Carlos Mendoza', dt: '2026-12-10'
    },
  ];
  for (const n of ncrs) {
    execute(
      `INSERT INTO ncrs (id, ncr_number, title, site_id, project_id, line_id, severity, status, defect_mode, qty_affected, containment_action, root_cause_5why, fishbone_category, owner_name, created_at, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [n.id, n.num, n.title, n.site, n.proj, n.line, n.sev, n.status, n.mode, n.qty, n.cont, n.why, n.fish, n.owner, n.dt]
    );
  }

  const capas = [
    { id: 'capa-1', num: 'CAPA-2026-008', ncr: 'ncr-1', title: 'Vacuum Reflow Profile Standardization & Paste CoA Check', site: 'site-gdl', owner: 'Mei-Ling Tan', status: 'Action Plan', d8: 'D5 - Permanent Corrective Actions', due: '2026-12-29', eff: 0 },
    { id: 'capa-2', num: 'CAPA-2026-009', ncr: 'ncr-2', title: 'Supplier CMM Gage R&R & Tooling Replacement Mandate', site: 'site-str', owner: 'David Okafor', status: 'Open', d8: 'D3 - Interim Containment', due: '2027-01-05', eff: 0 },
    { id: 'capa-3', num: 'CAPA-2026-005', ncr: 'ncr-3', title: 'Stencil Fiducial Auto-Offset Calibration', site: 'site-aus', owner: 'Carlos Mendoza', status: 'Closed', d8: 'D8 - Closure & Recognition', due: '2026-12-15', eff: 1 },
  ];
  for (const c of capas) {
    execute(
      `INSERT INTO capas (id, capa_number, ncr_id, title, site_id, owner_name, status, eight_d_stage, due_date, effectiveness_verified, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [c.id, c.num, c.ncr, c.title, c.site, c.owner, c.status, c.d8, c.due, c.eff]
    );
  }

  const audits = [
    { id: 'aud-1', code: 'AUD-2026-11', title: 'AeroDyne Customer Source Inspection', std: 'AS9100D', site: 'site-aus', type: 'Customer', dt: '2026-12-28', status: 'Scheduled', find: 0, lead: 'Mei-Ling Tan' },
    { id: 'aud-2', code: 'AUD-2026-09', title: 'Guadalajara IATF Internal Process Audit', std: 'IATF 16949', site: 'site-gdl', type: 'Internal', dt: '2026-12-14', status: 'Findings Open', find: 2, lead: 'Mei-Ling Tan' },
    { id: 'aud-3', code: 'CAL-2026-44', title: 'Koh Young AOI & X-Ray Calibration', std: 'ISO 17025', site: 'site-aus', type: 'Calibration', dt: '2026-12-18', status: 'Closed', find: 0, lead: 'Victor Krum' },
    { id: 'aud-4', code: 'GRR-2026-12', title: 'CMM Bore Gage R&R Study (12.4% GRR)', std: 'AIAG MSA', site: 'site-str', type: 'Gage R&R', dt: '2026-12-20', status: 'Findings Open', find: 1, lead: 'Dr. Liam Chen' },
  ];
  for (const a of audits) {
    execute(
      `INSERT INTO audits (id, audit_code, title, standard, site_id, audit_type, scheduled_date, status, findings_count, lead_auditor, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [a.id, a.code, a.title, a.std, a.site, a.type, a.dt, a.status, a.find, a.lead]
    );
  }

  // SPC Metrics series for line-aus-1 & line-gdl-1
  const spcPoints = [
    { id: 'spc-1', site: 'site-aus', line: 'line-aus-1', param: 'Solder Paste Height (um)', time: '08:00', val: 121.2, ucl: 135, lcl: 105, nom: 120, cpk: 1.62, ooc: 0 },
    { id: 'spc-2', site: 'site-aus', line: 'line-aus-1', param: 'Solder Paste Height (um)', time: '09:00', val: 122.8, ucl: 135, lcl: 105, nom: 120, cpk: 1.58, ooc: 0 },
    { id: 'spc-3', site: 'site-aus', line: 'line-aus-1', param: 'Solder Paste Height (um)', time: '10:00', val: 119.4, ucl: 135, lcl: 105, nom: 120, cpk: 1.65, ooc: 0 },
    { id: 'spc-4', site: 'site-aus', line: 'line-aus-1', param: 'Solder Paste Height (um)', time: '11:00', val: 124.5, ucl: 135, lcl: 105, nom: 120, cpk: 1.54, ooc: 0 },
    { id: 'spc-5', site: 'site-gdl', line: 'line-gdl-1', param: 'SiC Void Area (%)', time: '12:00', val: 11.4, ucl: 15.0, lcl: 0.0, nom: 6.0, cpk: 1.12, ooc: 0 },
    { id: 'spc-6', site: 'site-gdl', line: 'line-gdl-1', param: 'SiC Void Area (%)', time: '13:00', val: 16.8, ucl: 15.0, lcl: 0.0, nom: 6.0, cpk: 0.89, ooc: 1 },
    { id: 'spc-7', site: 'site-gdl', line: 'line-gdl-1', param: 'SiC Void Area (%)', time: '14:00', val: 12.1, ucl: 15.0, lcl: 0.0, nom: 6.0, cpk: 1.18, ooc: 0 },
  ];
  for (const s of spcPoints) {
    execute(
      `INSERT INTO spc_metrics (id, site_id, line_id, parameter_name, sample_time, measured_value, ucl, lcl, nominal, cpk, out_of_control, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [s.id, s.site, s.line, s.param, s.time, s.val, s.ucl, s.lcl, s.nom, s.cpk, s.ooc]
    );
  }

  // 12. Supply Chain: POs, Inventory, Shipments, Forecasts
  const pos = [
    { id: 'po-1', num: 'PO-2026-4410', sup: 'sup-inf', site: 'site-gdl', proj: 'proj-3', pn: 'INF-FS03MR12A6MA1', desc: '1200V CoolSiC MOSFET Module', qty: 1500, tot: 187500, status: 'Delayed', eta: '2026-12-29', insp: 'Pending' },
    { id: 'po-2', num: 'PO-2026-4415', sup: 'sup-mur', site: 'site-aus', proj: 'proj-1', pn: 'MUR-GRM31CR71H106K', desc: '10uF 50V X7R MLCC Reel', qty: 25000, tot: 14200, status: 'In Transit', eta: '2026-12-23', insp: 'Pending' },
    { id: 'po-3', num: 'PO-2026-4418', sup: 'sup-fox', site: 'site-str', proj: 'proj-2', pn: 'ENC-WRIST-TI64', desc: 'Titanium CNC Wrist Housing', qty: 400, tot: 64000, status: 'Incoming Inspection', eta: '2026-12-21', insp: 'Hold - NCR' },
    { id: 'po-4', num: 'PO-2026-4422', sup: 'sup-tdk', site: 'site-pen', proj: 'proj-4', pn: 'TDK-RF-BALUN-5G', desc: 'mmWave Ceramic Balun', qty: 10000, tot: 28000, status: 'Received', eta: '2026-12-20', insp: 'Passed' },
  ];
  for (const p of pos) {
    execute(
      `INSERT INTO purchase_orders (id, po_number, supplier_id, site_id, project_id, part_number, description, qty, total_usd, status, eta_date, inspection_status, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [p.id, p.num, p.sup, p.site, p.proj, p.pn, p.desc, p.qty, p.tot, p.status, p.eta, p.insp]
    );
  }

  const inv = [
    { id: 'inv-1', pn: 'INF-FS03MR12A6MA1', desc: '1200V CoolSiC MOSFET Module', site: 'site-gdl', bin: 'GDL-W2-B04', lot: 'LOT-INF-992', avail: 110, alloc: 420, cons: 0, min: 300, max: 2000, lc: 'Active', alt: 'WOLF-CAB450M12XM3', ltb: null },
    { id: 'inv-2', pn: 'XIL-ZU9EG-2FFVB', desc: 'Zynq UltraScale+ MPSoC FPGA', site: 'site-aus', bin: 'AUS-ESD-A12', lot: 'LOT-XIL-204', avail: 340, alloc: 120, cons: 80, min: 150, max: 600, lc: 'Active', alt: 'XIL-ZU9EG-1FFVB', ltb: null },
    { id: 'inv-3', pn: 'NXP-MPC5744P', desc: '32-bit Automotive Safety MCU', site: 'site-gdl', bin: 'GDL-ESD-C08', lot: 'LOT-NXP-118', avail: 85, alloc: 60, cons: 25, min: 100, max: 500, lc: 'EOL', alt: 'NXP-S32K344', ltb: '2027-03-15' },
    { id: 'inv-4', pn: 'MAX-3232EEAE', desc: 'RS-232 Transceiver Industrial', site: 'site-aus', bin: 'AUS-ESD-B03', lot: 'LOT-ADI-771', avail: 410, alloc: 90, cons: 0, min: 200, max: 1000, lc: 'NRND', alt: 'TI-MAX3232EIDR', ltb: '2027-06-30' },
    { id: 'inv-5', pn: 'TDK-RF-BALUN-5G', desc: 'mmWave Ceramic Balun', site: 'site-pen', bin: 'PEN-SMT-D11', lot: 'LOT-TDK-550', avail: 8400, alloc: 2400, cons: 1200, min: 2000, max: 15000, lc: 'Active', alt: null, ltb: null },
  ];
  for (const i of inv) {
    execute(
      `INSERT INTO inventory_items (id, part_number, description, site_id, location_bin, lot_number, available_qty, allocated_qty, consignment_qty, min_threshold, max_threshold, lifecycle_status, alternate_part, ltb_date, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [i.id, i.pn, i.desc, i.site, i.bin, i.lot, i.avail, i.alloc, i.cons, i.min, i.max, i.lc, i.alt, i.ltb]
    );
  }

  const shipments = [
    { id: 'shp-1', trk: 'DHL-99482011', dir: 'Outbound', car: 'DHL Express', orig: 'Austin Fab (AUS-01)', dest: 'AeroDyne Seattle Hub', cust: 'cust-aero', proj: 'proj-1', status: 'In Transit', custMs: 'Cleared Export', eta: '2026-12-22', exc: null },
    { id: 'shp-2', trk: 'FDX-77410029', dir: 'Inbound', car: 'FedEx Priority', orig: 'Infineon Munich', dest: 'Guadalajara Plant (GDL-02)', cust: null, proj: 'proj-3', status: 'Customs Hold', custMs: 'Harmonized Tariff Review', eta: '2026-12-24', exc: 'Commercial invoice HS code verification pending' },
    { id: 'shp-3', trk: 'UPS-55190233', dir: 'Outbound', car: 'UPS Supply Chain', orig: 'Penang Plant (PEN-03)', dest: 'Apex Telecom Dallas', cust: 'cust-apex', proj: 'proj-4', status: 'Out for Delivery', custMs: 'US Customs Cleared', eta: '2026-12-21', exc: null },
    { id: 'shp-4', trk: 'KUE-33019482', dir: 'Inter-Site', car: 'Kuehne+Nagel', orig: 'Stuttgart (STR-04)', dest: 'Austin Fab (AUS-01)', cust: 'cust-med', proj: 'proj-2', status: 'In Transit', custMs: 'In Bond Air Freight', eta: '2026-12-23', exc: null },
  ];
  for (const s of shipments) {
    execute(
      `INSERT INTO shipments (id, tracking_number, direction, carrier, origin, destination, customer_id, project_id, status, customs_milestone, eta_date, exception_note, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [s.id, s.trk, s.dir, s.car, s.orig, s.dest, s.cust, s.proj, s.status, s.custMs, s.eta, s.exc]
    );
  }

  const forecasts = [
    { id: 'fc-1', cust: 'cust-aero', proj: 'proj-1', per: '2027-Q1', fqty: 1200, mrp: 1250, cap: 1300, acc: 96.4 },
    { id: 'fc-2', cust: 'cust-volt', proj: 'proj-3', per: '2027-Q1', fqty: 3500, mrp: 3100, cap: 2900, acc: 84.2 },
    { id: 'fc-3', cust: 'cust-apex', proj: 'proj-4', per: '2027-Q1', fqty: 5000, mrp: 5000, cap: 5500, acc: 98.1 },
  ];
  for (const f of forecasts) {
    execute(
      `INSERT INTO forecasts (id, customer_id, project_id, period, forecast_qty, mrp_planned_qty, capacity_committed_qty, accuracy_pct, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [f.id, f.cust, f.proj, f.per, f.fqty, f.mrp, f.cap, f.acc]
    );
  }

  // 13. After-Sales Service: RMAs, Repairs, Warranty, Spare Parts, EOL
  const rmas = [
    { id: 'rma-1', num: 'RMA-2026-301', cust: 'cust-aero', proj: 'proj-1', pn: 'FCU-900-ASSY', sn: 'SN-FCU-00419', reason: 'Intermittent ARINC-429 Bus Fault', triage: 'Level 3 Avionics Depot', status: 'In Repair', trk: 'FDX-RMA-8812', dt: '2026-12-14' },
    { id: 'rma-2', num: 'RMA-2026-304', cust: 'cust-volt', proj: 'proj-3', pn: 'SIC-800-INV', sn: 'SN-SIC-01182', reason: 'Gate Driver Undervoltage Trip', triage: 'Failure Analysis Lab', status: 'Received', trk: 'UPS-RMA-9920', dt: '2026-12-18' },
    { id: 'rma-3', num: 'RMA-2026-308', cust: 'cust-aero', proj: 'proj-1', pn: 'FCU-900-ASSY', sn: 'SN-FCU-00502', reason: 'Connector Pin Bent in Transit', triage: 'Standard Mechanical Repair', status: 'Approved', trk: 'DHL-RMA-1104', dt: '2026-12-20' },
  ];
  for (const r of rmas) {
    execute(
      `INSERT INTO rmas (id, rma_number, customer_id, project_id, part_number, serial_number, reason_code, triage_route, status, tracking_number, created_at, is_demo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [r.id, r.num, r.cust, r.proj, r.pn, r.sn, r.reason, r.triage, r.status, r.trk, r.dt]
    );
  }

  execute(
    `INSERT INTO repair_cases (id, case_number, rma_id, site_id, technician, diagnosis, quote_usd, quote_approved, status, final_test_result, outbound_tracking, is_demo)
     VALUES ('rep-1', 'REP-2026-114', 'rma-1', 'site-aus', 'Victor Krum', 'Cold solder joint on U14 transceiver; replaced IC & conformal recoated.', 1450.00, 1, 'Final Test', 'Passed 24h Burn-In', NULL, 1)`
  );
  execute(
    `INSERT INTO repair_cases (id, case_number, rma_id, site_id, technician, diagnosis, quote_usd, quote_approved, status, final_test_result, outbound_tracking, is_demo)
     VALUES ('rep-2', 'REP-2026-118', 'rma-2', 'site-aus', 'Victor Krum', 'Gate driver optocoupler degradation under thermal stress.', 2200.00, 0, 'Quote Pending', NULL, NULL, 1)`
  );

  execute(
    `INSERT INTO warranty_claims (id, claim_number, customer_id, part_number, failure_mode, coverage_status, claim_amount_usd, status, created_at, is_demo)
     VALUES ('wc-1', 'CLM-2026-071', 'cust-aero', 'FCU-900-ASSY', 'ARINC-429 Bus Fault', 'Covered', 1450.00, 'Approved', '2026-12-15', 1)`
  );
  execute(
    `INSERT INTO warranty_claims (id, claim_number, customer_id, part_number, failure_mode, coverage_status, claim_amount_usd, status, created_at, is_demo)
     VALUES ('wc-2', 'CLM-2026-074', 'cust-volt', 'SIC-800-INV', 'Gate Driver Trip', 'Extended', 2200.00, 'Under Review', '2026-12-19', 1)`
  );

  const spares = [
    { id: 'sp-1', pn: 'SP-FCU-CONN-KIT', name: 'MIL-DTL-38999 Connector & Seal Kit', xref: 'AERO-38999-K1', qty: 48, price: 215.00, lt: 3 },
    { id: 'sp-2', pn: 'SP-SIC-GATE-DRV', name: 'Isolated Gate Driver Daughterboard', xref: 'VOLT-GD-800', qty: 19, price: 340.00, lt: 5 },
    { id: 'sp-3', pn: 'SP-ENDO-SEAL-04', name: 'Medical Grade Silicone Wrist Seal Pack', xref: 'MED-SEAL-R4', qty: 120, price: 85.00, lt: 2 },
  ];
  for (const sp of spares) {
    execute(
      `INSERT INTO spare_parts (id, part_number, name, cross_reference, available_qty, unit_price_usd, lead_time_days, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, 1)`,
      [sp.id, sp.pn, sp.name, sp.xref, sp.qty, sp.price, sp.lt]
    );
  }

  execute(
    `INSERT INTO eol_notices (id, notice_number, part_number, description, status, ltb_deadline, replacement_part, storage_program, is_demo)
     VALUES ('eol-1', 'EOL-2026-012', 'NXP-MPC5744P', '32-bit Automotive Safety MCU', 'LTB Active', '2027-03-15', 'NXP-S32K344', 'Nitrogen Dry-Pack 5-Yr Vault', 1)`
  );
  execute(
    `INSERT INTO eol_notices (id, notice_number, part_number, description, status, ltb_deadline, replacement_part, storage_program, is_demo)
     VALUES ('eol-2', 'EOL-2026-015', 'MAX-3232EEAE', 'RS-232 Transceiver Industrial', 'NRND', '2027-06-30', 'TI-MAX3232EIDR', 'Standard ESD Consignment', 1)`
  );

  // 14. Collaboration: Documents, Threads, Notifications, Activity, Connectors
  const docs = [
    { id: 'doc-1', code: 'DWG-FCU900-01', title: 'FCU-900 Mainboard 12-Layer Gerber & Stackup', cat: 'Gerber / Schematic', proj: 'proj-1', rev: 'Rev C.2', status: 'Baseline', auth: 'Dr. Liam Chen', ft: 'Gerber / ODB++', dt: '2026-12-18' },
    { id: 'doc-2', code: 'CAD-ENDO-402', title: 'EndoBot Wrist Actuator 3D STEP Assembly', cat: '3D CAD', proj: 'proj-2', rev: 'Rev 4.1', status: 'In Review', auth: 'Dr. Liam Chen', ft: 'STEP / IGES', dt: '2026-12-20' },
    { id: 'doc-3', code: 'SOP-SMT-VAC-09', title: 'Vacuum Reflow Profile & Voiding Work Instruction', cat: 'Manufacturing Process', proj: 'proj-3', rev: 'Rev 2.0', status: 'Approved', auth: 'Carlos Mendoza', ft: 'PDF', dt: '2026-12-19' },
  ];
  for (const d of docs) {
    execute(
      `INSERT INTO documents (id, doc_code, title, category, project_id, revision, approval_status, author_name, file_type, updated_at, is_demo) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
      [d.id, d.code, d.title, d.cat, d.proj, d.rev, d.status, d.auth, d.ft, d.dt]
    );
  }

  execute(`INSERT INTO threads (id, title, project_id, category, created_by, updated_at, is_demo) VALUES ('thr-1', 'SiC Inverter Voiding Containment & ECO-2026-041 Alignment', 'proj-3', 'Quality & Engineering', 'Mei-Ling Tan', '2026-12-21T13:10:00Z', 1)`);
  execute(`INSERT INTO thread_messages (id, thread_id, author_name, author_role, body, attachment_name, created_at) VALUES ('tm-1', 'thr-1', 'Mei-Ling Tan', 'Quality and Compliance', 'X-Ray inspection on GDL-INV-02 detected 16.8% voiding on Lot GDL-8802. 100% screening active.', 'xray_void_map_lot8802.png', '2026-12-21T11:20:00Z')`);
  execute(`INSERT INTO thread_messages (id, thread_id, author_name, author_role, body, attachment_name, created_at) VALUES ('tm-2', 'thr-1', 'Dr. Liam Chen', 'Engineering', 'Uploaded updated vacuum dwell profile (12s @ 15mbar) and linked ECO-2026-041 for alternate Wolfspeed module qualification.', 'vacuum_profile_v2.pdf', '2026-12-21T13:10:00Z')`);

  execute(`INSERT INTO threads (id, title, project_id, category, created_by, updated_at, is_demo) VALUES ('thr-2', 'AeroDyne FCU-900 PVT & Source Inspection Readiness', 'proj-1', 'Customer Program', 'Sarah Jenkins', '2026-12-21T10:05:00Z', 1)`);
  execute(`INSERT INTO thread_messages (id, thread_id, author_name, author_role, body, attachment_name, created_at) VALUES ('tm-3', 'thr-2', 'Sarah Jenkins', 'Program and Project Management', 'FAI package AS9102 is approved. Source inspection scheduled for Dec 28 at Austin Fab.', 'AS9102_FAI_Signed.pdf', '2026-12-21T10:05:00Z')`);

  const notifs = [
    { id: 'not-1', uid: null, role: 'Quality and Compliance', sev: 'critical', cat: 'SPC / Quality', title: 'Out-of-Control SPC Alert: GDL-INV-02', msg: 'SiC Void Area reached 16.8% (UCL 15.0%) on X-Ray Station ST-XRAY-01.', et: 'ncr', eid: 'ncr-1', read: 0, dt: '2026-12-21T13:05:00Z' },
    { id: 'not-2', uid: null, role: 'Supply Chain and Procurement', sev: 'warning', cat: 'Logistics / Customs', title: 'Customs Hold on PO-2026-4410 (Infineon)', msg: 'FedEx shipment FDX-77410029 held for HS code verification.', et: 'shipment', eid: 'shp-2', read: 0, dt: '2026-12-21T12:30:00Z' },
    { id: 'not-3', uid: null, role: 'Customer', sev: 'info', cat: 'Shipment', title: 'FCU-900 Shipment In Transit', msg: 'DHL-99482011 cleared export and is en route to AeroDyne Seattle Hub.', et: 'shipment', eid: 'shp-1', read: 0, dt: '2026-12-21T11:45:00Z' },
  ];
  for (const n of notifs) {
    execute(
      `INSERT INTO notifications (id, user_id, role_target, severity, category, title, message, entity_type, entity_id, is_read, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [n.id, n.uid, n.role, n.sev, n.cat, n.title, n.msg, n.et, n.eid, n.read, n.dt]
    );
  }

  const connectors = [
    { id: 'conn-erp', type: 'ERP', name: 'SAP S/4HANA Enterprise ERP', url: 'https://erp.nexgile.internal/odata/v4', auth: 'OAuth 2.0 Client Credentials', status: 'Demo Connector', last: '2026-12-21T14:45:00Z', rec: 1420, ret: 0 },
    { id: 'conn-mes', type: 'MES', name: 'FactoryIQ Live MES Edge Bus', url: 'wss://mes-edge.nexgile.internal/telemetry', auth: 'mTLS + API Key', status: 'Connected', last: '2026-12-21T14:49:00Z', rec: 8940, ret: 0 },
    { id: 'conn-plm', type: 'PLM', name: 'Arena / Windchill PLM Sync', url: 'https://plm.nexgile.internal/api/v2', auth: 'Bearer Token', status: 'Demo Connector', last: '2026-12-21T14:30:00Z', rec: 312, ret: 0 },
    { id: 'conn-qms', type: 'QMS', name: 'EtQ Reliance QMS Connector', url: 'https://qms.nexgile.internal/rest/v1', auth: 'OAuth 2.0', status: 'Demo Connector', last: '2026-12-21T14:20:00Z', rec: 194, ret: 0 },
    { id: 'conn-wms', type: 'WMS', name: 'Manhattan WMS Inventory Feed', url: 'https://wms.nexgile.internal/api/stock', auth: 'HMAC-SHA256', status: 'Demo Connector', last: '2026-12-21T14:40:00Z', rec: 2150, ret: 0 },
    { id: 'conn-log', type: 'Logistics', name: 'Project44 / Carrier Tracking API', url: 'https://api.logistics.nexgile.internal/v3', auth: 'API Key', status: 'Demo Connector', last: '2026-12-21T14:35:00Z', rec: 88, ret: 1 },
  ];
  for (const c of connectors) {
    execute(
      `INSERT INTO integration_connectors (id, system_type, name, endpoint_url, auth_mode, status, last_sync_at, records_synced, retry_count) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [c.id, c.type, c.name, c.url, c.auth, c.status, c.last, c.rec, c.ret]
    );
  }

  execute(
    `INSERT INTO sync_logs (id, connector_id, status, records_processed, message, created_at) VALUES ('sl-1', 'conn-mes', 'Success', 124, 'Ingested live line output & AOI/X-Ray yields from AUS-01 & GDL-02', '2026-12-21T14:49:00Z')`
  );
  execute(
    `INSERT INTO sync_logs (id, connector_id, status, records_processed, message, created_at) VALUES ('sl-2', 'conn-log', 'Warning', 12, 'Carrier webhook timeout on DHL batch; retried & succeeded (1 retry)', '2026-12-21T14:35:00Z')`
  );

  execute(
    `INSERT INTO activity_history (id, actor_name, actor_role, action, entity_type, entity_id, details, is_live, created_at) VALUES ('act-1', 'FactoryIQ MES Edge', 'System', 'MES_OUTPUT_SYNC', 'production_line', 'line-aus-1', 'AUS-SMT-01 reported 438/450 units (98.6% yield)', 1, '2026-12-21T14:45:00Z')`
  );
}

if (require.main === module) {
  seedDatabase(true);
  console.log('FactoryIQ database seeded successfully.');
}
