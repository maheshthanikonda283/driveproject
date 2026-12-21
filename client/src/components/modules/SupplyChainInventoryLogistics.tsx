import React, { useEffect, useState } from 'react';
import { Box, Plus, ShoppingCart, Truck } from 'lucide-react';
import { apiFetch, exportToCsv } from '../../services/api';
import { Badge, DataSourceTag } from '../ui/Badge';
import { Modal } from '../ui/Modal';

interface SupplyChainData {
  suppliers: Array<{ id: string; code: string; name: string; country: string; category: string; lead_time_days: number; otd_pct: number; quality_ppm: number; risk_level: string; scorecard_grade: string }>;
  purchaseOrders: Array<{ id: string; po_number: string; supplier_name: string; site_code: string; project_code: string | null; part_number: string; description: string; qty: number; total_usd: number; status: string; eta_date: string; inspection_status: string; is_demo: number }>;
  inventory: Array<{ id: string; part_number: string; description: string; site_code: string; location_bin: string; lot_number: string; available_qty: number; allocated_qty: number; consignment_qty: number; min_threshold: number; max_threshold: number; lifecycle_status: string; alternate_part: string | null; ltb_date: string | null; is_demo: number }>;
  shipments: Array<{ id: string; tracking_number: string; direction: string; carrier: string; origin: string; destination: string; customer_name: string | null; project_code: string | null; status: string; customs_milestone: string; eta_date: string; exception_note: string | null; is_demo: number }>;
  forecasts: Array<{ id: string; customer_name: string; project_code: string; period: string; forecast_qty: number; mrp_planned_qty: number; capacity_committed_qty: number; accuracy_pct: number }>;
}

