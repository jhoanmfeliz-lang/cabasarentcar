"use client";

import { useEffect, useState } from "react";
import {
  Car,
  MessageCircle,
  Users,
  Fuel,
  Settings,
  Calculator,
  X,
  Maximize2,
  ChevronLeft,
  ChevronRight,
  Tag,
} from "lucide-react";

const WHATSAPP_NUMBER = "18092533210";
const DIA_MINIMO_RESERVA = 3;
const DIAS_DESCUENTO_SEMANAL = 7;
const PORCENTAJE_DESCUENTO_SEMANAL = 0.1;
export const STORAGE_RESERVAS_PENDIENTES_KEY =
  "cabassa_reservas_pendientes";

function construirEnlaceWhatsapp(numero, mensaje) {
  const telefonoLimpio = String(numero || "").replace(/\D/g, "");
  return `https://wa.me/${telefonoLimpio}?text=${encodeURIComponent(mensaje)}`;
}

function sumarDiasIso(fechaIso, diasSumar) {
  const base = fechaIso
    ? new Date(`${fechaIso}T12:00:00`)
    : new Date(Date.now() + 86400000);
  base.setDate(base.getDate() + Math.max(1, Number(diasSumar) || 3));
  return base.toISOString().split("T")[0];
}

export default function CarCard({
  vehiculo,
  lugarFecha = "",
  diasSeleccionados = DIA_MINIMO_RESERVA,
  fechaInicio = "",
  fechaFin = "",
}) {
  const [dias, setDias] = useState(diasSeleccionados);
  const [vistaPreviaAbierta, setVistaPreviaAbierta] = useState(false);
  const [fotoActiva, setFotoActiva] = useState(0);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    if (diasSeleccionados && diasSeleccionados >= DIA_MINIMO_RESERVA) {
      setDias(diasSeleccionados);
    }
  }, [diasSeleccionados]);

  const {
    id: vehiculoId = "",
    marca = "Vehiculo",
    modelo = "",
    combustible = "Gasolina",
    pasajeros = 5,
    precioDiario = 50,
    imagenUrl = "",
    imagenes = [],
  } = vehiculo || {};

  const anio = vehiculo?.["a\u00f1o"] || vehiculo?.anio || "";
  const categoria =
    vehiculo?.["categor\u00eda"] || vehiculo?.categoria || "Sedan";
  const transmision =
    vehiculo?.["transmisi\u00f3n"] || vehiculo?.transmision || "Automatica";

  const listaFotos =
    Array.isArray(imagenes) && imagenes.length > 0
      ? imagenes.filter(Boolean).slice(0, 2)
      : imagenUrl
      ? [imagenUrl]
      : [];

  const fotoPortada = listaFotos[0] || "";
  const fotoModal = listaFotos[fotoActiva] || fotoPortada;

  const tarifaPorDia = Number(precioDiario) || 50;
  const subtotal = tarifaPorDia * dias;
  const aplicaDescuentoSemanal = dias >= DIAS_DESCUENTO_SEMANAL;
  const montoDescuento = aplicaDescuentoSemanal
    ? Math.round(subtotal * PORCENTAJE_DESCUENTO_SEMANAL)
    : 0;
  const totalEstimado = Math.max(0, subtotal - montoDescuento);

  useEffect(() => {
    if (!vistaPreviaAbierta) return;

    const manejarTecla = (e) => {
      if (e.key === "Escape") {
        setVistaPreviaAbierta(false);
      } else if (e.key === "ArrowRight" && listaFotos.length > 1) {
        setFotoActiva((prev) => (prev + 1) % listaFotos.length);
      } else if (e.key === "ArrowLeft" && listaFotos.length > 1) {
        setFotoActiva(
          (prev) => (prev - 1 + listaFotos.length) % listaFotos.length
        );
      }
    };

    window.addEventListener("keydown", manejarTecla);
    return () => window.removeEventListener("keydown", manejarTecla);
  }, [vistaPreviaAbierta, listaFotos.length]);

  const abrirVistaPrevia = () => {
    if (!listaFotos.length) return;
    setFotoActiva(0);
    setVistaPreviaAbierta(true);
  };

  const registrarSolicitudPendiente = () => {
    try {
      const hoy = new Date().toISOString().split("T")[0];
      const desde = fechaInicio || hoy;
      const hasta = fechaFin || sumarDiasIso(desde, dias);

      const actual = JSON.parse(
        localStorage.getItem(STORAGE_RESERVAS_PENDIENTES_KEY) || "[]"
      );
      const listaActual = Array.isArray(actual) ? actual : [];

      const nuevaSolicitud = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        vehiculoId,
        marca,
        modelo,
        dias,
        desde,
        hasta,
        monto: totalEstimado,
        lugarFecha: lugarFecha.trim(),
        creadaEn: new Date().toISOString(),
      };

      localStorage.setItem(
        STORAGE_RESERVAS_PENDIENTES_KEY,
        JSON.stringify([nuevaSolicitud, ...listaActual])
      );
    } catch {
      // Ignorar si localStorage no esta disponible
    }
  };

  const detalleDescuentoWhatsapp = aplicaDescuentoSemanal
    ? `Descuento semanal (10%): -$${montoDescuento} USD (Subtotal: $${subtotal} USD)\n`
    : "";

  const mensajeReserva =
    `Hola Cabassa Rent Car, quiero agendar el siguiente vehiculo:\n\n` +
    `Vehiculo: ${marca} ${modelo} ${anio ? `(${anio})` : ""}\n` +
    `Categoria: ${categoria}\n` +
    `Tiempo solicitado: ${dias} dia(s)\n` +
    `${lugarFecha.trim() ? `Lugar / Fechas: ${lugarFecha.trim()}\n` : ""}` +
    `${detalleDescuentoWhatsapp}` +
    `Monto total estimado: $${totalEstimado} USD ($${tarifaPorDia} USD/dia)\n\n` +
    `Por favor indiquenme los requisitos para continuar con el alquiler y hablar con un representante.`;

  const enlaceWhatsapp = construirEnlaceWhatsapp(
    WHATSAPP_NUMBER,
    mensajeReserva
  );

  const enlaceRepresentante = construirEnlaceWhatsapp(
    WHATSAPP_NUMBER,
    "Hola Cabassa Rent Car, me gustaria hablar con un representante para consultar la disponibilidad de su flota."
  );

  const copiarMensaje = async () => {
    try {
      await navigator.clipboard.writeText(mensajeReserva);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Ignorar si el navegador bloquea el portapapeles
    }
  };

  return (
    <>
      <article className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-neutral-200 bg-white text-neutral-900 transition duration-200 hover:border-orange-500/60 dark:border-neutral-800 dark:bg-[#111111] dark:text-white">
        <div>
          <div
            role={fotoPortada ? "button" : undefined}
            tabIndex={fotoPortada ? 0 : undefined}
            onClick={abrirVistaPrevia}
            onKeyDown={(e) => {
              if (fotoPortada && (e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                abrirVistaPrevia();
              }
            }}
            className={`relative h-52 w-full overflow-hidden bg-neutral-100 dark:bg-[#080808] ${
              fotoPortada ? "cursor-pointer" : ""
            }`}
            title={fotoPortada ? "Clic para ver foto ampliada" : "Sin foto"}
          >
            {fotoPortada ? (
              <>
                <img
                  src={fotoPortada}
                  alt={`${marca} ${modelo}`}
                  className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                />
                <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/70 px-2.5 py-1 text-[10px] font-bold tracking-wider text-white uppercase backdrop-blur">
                  <Maximize2 className="h-3 w-3 text-orange-400" />
                  {listaFotos.length > 1
                    ? `Vista previa (${listaFotos.length} fotos)`
                    : "Vista previa"}
                </span>
              </>
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-neutral-400 dark:text-neutral-600">
                <Car className="h-12 w-12 text-orange-500/60" />
                <span className="text-[11px] font-semibold tracking-wider uppercase">
                  Sin foto
                </span>
              </div>
            )}

            <span className="absolute top-3 right-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-extrabold tracking-wide text-emerald-600 uppercase backdrop-blur dark:text-emerald-400">
              Disponible
            </span>
          </div>

          <div className="p-5">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-lg font-extrabold tracking-wide uppercase">
                {marca} {modelo}
              </h3>
              {anio && (
                <span className="shrink-0 rounded-md border border-neutral-200 bg-neutral-100 px-2.5 py-1 text-xs font-bold text-orange-500 dark:border-neutral-800 dark:bg-[#080808] dark:text-orange-400">
                  {anio}
                </span>
              )}
            </div>

            <p className="mt-1 text-xs font-semibold tracking-wider text-orange-500 uppercase">
              {categoria}
            </p>

            <div className="mt-4 grid grid-cols-3 gap-2 border-t border-neutral-200 pt-4 text-xs text-neutral-600 dark:border-neutral-800/90 dark:text-neutral-300">
              <div className="flex items-center gap-1.5 rounded-lg bg-neutral-100 px-2 py-2 dark:bg-[#080808]">
                <Settings className="h-3.5 w-3.5 shrink-0 text-orange-500" />
                <span className="truncate">{transmision}</span>
              </div>

              <div className="flex items-center gap-1.5 rounded-lg bg-neutral-100 px-2 py-2 dark:bg-[#080808]">
                <Fuel className="h-3.5 w-3.5 shrink-0 text-orange-500" />
                <span className="truncate">{combustible}</span>
              </div>

              <div className="flex items-center gap-1.5 rounded-lg bg-neutral-100 px-2 py-2 dark:bg-[#080808]">
                <Users className="h-3.5 w-3.5 shrink-0 text-orange-500" />
                <span className="truncate">{pasajeros} pas.</span>
              </div>
            </div>

            <div className="mt-4 rounded-xl border border-neutral-200 bg-neutral-50 p-3 dark:border-neutral-800 dark:bg-[#080808]">
              <div className="flex items-center justify-between text-xs font-bold text-neutral-500 dark:text-neutral-400">
                <span className="flex items-center gap-1.5 uppercase">
                  <Calculator className="h-3.5 w-3.5 text-orange-500" />
                  Calcular Alquiler
                </span>
                <span className="font-extrabold text-orange-500">
                  ${tarifaPorDia} USD / dia
                </span>
              </div>

              <div className="mt-2.5 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <label className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">
                    Dias:
                  </label>
                  <select
                    value={dias}
                    onChange={(e) => setDias(Number(e.target.value))}
                    className="rounded-lg border border-neutral-300 bg-white px-2 py-1 text-xs font-bold outline-none dark:border-neutral-700 dark:bg-[#111111]"
                  >
                    {[...Array(28)].map((_, i) => {
                      const numDias = i + DIA_MINIMO_RESERVA;
                      return (
                        <option key={numDias} value={numDias}>
                          {numDias} dias
                        </option>
                      );
                    })}
                  </select>
                </div>

                <div className="text-right">
                  <span className="block text-[10px] text-neutral-400 uppercase">
                    Total Estimado
                  </span>
                  {aplicaDescuentoSemanal && (
                    <span className="mr-1.5 text-[11px] font-semibold text-neutral-400 line-through">
                      ${subtotal}
                    </span>
                  )}
                  <span className="text-sm font-black text-emerald-600 dark:text-emerald-400">
                    ${totalEstimado} USD
                  </span>
                </div>
              </div>

              <div className="mt-2 flex items-center justify-between text-[10px] text-neutral-400">
                <span>Reserva minima: 3 dias</span>
                {aplicaDescuentoSemanal ? (
                  <span className="flex items-center gap-1 font-bold text-emerald-500">
                    <Tag className="h-3 w-3" /> 10% desc. aplicado
                  </span>
                ) : (
                  <span>7+ dias: 10% desc.</span>
                )}
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 pb-5">
          <a
            href={enlaceWhatsapp}
            target="_blank"
            rel="noopener noreferrer"
            onClick={registrarSolicitudPendiente}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-3 text-xs font-extrabold tracking-wider text-black uppercase transition hover:bg-orange-400"
          >
            <MessageCircle className="h-4 w-4" />
            Agendar por WhatsApp (${totalEstimado} USD)
          </a>

          <div className="mt-2 flex items-center justify-between text-[11px] text-neutral-400">
            <span>Numero: +1 809-253-3210</span>
            <button
              type="button"
              onClick={copiarMensaje}
              className="font-bold text-orange-400 hover:underline"
            >
              {copiado ? "Copiado" : "Copiar mensaje"}
            </button>
          </div>
        </div>
      </article>

      {vistaPreviaAbierta && fotoModal && (
        <div
          onClick={() => setVistaPreviaAbierta(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-3xl overflow-hidden rounded-2xl border border-neutral-800 bg-[#111111] text-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-neutral-800 px-5 py-3.5">
              <div>
                <h4 className="text-sm font-extrabold tracking-wider uppercase">
                  {marca} {modelo} {anio ? `(${anio})` : ""}
                </h4>
                <p className="text-[11px] font-semibold text-orange-500 uppercase">
                  {categoria} · ${tarifaPorDia} USD / dia
                  {listaFotos.length > 1
                    ? ` · Foto ${fotoActiva + 1} de ${listaFotos.length}`
                    : ""}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setVistaPreviaAbierta(false)}
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-neutral-800 bg-neutral-900 text-neutral-300 transition hover:border-orange-500 hover:text-white"
                aria-label="Cerrar vista previa"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative flex max-h-[70vh] items-center justify-center bg-black p-3">
              <img
                src={fotoModal}
                alt={`${marca} ${modelo}`}
                className="max-h-[65vh] w-auto max-w-full rounded-xl object-contain"
              />

              {listaFotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setFotoActiva(
                        (prev) =>
                          (prev - 1 + listaFotos.length) % listaFotos.length
                      )
                    }
                    className="absolute left-5 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/75 text-white transition hover:border-orange-500 hover:text-orange-400"
                    aria-label="Foto anterior"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setFotoActiva((prev) => (prev + 1) % listaFotos.length)
                    }
                    className="absolute right-5 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/75 text-white transition hover:border-orange-500 hover:text-orange-400"
                    aria-label="Siguiente foto"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>

            {listaFotos.length > 1 && (
              <div className="flex items-center justify-center gap-2.5 border-t border-neutral-800 bg-[#0d0d0d] px-5 py-2.5">
                {listaFotos.map((foto, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => setFotoActiva(idx)}
                    className={`h-12 w-20 overflow-hidden rounded-lg border transition ${
                      fotoActiva === idx
                        ? "border-orange-500 ring-2 ring-orange-500/40"
                        : "border-neutral-800 opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img
                      src={foto}
                      alt={`Miniatura ${idx + 1}`}
                      className="h-full w-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            <div className="flex flex-col gap-3 border-t border-neutral-800 bg-[#0a0a0a] px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
              <span className="text-xs text-neutral-400">
                Total por {dias} dias:{" "}
                <strong className="text-emerald-400">${totalEstimado} USD</strong>
                {aplicaDescuentoSemanal && (
                  <span className="ml-1.5 text-emerald-400/80">
                    (10% desc.)
                  </span>
                )}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVistaPreviaAbierta(false)}
                  className="rounded-xl border border-neutral-800 bg-neutral-900 px-4 py-2.5 text-xs font-bold text-neutral-300 uppercase transition hover:text-white"
                >
                  Cerrar
                </button>
                <a
                  href={enlaceWhatsapp}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={registrarSolicitudPendiente}
                  className="flex items-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-xs font-extrabold text-black uppercase transition hover:bg-orange-400"
                >
                  <MessageCircle className="h-4 w-4" />
                  Agendar por WhatsApp
                </a>
              </div>
            </div>
          </div>
        </div>
      )}

      <a
        href={enlaceRepresentante}
        target="_blank"
        rel="noopener noreferrer"
        className="fixed right-6 bottom-6 z-40 flex items-center gap-2 rounded-full border border-emerald-500/40 bg-emerald-500 px-4 py-3 text-xs font-extrabold text-black shadow-lg shadow-emerald-500/20 transition hover:scale-105 hover:bg-emerald-400"
        title="Hablar con un representante"
      >
        <MessageCircle className="h-5 w-5 fill-black" />
        <span className="hidden uppercase sm:inline">
          Hablar con Representante
        </span>
      </a>
    </>
  );
}