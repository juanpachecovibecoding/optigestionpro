import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Copy,
  Download,
  PackageCheck,
  TrendingUp,
  Users,
} from 'lucide-react';
import { useIronShell } from '../../context/IronShellContext';
import { useOptical } from '../../context/OpticalContext';
import { formatCurrency, formatDiopter } from '../../utils/optics';

export const StatisticsOrderModule: React.FC = () => {
  const {
    workOrders,
    frames,
    accessories,
    accessorySales,
    contactologyRecords,
  } = useOptical();

  const [dateFrom, setDateFrom] = useState<string>('2026-11-01');
  const [dateTo, setDateTo] = useState<string>('2026-12-31');
  const [copiedWhatsApp, setCopiedWhatsApp] = useState<boolean>(false);

  // Filtrar O.T. por rango de fechas
  const filteredOrders = useMemo(() => {
    return workOrders.filter((o) => {
      const day = o.fechaCreacion.slice(0, 10);
      return day >= dateFrom && day <= dateTo;
    });
  }, [workOrders, dateFrom, dateTo]);

  // 1. Graduaciones y Rangos más frecuentes (ranking de dioptrías de ambos ojos OD + OI)
  const prescriptionRanking = useMemo(() => {
    const counts: Record<string, { label: string; count: number; rangeGroup: string }> = {};
    filteredOrders.forEach((o) => {
      [o.graduacion.od, o.graduacion.oi].forEach((eye) => {
        const key = `Esf ${formatDiopter(eye.esferico)} / Cil ${formatDiopter(eye.cilindrico)}`;
        const esf = eye.esferico;
        const rangeGroup =
          esf <= -4.0
            ? 'Miopía Moderada/Alta (≤ -4.00 D)'
            : esf < 0
            ? 'Miopía Leve (-0.25 a -3.75 D)'
            : esf === 0
            ? 'Neutro / Astigmatismo Puro'
            : 'Hipermetropía (+0.25 a +8.00 D)';

        if (!counts[key]) {
          counts[key] = { label: key, count: 0, rangeGroup };
        }
        counts[key].count += 1;
      });
    });
    return Object.values(counts).sort((a, b) => b.count - a.count);
  }, [filteredOrders]);

  // 2. Materiales, Índices y Tratamientos más vendidos
  const materialIndexStats = useMemo(() => {
    const map: Record<string, number> = {};
    const treatmentMap: Record<string, number> = {};

    filteredOrders.forEach((o) => {
      const k = `${o.productoCristal.material} (Índice n=${o.productoCristal.indice.toFixed(2)})`;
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

  // 3. Armazones más vendidos (por marca y material)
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

  // 4. Demografía (Edades y Sexos)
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

  // 5. Sugerencia Automática de Pedido a Proveedores (Cristales de mayor rotación + Armazones y Accesorios con stock bajo <= 5)
  const suggestedOrderItems = useMemo(() => {
    const items: Array<{
      tipo: 'Cristal Stock / Lab' | 'Armazón' | 'Accesorio';
      descripcion: string;
      motivo: string;
      cantidadSugerida: number;
    }> = [];

    // Top graduaciones para stock de lentes terminados
    prescriptionRanking.slice(0, 4).forEach((rx) => {
      items.push({
        tipo: 'Cristal Stock / Lab',
        descripcion: `Cristal Terminado ${rx.label} (Antirreflex / Blue Cut)`,
        motivo: `Alta rotación en período (${rx.count} ojos recetados)`,
        cantidadSugerida: Math.max(2, rx.count * 2),
      });
    });

    // Armazones con stock bajo (<= 4 unidades)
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

    // Accesorios con stock bajo (<= 15 unidades)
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

  const { setFooterActions } = useIronShell();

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
      statusHint: 'Estadísticas Para Hacer Pedido · Botón Excel exporta el pedido sugerido',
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
  const totalRevenueAcc = accessorySales.reduce((acc, s) => acc + s.total, 0);

  return (
    <div className="space-y-6">
      {/* Encabezado y Filtro por Rango de Fechas */}
      <div className="iron-groupbox px-4 py-3 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-[#003366]">
            Estadísticas de Rotación Dióptrica, Materiales, Demografía y Pedido Sugerido
          </h2>
          <p className="text-xs text-slate-600">
            Resumen analítico de Órdenes de Trabajo, Armazones, Accesorios y Contactología para reposición
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5">
            <span className="text-slate-500">Desde:</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="font-mono bg-transparent focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-300 rounded-md px-3 py-1.5">
            <span className="text-slate-500">Hasta:</span>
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
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs text-slate-500">Órdenes de Trabajo (Período)</span>
          <div className="text-2xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
            {filteredOrders.length} O.T.
          </div>
          <span className="text-xs text-teal-700 font-mono">
            Facturación O.T.: {formatCurrency(totalRevenueOT)}
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs text-slate-500">Cristales / Lentes Procesados</span>
          <div className="text-2xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
            {filteredOrders.length * 2} lentes
          </div>
          <span className="text-xs text-slate-500">
            Ranking liderado por {prescriptionRanking[0]?.label || 'N/A'}
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs text-slate-500">Ventas de Accesorios y Líquidos</span>
          <div className="text-2xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
            {formatCurrency(totalRevenueAcc)}
          </div>
          <span className="text-xs text-slate-500">
            {accessorySales.length} operaciones registradas
          </span>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs text-slate-500">Adaptaciones de Contactología</span>
          <div className="text-2xl font-bold font-mono text-slate-900 mt-1 tabular-nums">
            {contactologyRecords.length} fichas
          </div>
          <span className="text-xs text-teal-700">
            Seguimiento clínico activo
          </span>
        </div>
      </div>

      {/* Grilla Analítica 1: Graduaciones más frecuentes + Materiales/Índices/Tratamientos */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 1. Ranking de Graduaciones y Dioptrías */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-bold text-slate-900">
                1. Graduaciones y Rangos Dióptricos Más Frecuentes
              </h3>
            </div>
            <span className="text-xs text-slate-500">Para stock de lentes terminados</span>
          </div>

          <div className="space-y-2.5 text-xs">
            {prescriptionRanking.map((item, idx) => {
              const maxCount = prescriptionRanking[0]?.count || 1;
              const pct = Math.round((item.count / maxCount) * 100);
              return (
                <div key={item.label} className="space-y-1">
                  <div className="flex items-center justify-between font-mono">
                    <span className="font-bold text-slate-900">
                      #{idx + 1} · {item.label}
                    </span>
                    <span className="text-teal-800 font-semibold">
                      {item.count} {item.count === 1 ? 'ojo' : 'ojos'} · {item.rangeGroup}
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-teal-600 rounded-full"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 2. Materiales, Índices y Tratamientos Más Vendidos */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 pb-3">
            <div className="flex items-center gap-2">
              <BarChart3 className="w-4 h-4 text-teal-700" />
              <h3 className="text-sm font-bold text-slate-900">
                2. Materiales, Índices y Tratamientos Más Vendidos
              </h3>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <div className="space-y-2">
              <div className="font-semibold text-slate-700">Por Material e Índice (n)</div>
              {materialIndexStats.materials.map(([label, count]) => (
                <div
                  key={label}
                  className="flex items-center justify-between p-2 rounded bg-slate-50 border border-slate-200"
                >
                  <span className="font-medium text-slate-800">{label}</span>
                  <span className="font-mono font-bold text-teal-800">{count} O.T.</span>
                </div>
              ))}
            </div>

            <div className="space-y-2">
              <div className="font-semibold text-slate-700">Tratamientos Aplicados</div>
              {materialIndexStats.treatments.map(([tr, count]) => (
                <div
                  key={tr}
                  className="flex items-center justify-between p-2 rounded bg-slate-50 border border-slate-200"
                >
                  <span className="font-medium text-slate-800">{tr}</span>
                  <span className="font-mono font-bold text-slate-900">{count} pedidos</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Grilla Analítica 2: Armazones + Demografía Edades/Sexos */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* 3. Armazones más vendidos */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
          <h3 className="text-sm font-bold text-slate-900 border-b border-slate-200 pb-2.5">
            3. Armazones Más Vendidos (Por Marca y Material)
          </h3>
          <div className="divide-y divide-slate-200">
            {frameStats.map((fs) => (
              <div key={fs.marca} className="py-2.5 flex items-center justify-between">
                <div>
                  <span className="font-bold text-slate-900">{fs.marca}</span>
                  <span className="text-slate-500 ml-2">Material: {fs.material}</span>
                </div>
                <span className="font-mono font-bold text-teal-800">
                  {fs.count} {fs.count === 1 ? 'unidad' : 'unidades'}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Edades y Sexos (Demografía de Pacientes) */}
        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
          <div className="flex items-center gap-2 border-b border-slate-200 pb-2.5">
            <Users className="w-4 h-4 text-teal-700" />
            <h3 className="text-sm font-bold text-slate-900">
              4. Distribución Demográfica (Edades y Sexos)
            </h3>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <div className="font-semibold text-slate-700">Segmentos Etarios</div>
              {Object.entries(demographicStats.ageBuckets).map(([bucket, count]) => (
                <div
                  key={bucket}
                  className="flex items-center justify-between p-2 rounded bg-slate-50 border border-slate-200"
                >
                  <span>{bucket}</span>
                  <span className="font-mono font-bold">{count} pac.</span>
                </div>
              ))}
            </div>

            <div className="space-y-1.5">
              <div className="font-semibold text-slate-700">Distribución por Sexo</div>
              {Object.entries(demographicStats.sexCounts).map(([sx, count]) => (
                <div
                  key={sx}
                  className="flex items-center justify-between p-2 rounded bg-slate-50 border border-slate-200"
                >
                  <span>Sexo {sx}</span>
                  <span className="font-mono font-bold">{count} pac.</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* SECCIÓN ESTRELLA: SUGERENCIA AUTOMÁTICA DE PEDIDO A PROVEEDORES */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-6 py-4 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <PackageCheck className="w-5 h-5 text-teal-400" />
            <div>
              <h3 className="text-sm font-bold">
                Sugerencia Automática de Pedido a Proveedores (Cristales, Armazones y Accesorios)
              </h3>
              <p className="text-xs text-slate-400">
                Calculada según los rangos dióptricos más vendidos y alertas de stock crítico
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleCopyWhatsAppOrder}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-teal-600 hover:bg-teal-500 text-white text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Copy className="w-3.5 h-3.5" />
              {copiedWhatsApp ? '✓ Copiado para WhatsApp' : 'Copiar Pedido para WhatsApp'}
            </button>
            <button
              type="button"
              onClick={handleExportSupplierCsv}
              className="flex items-center gap-1.5 px-3.5 py-2 bg-white text-slate-900 hover:bg-slate-100 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar Pedido CSV
            </button>
          </div>
        </div>

        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
              <th className="py-3 px-4">Rubro / Categoría</th>
              <th className="py-3 px-4">Especificación Técnica para el Proveedor</th>
              <th className="py-3 px-4">Justificación (Rotación / Stock)</th>
              <th className="py-3 px-4 text-right">Cantidad Sugerida a Pedir</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {suggestedOrderItems.map((item, idx) => (
              <tr key={idx} className="hover:bg-slate-50">
                <td className="py-3 px-4 font-semibold text-slate-800">{item.tipo}</td>
                <td className="py-3 px-4 font-bold text-slate-900">{item.descripcion}</td>
                <td className="py-3 px-4 text-slate-600">{item.motivo}</td>
                <td className="py-3 px-4 text-right font-mono font-bold text-teal-800">
                  {item.cantidadSugerida} unidades
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
