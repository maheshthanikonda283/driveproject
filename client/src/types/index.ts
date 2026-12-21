export type NavModuleId =
  | 'overview'
  | 'programs'
  | 'engineering'
  | 'production'
  | 'quality'
  | 'supply_chain'
  | 'inventory'
  | 'logistics'
  | 'service'
  | 'collaboration'
  | 'analytics'
  | 'admin';

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  roleId: string;
  roleName: string;
  roleCategory: 'external' | 'internal';
  department: string;
  customerId: string | null;
  supplierId: string | null;
  siteIds: string[];
  permissions: string[];
  avatarInitials: string;
}

export interface Persona {
  id: string;
  name: string;
  email: string;
  department: string;
  avatar_initials: string;
  customer_id: string | null;
  supplier_id: string | null;
  role_id: string;
  role_name: string;
  role_category: 'external' | 'internal';
  role_description: string;
}

export interface LiveEvent {
  id: string;
  type: string;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  isLive: boolean;
  timestamp: string;
  payload?: Record<string, unknown>;
}

export interface NotificationItem {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  category: string;
  title: string;
  message: string;
  is_read: number;
  created_at: string;
}

export interface DashboardSummary {
  role: string;
  projectSummary: { total: number; green: number; yellow: number; red: number };
  projects: Array<{
    id: string;
    code: string;
    name: string;
    health: 'Green' | 'Yellow' | 'Red';
    planned_progress: number;
    actual_progress: number;
    stage_gate: string;
    site_id: string;
    customer_id: string;
    delay_reason?: string | null;
    is_demo: number;
  }>;
  production: {
    totalPlanned: number;
    totalActual: number;
    achievementPct: number;
    avgYield: number;
    avgRework: number;
    lines: Array<{
      id: string;
      code: string;
      name: string;
      site_id: string;
      planned_output: number;
      actual_output: number;
      yield_pct: number;
      rework_pct: number;
      oee_pct: number;
      status: string;
      is_demo: number;
    }>;
  };
  quality: { openNcrs: number; openCapas: number };
  supplyChain: {
    avgSupplierOtd: number;
    availableInventoryUnits: number;
    lowStockItems: number;
    pendingPos: number;
  };
  logistics: { activeShipments: number; customerOtdPct: number };
  service: { openRmas: number; openRepairs: number; warrantyClaims: number };
  notifications: NotificationItem[];
  unreadCount: number;
}
