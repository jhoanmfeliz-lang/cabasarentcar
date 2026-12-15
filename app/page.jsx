"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { getVehiculos } from "../src/services/vehiculos";
import CarCard from "../src/components/CarCard";
import {
  MapPin,
  Calendar,
  Search,
  RotateCcw,
  Plane,
  Building2,
  Store,
  ShieldCheck,
  Menu,
  X,
  Car,
} from "lucide-react";

const LOGO_SRC = "/logocabasaadmin.png";

const LUGARES_ENTREGA = [
  { id: "Aeropuerto", label: "Aeropuerto", icon: Plane },
  { id: "Plaza", label: "Plaza", icon: Building2 },
  { id: "Local", label: "Local", icon: Store },
];

function sumarDiasISO(fechaISO, dias) {
  if (!fechaISO) return "";
  const [y, m, d] = fechaISO.split("-").map(Number);
  const fecha = new Date(Date.UTC(y, m - 1, d + dias));
  return fecha.toISOString().slice(0, 10);
}

function tieneChoqueReserva(reservas = [], desde, hasta) {
  if (!desde || !hasta || hasta < desde || !Array.isArray(reservas)) {
    return false;
  }

  return reservas.some((r) => {
    if (!r?.desde || !r?.hasta) return false;
    const finBloqueado = r.habilDesde
      ? sumarDiasISO(r.habilDesde, -1)
      : sumarDiasISO(r.hasta, 1);
    return desde <= finBloqueado && hasta >= r.desde;
  });
}

function soportaLugarEntrega(vehiculo, lugarSeleccionado) {
  if (!lugarSeleccionado) return true;

  if (
    Array.isArray(vehiculo?.lugaresEntrega) &&
    vehiculo.lugaresEntrega.length > 0
  ) {
    return vehiculo.lugaresEntrega.some(
      (item) => String(item).toLowerCase() === lugarSeleccionado.toLowerCase()
    );
  }

  if (vehiculo?.lugarEntrega) {
    return (
      String(vehiculo.lugarEntrega).toLowerCase() ===
      lugarSeleccionado.toLowerCase()
    );
  }

  return true;
}