export const SupplyChainInventoryLogistics: React.FC<{ mode: 'supply_chain' | 'inventory' | 'logistics' }> = ({ mode }) => {
  const [data, setData] = useState<SupplyChainData | null>(null);
  const [poModal, setPoModal] = useState(false);
  const [lookups, setLookups] = useState<{ suppliers: Array<{ id: string; name: string }>; sites: Array<{ id: string; code: string }> }>({ suppliers: [], sites: [] });
  const [poForm, setPoForm] = useState({ supplier_id: '', site_id: '', part_number: '', description: '', qty: 500, total_usd: 25000, eta_date: '2027-01-15' });

  const load = () => {
    apiFetch<SupplyChainData>('/api/supply-chain/overview').then(setData);
  };

  useEffect(() => {
    load();
    apiFetch<typeof lookups>('/api/master/lookups').then(setLookups);
  }, [mode]);

  const handleCreatePo = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/api/supply-chain/purchase-orders', { method: 'POST', body: JSON.stringify(poForm) });
    setPoModal(false);
    load();
  };

  const adjustInventory = async (id: string, delta: number) => {
    await apiFetch(`/api/supply-chain/inventory/${id}/adjust`, { method: 'PATCH', body: JSON.stringify({ delta }) });
    load();
  };

  const clearCustoms = async (id: string) => {
    await apiFetch(`/api/supply-chain/shipments/${id}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'In Transit', customs_milestone: 'Customs Cleared', exception_note: null }),
    });
    load();
  };

  if (!data) return <div className="p-6 text-xs text-slate-500">Loading Supply Chain & Logistics data...</div>;

  if (mode === 'inventory') {
    return (
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
              <Box className="h-5 w-5 text-blue-600" />
              Inventory, Consignment & Obsolescence (WMS)
            </h2>
            <p className="text-xs text-slate-500">Bin-level stock, min/max thresholds, Active/NRND/EOL lifecycle, alternates & LTB planning.</p>
          </div>
          <button
            onClick={() => exportToCsv('factoryiq_inventory.csv', data.inventory as unknown as Record<string, unknown>[])}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Export Inventory CSV
          </button>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 uppercase text-slate-500">
                <tr>
                  <th className="px-4 py-3">Part / Lot</th>
                  <th className="px-4 py-3">Site & Bin</th>
                  <th className="px-4 py-3">Avail / Alloc / Consign</th>
                  <th className="px-4 py-3">Min / Max</th>
                  <th className="px-4 py-3">Lifecycle</th>
                  <th className="px-4 py-3">Alternate / LTB</th>
                  <th className="px-4 py-3">Data</th>
                  <th className="px-4 py-3 text-right">Quick Adjust</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.inventory.map((i) => {
                  const low = i.available_qty < i.min_threshold;
                  return (
                    <tr key={i.id}>
                      <td className="px-4 py-3">
                        <div className="font-mono font-semibold text-slate-900">{i.part_number}</div>
                        <div className="text-slate-500">{i.description} • {i.lot_number}</div>
                      </td>
                      <td className="px-4 py-3">{i.site_code} • <span className="font-mono">{i.location_bin}</span></td>
                      <td className="px-4 py-3">
                        <span className={low ? 'font-bold text-rose-600' : 'font-semibold text-emerald-700'}>{i.available_qty}</span>
                        {' / '}{i.allocated_qty}{' / '}{i.consignment_qty}
                      </td>
                      <td className="px-4 py-3 text-slate-600">{i.min_threshold} / {i.max_threshold}</td>
                      <td className="px-4 py-3"><Badge label={i.lifecycle_status} dot /></td>
                      <td className="px-4 py-3 text-slate-600">
                        <div>{i.alternate_part || '—'}</div>
                        {i.ltb_date && <div className="text-[10px] text-rose-600">LTB: {i.ltb_date}</div>}
                      </td>
                      <td className="px-4 py-3"><DataSourceTag isDemo={i.is_demo} /></td>
                      <td className="px-4 py-3 text-right space-x-1">
                        <button onClick={() => adjustInventory(i.id, 50)} className="rounded bg-slate-100 px-2 py-1 font-semibold hover:bg-slate-200 cursor-pointer">+50</button>
                        <button onClick={() => adjustInventory(i.id, -25)} className="rounded bg-slate-100 px-2 py-1 font-semibold hover:bg-slate-200 cursor-pointer">-25</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (mode === 'logistics') {
    return (
      <div className="space-y-5">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <Truck className="h-5 w-5 text-blue-600" />
            Global Logistics & Shipment Tracking
          </h2>
          <p className="text-xs text-slate-500">Inbound/outbound freight, customs milestones, exception alerts & delivery ETAs.</p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {data.shipments.map((s) => (
            <div key={s.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
              <div className="flex items-start justify-between">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-slate-900 text-sm">{s.tracking_number}</span>
                    <Badge label={s.direction} tone="blue" />
                    <DataSourceTag isDemo={s.is_demo} />
                  </div>
                  <p className="mt-1 text-xs text-slate-600">{s.carrier} • {s.origin} → {s.destination}</p>
                </div>
                <Badge label={s.status} dot />
              </div>
              <div className="mt-3 flex items-center justify-between text-xs border-t border-slate-100 pt-2.5">
                <span className="text-slate-500">Customs: <strong className="text-slate-800">{s.customs_milestone}</strong></span>
                <span className="text-slate-500">ETA: <strong className="text-slate-800">{s.eta_date}</strong></span>
              </div>
              {s.exception_note && (
                <div className="mt-2.5 flex items-center justify-between rounded-lg bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700">
                  <span>{s.exception_note}</span>
                  <button
                    onClick={() => clearCustoms(s.id)}
                    className="ml-2 shrink-0 rounded bg-rose-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500 cursor-pointer"
                  >
                    Resolve Hold
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // Default: supply_chain
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
            <ShoppingCart className="h-5 w-5 text-blue-600" />
            Supply Chain, Procurement & MRP
          </h2>
          <p className="text-xs text-slate-500">Purchase orders, global supplier scorecards, incoming inspection & customer forecasts.</p>
        </div>
        <button
          onClick={() => setPoModal(true)}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F2942] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#173a5e] cursor-pointer"
        >
          <Plus className="h-3.5 w-3.5" /> Issue Purchase Order
        </button>
      </div>

      {/* Supplier Scorecards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {data.suppliers.map((sup) => (
          <div key={sup.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900">{sup.name}</span>
              <span className="rounded bg-blue-50 px-2 py-0.5 text-xs font-bold text-blue-700">Grade {sup.scorecard_grade}</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-0.5">{sup.country} • {sup.category}</p>
            <div className="mt-3 grid grid-cols-3 gap-1 text-center border-t border-slate-100 pt-2.5 text-xs">
              <div><div className="text-[10px] text-slate-400">OTD</div><div className="font-bold">{sup.otd_pct}%</div></div>
              <div><div className="text-[10px] text-slate-400">PPM</div><div className="font-bold">{sup.quality_ppm}</div></div>
              <div><div className="text-[10px] text-slate-400">Lead</div><div className="font-bold">{sup.lead_time_days}d</div></div>
            </div>
          </div>
        ))}
      </div>

      {/* Purchase Orders */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3">
          <h3 className="text-sm font-semibold text-slate-900">Purchase Orders & Incoming Inspection</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">PO #</th>
                <th className="px-4 py-2.5">Supplier</th>
                <th className="px-4 py-2.5">Part</th>
                <th className="px-4 py-2.5">Qty / Value</th>
                <th className="px-4 py-2.5">Status</th>
                <th className="px-4 py-2.5">Inspection</th>
                <th className="px-4 py-2.5">ETA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.purchaseOrders.map((po) => (
                <tr key={po.id}>
                  <td className="px-4 py-3 font-semibold text-slate-900">{po.po_number}</td>
                  <td className="px-4 py-3">{po.supplier_name}</td>
                  <td className="px-4 py-3 font-mono">{po.part_number}</td>
                  <td className="px-4 py-3">{po.qty.toLocaleString()} (${po.total_usd.toLocaleString()})</td>
                  <td className="px-4 py-3"><Badge label={po.status} dot /></td>
                  <td className="px-4 py-3"><Badge label={po.inspection_status} /></td>
                  <td className="px-4 py-3 text-slate-600">{po.eta_date}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Customer Forecasts & MRP */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-xs overflow-hidden">
        <div className="border-b border-slate-200 px-5 py-3">
          <h3 className="text-sm font-semibold text-slate-900">Customer Forecasts, MRP Output & Capacity Commitments</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 uppercase text-slate-500">
              <tr>
                <th className="px-4 py-2.5">Period</th>
                <th className="px-4 py-2.5">Customer / Project</th>
                <th className="px-4 py-2.5">Forecast Qty</th>
                <th className="px-4 py-2.5">MRP Planned</th>
                <th className="px-4 py-2.5">Committed Capacity</th>
                <th className="px-4 py-2.5">Accuracy</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.forecasts.map((f) => (
                <tr key={f.id}>
                  <td className="px-4 py-3 font-semibold">{f.period}</td>
                  <td className="px-4 py-3">{f.customer_name} • <span className="text-blue-700 font-medium">{f.project_code}</span></td>
                  <td className="px-4 py-3">{f.forecast_qty.toLocaleString()}</td>
                  <td className="px-4 py-3">{f.mrp_planned_qty.toLocaleString()}</td>
                  <td className="px-4 py-3 font-semibold">{f.capacity_committed_qty.toLocaleString()}</td>
                  <td className="px-4 py-3"><Badge label={`${f.accuracy_pct}%`} tone={f.accuracy_pct >= 95 ? 'green' : 'amber'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={poModal} onClose={() => setPoModal(false)} title="Issue New Purchase Order">
        <form onSubmit={handleCreatePo} className="space-y-3 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Supplier</label>
              <select required value={poForm.supplier_id} onChange={(e) => setPoForm({ ...poForm, supplier_id: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2 py-2">
                <option value="">Select...</option>
                {lookups.suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Destination Site</label>
              <select required value={poForm.site_id} onChange={(e) => setPoForm({ ...poForm, site_id: e.target.value })} className="w-full rounded-lg border border-slate-300 px-2 py-2">
                <option value="">Select...</option>
                {lookups.sites.map((s) => <option key={s.id} value={s.id}>{s.code}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Part Number</label>
            <input required value={poForm.part_number} onChange={(e) => setPoForm({ ...poForm, part_number: e.target.value })} placeholder="INF-FS03MR12A6MA1" className="w-full rounded-lg border border-slate-300 px-3 py-2" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Quantity</label>
              <input type="number" required value={poForm.qty} onChange={(e) => setPoForm({ ...poForm, qty: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Total (USD)</label>
              <input type="number" required value={poForm.total_usd} onChange={(e) => setPoForm({ ...poForm, total_usd: Number(e.target.value) })} className="w-full rounded-lg border border-slate-300 px-3 py-2" />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setPoModal(false)} className="rounded-lg border border-slate-200 px-4 py-2">Cancel</button>
            <button type="submit" className="rounded-lg bg-[#0F2942] px-4 py-2 font-semibold text-white">Issue PO</button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
