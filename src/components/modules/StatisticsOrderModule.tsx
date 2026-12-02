import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Copy,
  Download,
  PackageCheck,
  TrendingUp,
  UserCheck,
  Users,
} from 'lucide-react';
import { useIronShell } from '../../context/IronShellContext';
import { useOptical } from '../../context/OpticalContext';
import { formatCurrency, formatDiopter } from '../../utils/optics';

export const StatisticsOrderModule: React.FC = () => {
  const {
    sellers,
    insurances,
    workOrders,
    frames,
    accessories,
    accessorySales,
    contactologyRecords,
  } = useOptical();

  const { setFooterActions } = useIronShell();

  const [dateFrom, setDateFrom] = useState<string>('2026-11-01');
  const [dateTo, setDateTo] = useState<string>('2026-12-31');
  const [sellerFilter, setSellerFilter] = useState<string>('ALL');
  const [osFilter, setOsFilter] = useState<string>('ALL');
  const [copiedWhatsApp, setCopiedWhatsApp] = useState<boolean>(false);

  // Filtrar O.T. por rango de fechas, vendedor y Obra Social (Punto 1)
  const filteredOrders = useMemo(() => {
    return workOrders.filter((o) => {
      const day = o.fechaCreacion.slice(0, 10);
      if (day < dateFrom || day > dateTo) return false;
      if (sellerFilter !== 'ALL' && o.vendedor?.sellerId !== sellerFilter) return false;
      if (osFilter !== 'ALL' && o.obraSocial.nombreOS !== osFilter) return false;
      return true;
    });
  }, [workOrders, dateFrom, dateTo, sellerFilter, osFilter]);

  const filteredAccSales = useMemo(() => {
    return accessorySales.filter((s) => {
      if (s.fecha < dateFrom || s.fecha > dateTo) return false;
      if (sellerFilter !== 'ALL' && s.vendedor?.sellerId !== sellerFilter) return false;
      if (osFilter !== 'ALL' && (s.obraSocialNombre || 'PARTICULAR') !== osFilter) return false;
      return true;
    });
  }, [accessorySales, dateFrom, dateTo, sellerFilter, osFilter]);

  // Resumen por Vendedor (Punto 1)
  const sellerStats = useMemo(() => {
    const map: Record<
      string,
      {
        numero: string;
        nombre: string;
        otCount: number;
        accCount: number;
        totalFacturado: number;
        porObraSocial: Record<string, number>;
      }
    > = {};

    filteredOrders.forEach((o) => {
      const key = o.vendedor?.sellerId || 'sin-asignar';
      if (!map[key]) {
        map[key] = {
          numero: o.vendedor?.numero || '--',
          nombre: o.vendedor?.nombre || 'Sin asignar',
          otCount: 0,
          accCount: 0,
          totalFacturado: 0,
          porObraSocial: {},
        };
      }
      map[key].otCount += 1;
      map[key].totalFacturado += o.facturacion.total;
      const osName = o.obraSocial.nombreOS || 'PARTICULAR';
      map[key].porObraSocial[osName] = (map[key].porObraSocial[osName] || 0) + 1;
    });

    filteredAccSales.forEach((s) => {
      const key = s.vendedor?.sellerId || 'sin-asignar';
      if (!map[key]) {
        map[key] = {
          numero: s.vendedor?.numero || '--',
          nombre: s.vendedor?.nombre || 'Sin asignar',
          otCount: 0,
          accCount: 0,
          totalFacturado: 0,
          porObraSocial: {},
        };
      }
      map[key].accCount += 1;
      map[key].totalFacturado += s.total;
    });

    return Object.values(map).sort((a, b) => b.totalFacturado - a.totalFacturado);
  }, [filteredOrders, filteredAccSales]);

  // 1. Graduaciones y Rangos más frecuentes
  const prescriptionRanking = useMemo(() => {
    const counts: Record<string, { label: string; count: number; rangeGroup: string }> = {};
    filteredOrders.forEach((o) => {
      [o.graduacion.od, o.graduacion.oi].forEach((eye) => {
        const key = `Esf ${formatDiopter(eye.esferico)} / Cil ${formatDiopter(eye.cilindrico)}`;
        const esf = eye.esferico;
        const rangeGroup =
          esf <= -4.0
            ? 'Miopía Moderada/Alta'
            : esf < 0
            ? 'Miopía Leve'
            : esf === 0
            ? 'Neutro / Astigmatismo'
            : 'Hipermetropía';

        if (!counts[key]) {
          counts[key] = { label: key, count: 0, rangeGroup };
        }
        counts[key].count += 1;
      });
    });
    return Object.values(counts).sort((a, b) => b.count - a.count);
  }, [filteredOrders]);

  // 2. Materiales, Índices y Tratamientos
  const materialIndexStats = useMemo(() => {
    const map: Record<string, number> = {};
    const treatmentMap: Record<string, number> = {};

    filteredOrders.forEach((o) => {
      const k = `${o.productoCristal.material} (n=${o.productoCristal.indice.toFixed(2)})`;
      map[k] = (map[k] || 0) + 1;

      o.productoCristal.tratamientosSeleccionados.forEach((tr) => {
        treatmentMap[tr] = (treatmentMap[tr] || 0) + 1;
      });
    });

    return {
      materials: Object.entries(map).sort((a, b) => b[1] - a[1]),
      treatments: Object.entries(treatmentMap).sort((a, b) => b[1] - a[1]),
    };
  }, [filteredOrders]);

  // 3. Armazones más vendidos
  const frameStats = useMemo(() => {
    const map: Record<string, { marca: string; material: string; count: number }> = {};
    filteredOrders.forEach((o) => {
      if (o.productoCristal.esLenteContacto) return;
      const key = `${o.armazon.marca} (${o.armazon.material})`;
      if (!map[key]) {
        map[key] = {
          marca: o.armazon.marca,
          material: o.armazon.material,
          count: 0,
        };
      }
      map[key].count += 1;
    });
    return Object.values(map).sort((a, b) => b.count - a.count);
  }, [filteredOrders]);

  // 4. Demografía
  const demographicStats = useMemo(() => {
    const sexCounts: Record<string, number> = { F: 0, M: 0, X: 0 };
    const ageBuckets: Record<string, number> = {
      'Jóvenes (0 - 25 años)': 0,
      'Adultos (26 - 45 años)': 0,
      'Presbicia (46 - 65 años)': 0,
      'Adultos Mayores (66+ años)': 0,
    };

    filteredOrders.forEach((o) => {
      sexCounts[o.cliente.sexo] = (sexCounts[o.cliente.sexo] || 0) + 1;
      const age = o.cliente.edad;
      if (age <= 25) ageBuckets['Jóvenes (0 - 25 años)']++;
      else if (age <= 45) ageBuckets['Adultos (26 - 45 años)']++;
      else if (age <= 65) ageBuckets['Presbicia (46 - 65 años)']++;
      else ageBuckets['Adultos Mayores (66+ años)']++;
    });

    return { sexCounts, ageBuckets };
  }, [filteredOrders]);

  // 5. Sugerencia Automática de Pedido a Proveedores
  const suggestedOrderItems = useMemo(() => {
    const items: Array<{
      tipo: 'Cristal Stock / Lab' | 'Armazón' | 'Accesorio';
      descripcion: string;
      motivo: string;
      cantidadSugerida: number;
    }> = [];

    prescriptionRanking.slice(0, 4).forEach((rx) => {
      items.push({
        tipo: 'Cristal Stock / Lab',
        descripcion: `Cristal Terminado ${rx.label} (Antirreflex / Blue Cut)`,
        motivo: `Alta rotación en período (${rx.count} ojos recetados)`,
        cantidadSugerida: Math.max(2, rx.count * 2),
      });
    });

    frames
      .filter((f) => f.stock <= 4)
      .forEach((f) => {
        items.push({
          tipo: 'Armazón',
          descripcion: `${f.marca} ${f.modelo} (${f.material} · ${f.codigoBarras})`,
          motivo: `Stock crítico (${f.stock} u. disponibles)`,
          cantidadSugerida: 6 - f.stock,
        });
      });

    accessories
      .filter((a) => a.stock <= 15)
      .forEach((a) => {
        items.push({
          tipo: 'Accesorio',
          descripcion: `${a.nombre} (${a.codigoBarras})`,
          motivo: `Reposición preventiva (Stock actual: ${a.stock} u.)`,
          cantidadSugerida: 20,
        });
      });

    return items;
  }, [prescriptionRanking, frames, accessories]);

  const handleExportSupplierCsv = useCallback(() => {
    const headers = ['Categoria', 'Producto_Solicitado', 'Motivo_Rotacion_Stock', 'Cantidad_A_Pedir'];
    const rows = suggestedOrderItems.map((it) => [
      `"${it.tipo}"`,
      `"${it.descripcion}"`,
      `"${it.motivo}"`,
      it.cantidadSugerida,
    ]);
    const csvContent =
      'data:text/csv;charset=utf-8,\uFEFF' +
      [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const link = document.createElement('a');
    link.setAttribute('href', encodeURI(csvContent));
    link.setAttribute('download', `Pedido_Proveedores_Optica_${dateTo}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }, [suggestedOrderItems, dateTo]);

  useEffect(() => {
    setFooterActions({
      f2Active: false,
      statusHint: 'Estadísticas por Vendedor, Obra Social y Pedido Sugerido · Excel exporta',
      onExcel: handleExportSupplierCsv,
    });
  }, [setFooterActions, handleExportSupplierCsv]);

  const handleCopyWhatsAppOrder = () => {
    const lines = [
      `*PEDIDO DE REPOSICIÓN ÓPTICA (${dateFrom} al ${dateTo})*`,
      '',
      ...suggestedOrderItems.map(
        (it) => `• *[${it.tipo}]* ${it.descripcion} — *Pedir: ${it.cantidadSugerida} u.* (${it.motivo})`
      ),
    ];
    navigator.clipboard?.writeText(lines.join('\n'));
    setCopiedWhatsApp(true);
    setTimeout(() => setCopiedWhatsApp(false), 3000);
  };

  const totalRevenueOT = filteredOrders.reduce((acc, o) => acc + o.facturacion.total, 0);
  const totalRevenueAcc = filteredAccSales.reduce((acc, s) => acc + s.total, 0);

  return (
    <div className="space-y-4">
      {/* Encabezado y Filtros por Fecha, Vendedor y Obra Social */}
      <div className="iron-groupbox px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#003366]">
            Estadísticas por Vendedor, Obra Social, Rotación y Pedido a Proveedores
          </h2>
          <p className="text-xs text-slate-600">
            Audita qué vendió cada vendedor (armazón, cristal, cliente y Obra Social) por fecha y genera pedidos de stock
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <select
            value={sellerFilter}
            onChange={(e) => setSellerFilter(e.target.value)}
            className="iron-input font-semibold"
          >
            <option value="ALL">Todos los Vendedores</option>
            {sellers.map((s) => (
              <option key={s.id} value={s.id}>
                #{s.numero} {s.nombre}
              </option>
            ))}
          </select>

          <select
            value={osFilter}
            onChange={(e) => setOsFilter(e.target.value)}
            className="iron-input font-semibold"
          >
            <option value="ALL">Todas las Obras Sociales</option>
            {insurances.map((ins) => (
              <option key={ins.id} value={ins.nombre}>
                {ins.nombre}
              </option>
            ))}
            <option value="CONSUMIDOR FINAL">Particular</option>
          </select>

          <div className="flex items-center gap-1 bg-white border border-slate-400 rounded-xs px-2 py-1">
            <span className="text-slate-600 font-bold">Desde:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="font-mono bg-transparent focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1 bg-white border border-slate-400 rounded-xs px-2 py-1">
            <span className="text-slate-600 font-bold">Hasta:</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="font-mono bg-transparent focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* KPIs Resumen del Período */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="iron-groupbox p-3">
          <span className="text-xs font-bold text-slate-600">Órdenes de Trabajo (Filtro)</span>
          <div className="text-xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
            {filteredOrders.length} O.T.
          </div>
          <span className="text-xs text-[#003366] font-mono font-bold">
            Total O.T.: {formatCurrency(totalRevenueOT)}
          </span>
        </div>

        <div className="iron-groupbox p-3">
          <span className="text-xs font-bold text-slate-600">Cristales / Lentes Procesados</span>
          <div className="text-xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
            {filteredOrders.length * 2} lentes
          </div>
          <span className="text-xs text-slate-600">
            Top: {prescriptionRanking[0]?.label || 'N/A'}
          </span>
        </div>

        <div className="iron-groupbox p-3">
          <span className="text-xs font-bold text-slate-600">Ventas Rápidas / Accesorios</span>
          <div className="text-xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
            {formatCurrency(totalRevenueAcc)}
          </div>
          <span className="text-xs text-slate-600">
            {filteredAccSales.length} operaciones en período
          </span>
        </div>

        <div className="iron-groupbox p-3">
          <span className="text-xs font-bold text-slate-600">Contactología Activa</span>
          <div className="text-xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
            {contactologyRecords.length} fichas
          </div>
          <span className="text-xs text-emerald-800 font-semibold">Seguimiento clínico</span>
        </div>
      </div>

      {/* BLOQUE NUEVO (PUNTO 1): RENDIMIENTO Y AUDITORÍA POR VENDEDOR Y OBRA SOCIAL */}
      <div className="iron-groupbox overflow-hidden">
        <div className="iron-banner px-4 py-2 flex items-center justify-between text-xs font-bold">
          <span className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-amber-300" />
            VENTAS POR VENDEDOR Y DETALLE POR OBRA SOCIAL (Auditoría rápida de carga)
          </span>
          <span className="font-mono">{filteredOrders.length} O.T. analizadas</span>
        </div>

        <div className="p-3 space-y-3 bg-white">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
            {sellerStats.map((st) => (
              <div key={st.numero + st.nombre} className="p-3 bg-slate-50 border border-slate-300 rounded-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-sm text-[#003366]">
                    #{st.numero} — {st.nombre}
                  </span>
                  <span className="font-mono font-bold text-emerald-800">
                    {formatCurrency(st.totalFacturado)}
                  </span>
                </div>
                <div className="text-slate-600 font-mono text-[11px]">
                  {st.otCount} O.T. · {st.accCount} Ventas Rápidas
                </div>
                <div className="flex flex-wrap gap-1 pt-1">
                  {Object.entries(st.porObraSocial).map(([osName, cnt]) => (
                    <span
                      key={osName}
                      className="px-1.5 py-0.5 bg-white border border-slate-300 rounded-xs font-mono text-[10px]"
                    >
                      {osName}: <strong>{cnt}</strong>
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Tabla detallada para detectar errores de carga por vendedor / obra social / fecha */}
          <div className="iron-grid-surface overflow-x-auto max-h-56">
            <table className="w-full text-left border-collapse text-xs">
              <thead className="sticky top-0 bg-[#cfd5de] border-b border-slate-500 font-bold">
                <tr>
                  <th className="py-1.5 px-2.5">Fecha</th>
                  <th className="py-1.5 px-2.5">Vendedor</th>
                  <th className="py-1.5 px-2.5">Obra Social</th>
                  <th className="py-1.5 px-2.5">Cliente</th>
                  <th className="py-1.5 px-2.5">Armazón</th>
                  <th className="py-1.5 px-2.5">Cristal / Producto</th>
                  <th className="py-1.5 px-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#c3dac3]">
                {filteredOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-[#dcf2dc]">
                    <td className="py-1 px-2.5 font-mono">
                      {new Date(o.fechaCreacion).toLocaleDateString('es-AR')}
                    </td>
                    <td className="py-1 px-2.5 font-bold text-[#003366]">
                      {o.vendedor ? `#${o.vendedor.numero} ${o.vendedor.nombre}` : 'Mostrador'}
                    </td>
                    <td className="py-1 px-2.5 font-bold">{o.obraSocial.nombreOS}</td>
                    <td className="py-1 px-2.5 uppercase">{o.cliente.nombre}</td>
                    <td className="py-1 px-2.5">{o.armazon.marca}</td>
                    <td className="py-1 px-2.5">{o.productoCristal.nombre}</td>
                    <td className="py-1 px-2.5 text-right font-mono font-bold">
                      {formatCurrency(o.facturacion.total)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Grilla Analítica: Graduaciones + Materiales/Índices */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 bg-white border border-slate-300 rounded-xs p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 pb-2">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#003366]" />
              <h3 className="text-sm font-bold text-slate-900">
                1. Graduaciones Más Frecuentes
              </h3>
            </div>
            <span className="text-xs text-slate-500">Para stock de lentes</span>
          </div>

          <div className="space-y-2 text-xs">
            {prescriptionRanking.map((item, idx) => {
              const maxCount = prescriptionRanking[0]?.count || 1;
              const pct = Math.round((item.count / maxCount) * 100);
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between font-mono">
                    <span className="font-bold text-slate-900">
                      #{idx + 1} · {item.label}
                    </span>
                    <span className="text-[#003366] font-semibold">
                      {item.count} ojos · {item.rangeGroup}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-[#003366]" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-300 rounded-xs p-4 space-y-3">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <BarChart3 className="w-4 h-4 text-[#003366]" />
            <h3 className="text-sm font-bold text-slate-900">
              2. Materiales, Índices y Tratamientos Más Vendidos
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-700">Material e Índice (n)</div>
              {materialIndexStats.materials.map(([label, count]) => (
                <div
                  key={label}
                  className="flex items-center justify-between p-2 bg-slate-50 border border-slate-200"
                >
                  <span className="font-medium text-slate-800">{label}</span>
                  <span className="font-mono font-bold text-[#003366]">{count} O.T.</span>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-slate-700">Tratamientos</div>
              {materialIndexStats.treatments.map(([tr, count]) => (
                <div
                  key={tr}
                  className="flex items-center justify-between p-2 bg-slate-50 border border-slate-200"
                >
                  <span className="font-medium text-slate-800">{tr}</span>
                  <span className="font-mono font-bold text-slate-900">{count} pedidos</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Grilla Armazones + Demografía */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 bg-white border border-slate-300 rounded-xs p-4 space-y-2 text-xs">
          <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2">
            3. Armazones Más Vendidos (Marca y Material)
          </h3>
          <div className="divide-y divide-slate-200">
            {frameStats.map((fs) => (
              <div key={fs.marca} className="py-2 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900">{fs.marca}</span>
                  <span className="text-slate-500 ml-2">({fs.material})</span>
                </div>
                <span className="font-mono font-bold text-[#003366]">
                  {fs.count} u.
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-300 rounded-xs p-4 space-y-2 text-xs">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2">
            <Users className="w-4 h-4 text-[#003366]" />
            <h3 className="text-sm font-bold text-slate-900">
              4. Distribución Demográfica (Edades y Sexos)
            </h3>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              {Object.entries(demographicStats.ageBuckets).map(([bucket, count]) => (
                <div
                  key={bucket}
                  className="flex items-center justify-between p-1.5 bg-slate-50 border border-slate-200"
                >
                  <span>{bucket}</span>
                  <span className="font-mono font-bold">{count} pac.</span>
                </div>
              ))}
            </div>
            <div className="space-y-1">
              {Object.entries(demographicStats.sexCounts).map(([sx, count]) => (
                <div
                  key={sx}
                  className="flex items-center justify-between p-1.5 bg-slate-50 border border-slate-200"
                >
                  <span>Sexo {sx}</span>
                  <span className="font-mono font-bold">{count} pac.</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Sugerencia de Pedido a Proveedores */}
      <div className="bg-white border border-slate-300 rounded-xs overflow-hidden">
        <div className="px-4 py-3 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <PackageCheck className="w-5 h-5 text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold">
                Sugerencia Automática de Pedido a Proveedores
              </h3>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyWhatsAppOrder}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold rounded-xs"
            >
              <Copy className="w-3.5 h-3.5" />
              {copiedWhatsApp ? '✓ Copiado para WhatsApp' : 'Copiar para WhatsApp'}
            </button>
            <button
              type="button"
              onClick={handleExportSupplierCsv}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white text-slate-900 hover:bg-slate-100 text-xs font-semibold rounded-xs"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar Pedido CSV
            </button>
          </div>
        </div>

        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-100 border-b border-slate-300 text-slate-700">
              <th className="py-2 px-3">Rubro</th>
              <th className="py-2 px-3">Especificación Técnica</th>
              <th className="py-2 px-3">Justificación</th>
              <th className="py-2 px-3 text-right">Cantidad Sugerida</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {suggestedOrderItems.map((item, idx) => (
              <tr key={idx} className="hover:bg-slate-50">
                <td className="py-2 px-3 font-semibold">{item.tipo}</td>
                <td className="py-2 px-3 font-bold">{item.descripcion}</td>
                <td className="py-2 px-3 text-slate-600">{item.motivo}</td>
                <td className="py-2 px-3 text-right font-mono font-bold text-[#003366]">
                  +{item.cantidadSugerida} u.
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