export default function HomePage() {
  const [vehiculos, setVehiculos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [menuAbierto, setMenuAbierto] = useState(false);

  const [lugarEntrega, setLugarEntrega] = useState("");
  const [fechaRecogida, setFechaRecogida] = useState("");
  const [fechaLlegada, setFechaLlegada] = useState("");
  const [busquedaAplicada, setBusquedaAplicada] = useState(false);

  const menuRef = useRef(null);

  useEffect(() => {
    if (!menuAbierto) return;
    const handleClickFuera = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setMenuAbierto(false);
      }
    };
    document.addEventListener("mousedown", handleClickFuera);
    return () => document.removeEventListener("mousedown", handleClickFuera);
  }, [menuAbierto]);

  useEffect(() => {
    let activo = true;
    const cargar = async () => {
      try {
        setLoading(true);
        const data = await getVehiculos();
        if (activo) {
          setVehiculos(Array.isArray(data) ? data : []);
        }
      } catch (error) {
        console.error("Error al cargar catálogo:", error);
      } finally {
        if (activo) setLoading(false);
      }
    };
    cargar();
    return () => {
      activo = false;
    };
  }, []);

  const vehiculosFiltrados = useMemo(() => {
    return vehiculos.filter((v) => {
      const estado = String(v?.estado || "Disponible").toLowerCase();
      if (estado === "mantenimiento") return false;

      if (!soportaLugarEntrega(v, lugarEntrega)) return false;

      if (
        fechaRecogida &&
        fechaLlegada &&
        fechaLlegada >= fechaRecogida &&
        tieneChoqueReserva(v?.reservas, fechaRecogida, fechaLlegada)
      ) {
        return false;
      }

      return true;
    });
  }, [vehiculos, lugarEntrega, fechaRecogida, fechaLlegada]);

  const irASeccion = (id) => {
    setMenuAbierto(false);
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  const handleBuscar = (e) => {
    e.preventDefault();
    setBusquedaAplicada(true);
    irASeccion("vehiculos-disponibles");
  };

  const handleLimpiar = () => {
    setLugarEntrega("");
    setFechaRecogida("");
    setFechaLlegada("");
    setBusquedaAplicada(false);
  };

  return (
    <main className="min-h-screen bg-[#050505] text-white selection:bg-orange-500 selection:text-black">
      {/* ENCABEZADO CON LOGO ORIGINAL Y MENÚ DESPLEGABLE */}
      <header className="border-b border-neutral-800/80 bg-[#050505]">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <Link href="/" className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-orange-500/30 bg-[#111111] p-1.5">
              <img
                src={LOGO_SRC}
                alt="Cabassa Rent Car"
                className="h-full w-full object-contain object-center"
              />
            </div>
            <div>
              <span className="block text-sm font-black tracking-wider uppercase sm:text-base">
                Cabassa Rent Car
              </span>
              <span className="block text-[10px] font-bold tracking-widest text-neutral-400 uppercase">
                Flota y Reservaciones
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2">
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuAbierto((prev) => !prev)}
                className="flex items-center gap-1.5 rounded-xl border border-neutral-800 bg-[#121212] px-3 py-2 text-xs font-bold text-neutral-200 transition hover:border-orange-500/60 hover:text-orange-400"
                aria-expanded={menuAbierto}
              >
                {menuAbierto ? (
                  <X className="h-3.5 w-3.5 text-orange-500" />
                ) : (
                  <Menu className="h-3.5 w-3.5 text-orange-500" />
                )}
                <span>Menú</span>
              </button>

              {menuAbierto && (
                <div className="fixed inset-x-4 top-20 z-50 rounded-2xl border border-neutral-800 bg-[#111111] p-1.5 text-white shadow-2xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-56">
                  <button
                    type="button"
                    onClick={() => irASeccion("paso-entrega")}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition hover:bg-orange-500/15 hover:text-orange-400"
                  >
                    <MapPin className="h-4 w-4 shrink-0 text-orange-500" />
                    <span>Lugar de Entrega</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => irASeccion("vehiculos-disponibles")}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition hover:bg-orange-500/15 hover:text-orange-400"
                  >
                    <Car className="h-4 w-4 shrink-0 text-orange-500" />
                    <span>Vehículos Disponibles</span>
                  </button>

                  <Link
                    href="/admin"
                    onClick={() => setMenuAbierto(false)}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition hover:bg-orange-500/15 hover:text-orange-400"
                  >
                    <ShieldCheck className="h-4 w-4 shrink-0 text-orange-500" />
                    <span>Panel Admin</span>
                  </Link>
                </div>
              )}
            </div>

            <Link
              href="/admin"
              className="flex items-center gap-1.5 rounded-xl border border-neutral-800 bg-[#121212] px-3 py-2 text-xs font-bold text-neutral-200 transition hover:border-orange-500/60 hover:text-orange-400"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-orange-500" />
              <span>Admin</span>
            </Link>
          </div>
        </div>
      </header>

      {/* PASO 1: LUGAR DE ENTREGA Y FECHAS */}
      <section
        id="paso-entrega"
        className="border-b border-neutral-800/80 bg-[#080808] px-4 py-7 sm:px-6 sm:py-10"
      >
        <div className="mx-auto max-w-5xl">
          <div className="mb-5 text-center">
            <span className="inline-block rounded-full border border-orange-500/30 bg-orange-500/10 px-3 py-1 text-[10px] font-extrabold tracking-wider text-orange-400 uppercase">
              Paso 1 · Lugar de entrega
            </span>
            <h1 className="mt-2.5 text-xl font-black tracking-wider uppercase sm:text-3xl">
              Selecciona dónde recibir tu vehículo
            </h1>
            <p className="mx-auto mt-1.5 max-w-xl text-xs text-neutral-400 sm:text-sm">
              Elige Aeropuerto, Plaza o Local y tus fechas para ver las
              unidades disponibles.
            </p>
          </div>

          {/* BOTONES RÁPIDOS DE ENTREGA */}
          <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
            {LUGARES_ENTREGA.map(({ id, label, icon: Icon }) => {
              const activo = lugarEntrega === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => {
                    setLugarEntrega((prev) => (prev === id ? "" : id));
                    setBusquedaAplicada(true);
                  }}
                  className={`flex items-center gap-2 rounded-xl border px-4 py-2 text-xs font-extrabold transition ${
                    activo
                      ? "border-orange-500 bg-orange-500 text-black"
                      : "border-neutral-800 bg-[#121212] text-neutral-200 hover:border-orange-500/60 hover:text-white"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* BARRA DE ENTREGA Y FECHAS */}
          <form
            onSubmit={handleBuscar}
            className="grid grid-cols-1 gap-3 rounded-2xl border border-neutral-800/90 bg-[#0c0c0c] p-4 md:grid-cols-[1.25fr_1fr_1fr_auto] md:items-end"
          >
            <div>
              <label
                htmlFor="lugar-entrega-select"
                className="mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-neutral-300 uppercase"
              >
                <MapPin className="h-3.5 w-3.5 text-orange-500" />
                <span>Lugar de entrega</span>
              </label>
              <select
                id="lugar-entrega-select"
                value={lugarEntrega}
                onChange={(e) => {
                  setLugarEntrega(e.target.value);
                  setBusquedaAplicada(true);
                }}
                className="w-full rounded-xl border border-neutral-800 bg-[#121212] px-3.5 py-2.5 text-xs font-bold text-white outline-none transition focus:border-orange-500"
              >
                <option value="">Aeropuerto, Plaza o Local</option>
                <option value="Aeropuerto">Aeropuerto</option>
                <option value="Plaza">Plaza</option>
                <option value="Local">Local</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="fecha-recogida"
                className="mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-neutral-300 uppercase"
              >
                <Calendar className="h-3.5 w-3.5 text-orange-500" />
                <span>Fecha de recogida</span>
              </label>
              <input
                id="fecha-recogida"
                type="date"
                value={fechaRecogida}
                onChange={(e) => {
                  setFechaRecogida(e.target.value);
                  setBusquedaAplicada(true);
                }}
                className="w-full rounded-xl border border-neutral-800 bg-[#121212] px-3.5 py-2.5 text-xs font-semibold text-white outline-none transition focus:border-orange-500"
              />
            </div>

            <div>
              <label
                htmlFor="fecha-llegada"
                className="mb-1.5 flex items-center gap-1.5 text-[10px] font-extrabold tracking-wider text-neutral-300 uppercase"
              >
                <Calendar className="h-3.5 w-3.5 text-orange-500" />
                <span>Fecha de devolución</span>
              </label>
              <input
                id="fecha-llegada"
                type="date"
                min={fechaRecogida || undefined}
                value={fechaLlegada}
                onChange={(e) => {
                  setFechaLlegada(e.target.value);
                  setBusquedaAplicada(true);
                }}
                className="w-full rounded-xl border border-neutral-800 bg-[#121212] px-3.5 py-2.5 text-xs font-semibold text-white outline-none transition focus:border-orange-500"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-orange-500 px-4 py-2.5 text-xs font-black tracking-wider text-black uppercase transition hover:bg-orange-400 md:flex-initial"
              >
                <Search className="h-4 w-4" />
                <span>Ver vehículos</span>
              </button>

              {(lugarEntrega || fechaRecogida || fechaLlegada) && (
                <button
                  type="button"
                  onClick={handleLimpiar}
                  className="flex items-center justify-center rounded-xl border border-neutral-800 bg-[#141414] p-2.5 text-neutral-300 transition hover:border-orange-500 hover:text-orange-400"
                  title="Limpiar filtros"
                  aria-label="Limpiar filtros"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>
              )}
            </div>
          </form>
        </div>
      </section>

      {/* PASO 2: VEHÍCULOS DISPONIBLES */}
      <section
        id="vehiculos-disponibles"
        className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10"
      >
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="text-[10px] font-extrabold tracking-widest text-orange-500 uppercase">
              Paso 2 · Vehículos disponibles
            </span>
            <h2 className="mt-0.5 text-lg font-black tracking-wider uppercase sm:text-xl">
              {lugarEntrega
                ? `Disponibles — Entrega en ${lugarEntrega}`
                : "Vehículos disponibles"}
            </h2>
          </div>

          <span className="rounded-full border border-neutral-800 bg-[#111111] px-3.5 py-1.5 text-xs font-bold text-neutral-300">
            {loading
              ? "Cargando..."
              : `${vehiculosFiltrados.length} vehículo${
                  vehiculosFiltrados.length === 1 ? "" : "s"
                }`}
          </span>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-96 animate-pulse rounded-3xl border border-neutral-800 bg-[#0d0d0d]"
              />
            ))}
          </div>
        ) : vehiculosFiltrados.length === 0 ? (
          <div className="rounded-3xl border border-dashed border-neutral-800 bg-[#0c0c0c] px-6 py-14 text-center">
            <p className="text-sm font-bold text-neutral-200">
              No hay vehículos disponibles para ese lugar o rango de fechas.
            </p>
            <p className="mt-1 text-xs text-neutral-400">
              Cambia el punto de entrega o las fechas para ver otras opciones.
            </p>
            <button
              type="button"
              onClick={handleLimpiar}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-orange-500 px-4 py-2 text-xs font-black text-black uppercase transition hover:bg-orange-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Ver todos</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {vehiculosFiltrados.map((vehiculo) => (
              <CarCard
                key={vehiculo.id}
                vehiculo={vehiculo}
                lugarEntregaInicial={lugarEntrega}
                fechaDesdeInicial={fechaRecogida}
                fechaHastaInicial={fechaLlegada}
                abrirAgendaPorDefecto={
                  busquedaAplicada && Boolean(lugarEntrega || fechaRecogida)
                }
              />
            ))}
          </div>
        )}
      </section>
    </main>
  );
}