"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  getVehiculos,
  addVehiculo,
  updateVehiculo,
  deleteVehiculo,
} from "../../src/services/vehiculos";
import { STORAGE_RESERVAS_PENDIENTES_KEY } from "../../src/components/CarCard";
import {
  Car,
  Plus,
  Trash2,
  Edit,
  CheckCircle,
  X,
  Upload,
  RefreshCw,
  ArrowLeft,
  Calendar,
  LogOut,
  Lock,
  Menu,
  Calculator,
  Sun,
  Moon,
  TrendingUp,
  DollarSign,
  Award,
  BarChart3,
} from "lucide-react";

const CATEGORIAS = ["Sedán", "SUV", "Camioneta", "Compacto", "Lujo"];
const TRANSMISIONES = ["Automática", "Manual"];
const COMBUSTIBLES = ["Gasolina", "Híbrido", "Diésel", "Eléctrico"];
const ESTADOS = ["Disponible", "Rentado", "Mantenimiento"];
const MAX_DOCS_KB = 850;
const STORAGE_GANANCIAS_KEY = "cabassa_margen_ganancia_vehiculos";
const STORAGE_HISTORIAL_GANANCIAS_KEY = "cabassa_historial_ganancias_mensual";
const STORAGE_THEME_KEY = "cabassa_admin_theme";

const STORAGE_AUTH_KEY = "cabassa_admin_auth";
const ADMIN_USER = "Rencar";
const ADMIN_PASS = "cabasa2026";
const ADMIN_LOGO_SRC = "/logocabasaadmin.png";

function sumarDiasISO(fechaISO, dias) {
  if (!fechaISO) return "";
  const [y, m, d] = fechaISO.split("-").map(Number);
  const fecha = new Date(Date.UTC(y, m - 1, d + dias));
  return fecha.toISOString().slice(0, 10);
}

function calcularPesoKb(imagenes) {
  const lista = Array.isArray(imagenes) ? imagenes.filter(Boolean) : [];
  const texto = lista.join("");
  if (!texto) return 0;
  return Math.round((texto.length * 3) / 4 / 1024);
}

function comprimirImagen(file, maxWidth = 800, calidad = 0.7) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error("Archivo no válido"));
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const resultado = event.target?.result;
      if (!resultado) {
        reject(new Error("No se pudo leer la imagen"));
        return;
      }

      const img = new Image();
      img.onload = () => {
        const anchoOriginal = img.width || maxWidth;
        const altoOriginal = img.height || maxWidth;
        const anchoFinal = Math.min(maxWidth, anchoOriginal);
        const escala = anchoFinal / anchoOriginal;

        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(anchoFinal));
        canvas.height = Math.max(1, Math.round(altoOriginal * escala));

        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas no disponible"));
          return;
        }

        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", calidad));
      };
      img.onerror = () => reject(new Error("Error cargando imagen"));
      img.src = resultado;
    };
    reader.onerror = () => reject(new Error("Error leyendo archivo"));
    reader.readAsDataURL(file);
  });
}

const FORM_INICIAL = {
  marca: "",
  modelo: "",
  año: "",
  categoría: "Sedán",
  transmisión: "Automática",
  combustible: "Gasolina",
  pasajeros: "5",
  precioDiario: "50",
  estado: "Disponible",
  imagenUrl: "",
  imagenes: [],
  reservas: [],
};

function IsotipoAdmin({ size = "md", darkMode = true }) {
  const boxClass =
    size === "lg"
      ? "mb-3 h-20 w-20 rounded-2xl p-2"
      : "h-14 w-14 rounded-xl p-1.5";

  return (
    <div
      className={`flex shrink-0 items-center justify-center overflow-hidden border border-orange-500/30 ${
        darkMode ? "bg-[#111111]" : "bg-neutral-900"
      } ${boxClass}`}
    >
      <img
        src={ADMIN_LOGO_SRC}
        alt=""
        aria-hidden="true"
        className="h-full w-full object-contain object-center"
      />
    </div>
  );
}

export default function AdminPage() {
  const [autenticado, setAutenticado] = useState(false);
  const [verificandoSesion, setVerificandoSesion] = useState(true);
  const [usuarioInput, setUsuarioInput] = useState("");
  const [claveInput, setClaveInput] = useState("");
  const [errorLogin, setErrorLogin] = useState("");

  // Tema claro / oscuro
  const [darkMode, setDarkMode] = useState(true);

  // Menú desplegable, vista ("flota" | "ganancias") y calculadora flotante
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [vistaActiva, setVistaActiva] = useState("flota");
  const [calculadoraFlotante, setCalculadoraFlotante] = useState(false);
  const [mesSeleccionado, setMesSeleccionado] = useState(() =>
    new Date().toISOString().slice(0, 7)
  );

  const menuRef = useRef(null);

  // Estado de Calculadora
  const [calcDisplay, setCalcDisplay] = useState("0");
  const [calcPrev, setCalcPrev] = useState(null);
  const [calcOp, setCalcOp] = useState(null);
  const [calcNuevoNumero, setCalcNuevoNumero] = useState(true);

  const [vehiculos, setVehiculos] = useState([]);
  const [reservasPendientes, setReservasPendientes] = useState([]);
  const [gananciasPorVehiculo, setGananciasPorVehiculo] = useState({});
  const [historialGanancias, setHistorialGanancias] = useState([]);
  const [loading, setLoading] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [confirmandoId, setConfirmandoId] = useState(null);
  const [editandoId, setEditandoId] = useState(null);
  const [avisoPeso, setAvisoPeso] = useState("");
  const [avisoReserva, setAvisoReserva] = useState("");
  const [form, setForm] = useState(FORM_INICIAL);

  const [reservaDesde, setReservaDesde] = useState("");
  const [reservaHasta, setReservaHasta] = useState("");

  useEffect(() => {
    try {
      const ok = sessionStorage.getItem(STORAGE_AUTH_KEY) === "true";
      setAutenticado(ok);
      const savedTheme = localStorage.getItem(STORAGE_THEME_KEY);
      if (savedTheme === "light") setDarkMode(false);
    } catch {
      setAutenticado(false);
    } finally {
      setVerificandoSesion(false);
    }
  }, []);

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

  const alternarTema = () => {
    const siguiente = !darkMode;
    setDarkMode(siguiente);
    setMenuAbierto(false);
    try {
      localStorage.setItem(STORAGE_THEME_KEY, siguiente ? "dark" : "light");
    } catch {
      // Ignorar
    }
  };

  // Lógica de Calculadora
  const handleCalcDigit = (digit) => {
    if (calcNuevoNumero) {
      setCalcDisplay(digit === "." ? "0." : digit);
      setCalcNuevoNumero(false);
    } else {
      if (digit === "." && calcDisplay.includes(".")) return;
      setCalcDisplay(
        calcDisplay === "0" && digit !== "." ? digit : calcDisplay + digit
      );
    }
  };

  const ejecutarOperacion = (a, b, op) => {
    switch (op) {
      case "+":
        return a + b;
      case "-":
        return a - b;
      case "×":
        return a * b;
      case "÷":
        return b === 0 ? 0 : Number((a / b).toFixed(4));
      default:
        return b;
    }
  };

  const handleCalcOp = (op) => {
    const actual = parseFloat(calcDisplay);
    if (calcPrev !== null && calcOp && !calcNuevoNumero) {
      const res = ejecutarOperacion(calcPrev, actual, calcOp);
      setCalcDisplay(String(res));
      setCalcPrev(res);
    } else {
      setCalcPrev(actual);
    }
    setCalcOp(op);
    setCalcNuevoNumero(true);
  };

  const handleCalcEqual = () => {
    if (calcPrev === null || !calcOp) return;
    const actual = parseFloat(calcDisplay);
    const res = ejecutarOperacion(calcPrev, actual, calcOp);
    setCalcDisplay(String(res));
    setCalcPrev(null);
    setCalcOp(null);
    setCalcNuevoNumero(true);
  };

  const handleCalcClear = () => {
    setCalcDisplay("0");
    setCalcPrev(null);
    setCalcOp(null);
    setCalcNuevoNumero(true);
  };

  const handleLogin = (e) => {
    e.preventDefault();
    if (usuarioInput.trim() === ADMIN_USER && claveInput === ADMIN_PASS) {
      setErrorLogin("");
      setAutenticado(true);
      setClaveInput("");
      try {
        sessionStorage.setItem(STORAGE_AUTH_KEY, "true");
      } catch {
        // Ignorar
      }
    } else {
      setErrorLogin("Usuario o contraseña incorrectos.");
    }
  };

  const handleLogout = () => {
    setAutenticado(false);
    setMenuAbierto(false);
    setVistaActiva("flota");
    try {
      sessionStorage.removeItem(STORAGE_AUTH_KEY);
    } catch {
      // Ignorar
    }
  };

  const cargarLocalStorage = () => {
    try {
      const pendientes = JSON.parse(
        localStorage.getItem(STORAGE_RESERVAS_PENDIENTES_KEY) || "[]"
      );
      setReservasPendientes(Array.isArray(pendientes) ? pendientes : []);

      const ganancias = JSON.parse(
        localStorage.getItem(STORAGE_GANANCIAS_KEY) || "{}"
      );
      setGananciasPorVehiculo(
        ganancias && typeof ganancias === "object" ? ganancias : {}
      );

      const historial = JSON.parse(
        localStorage.getItem(STORAGE_HISTORIAL_GANANCIAS_KEY) || "[]"
      );
      setHistorialGanancias(Array.isArray(historial) ? historial : []);
    } catch {
      setReservasPendientes([]);
      setGananciasPorVehiculo({});
      setHistorialGanancias([]);
    }
  };

  const cargarVehiculos = async () => {
    try {
      setLoading(true);
      const data = await getVehiculos();
      setVehiculos(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error al cargar vehículos:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!autenticado) return;
    cargarLocalStorage();
    cargarVehiculos();
  }, [autenticado]);

  const resetForm = () => {
    setForm(FORM_INICIAL);
    setEditandoId(null);
    setAvisoPeso("");
    setAvisoReserva("");
    setReservaDesde("");
    setReservaHasta("");
  };

  const handleFotosUpload = async (e) => {
    const archivos = Array.from(e.target.files || []);
    e.target.value = "";
    if (!archivos.length) return;

    try {
      setAvisoPeso("");
      const actuales =
        Array.isArray(form.imagenes) && form.imagenes.length > 0
          ? [...form.imagenes]
          : form.imagenUrl
          ? [form.imagenUrl]
          : [];

      const cupoDisponible = Math.max(0, 2 - actuales.length);
      if (cupoDisponible === 0) {
        setAvisoPeso(
          "Ya tienes 2 fotos cargadas. Quita una si deseas reemplazarla."
        );
        return;
      }

      const seleccionadas = archivos.slice(0, cupoDisponible);
      const comprimidas = [];
      for (const archivo of seleccionadas) {
        const base64 = await comprimirImagen(archivo, 800, 0.7);
        comprimidas.push(base64);
      }

      const nuevasFotos = [...actuales, ...comprimidas].slice(0, 2);
      const pesoTotalKb = calcularPesoKb(nuevasFotos);

      if (pesoTotalKb > MAX_DOCS_KB) {
        setAvisoPeso(
          `Las fotos suman ~${pesoTotalKb} KB y superan el margen seguro (${MAX_DOCS_KB} KB).`
        );
        return;
      }

      setForm((prev) => ({
        ...prev,
        imagenes: nuevasFotos,
        imagenUrl: nuevasFotos[0] || "",
      }));
    } catch (error) {
      console.error("Error al comprimir fotos:", error);
      setAvisoPeso("No se pudo procesar la imagen seleccionada.");
    }
  };

  const quitarFoto = (indice) => {
    const actuales =
      Array.isArray(form.imagenes) && form.imagenes.length > 0
        ? [...form.imagenes]
        : form.imagenUrl
        ? [form.imagenUrl]
        : [];
    const filtradas = actuales.filter((_, idx) => idx !== indice);
    setAvisoPeso("");
    setForm((prev) => ({
      ...prev,
      imagenes: filtradas,
      imagenUrl: filtradas[0] || "",
    }));
  };

  const agregarReservaAlForm = () => {
    setAvisoReserva("");
    if (!reservaDesde || !reservaHasta) {
      setAvisoReserva("Selecciona fecha de inicio ('Desde') y fin ('Hasta').");
      return;
    }
    if (reservaHasta < reservaDesde) {
      setAvisoReserva(
        "La fecha final ('Hasta') debe ser igual o posterior a la fecha de inicio."
      );
      return;
    }

    const nuevaReserva = {
      desde: reservaDesde,
      hasta: reservaHasta,
      habilDesde: sumarDiasISO(reservaHasta, 2),
    };
    setForm((prev) => ({
      ...prev,
      reservas: [...(prev.reservas || []), nuevaReserva],
    }));
    setReservaDesde("");
    setReservaHasta("");
  };

  const quitarReserva = (idx) => {
    setForm((prev) => ({
      ...prev,
      reservas: (prev.reservas || []).filter((_, i) => i !== idx),
    }));
  };

  const handleStartEdit = (vehiculo) => {
    const fotosExistentes =
      Array.isArray(vehiculo.imagenes) && vehiculo.imagenes.length > 0
        ? vehiculo.imagenes.filter(Boolean).slice(0, 2)
        : vehiculo.imagenUrl
        ? [vehiculo.imagenUrl]
        : [];

    setVistaActiva("flota");
    setEditandoId(vehiculo.id);
    setAvisoPeso("");
    setAvisoReserva("");
    setForm({
      marca: vehiculo.marca || "",
      modelo: vehiculo.modelo || "",
      año: vehiculo.año || "",
      categoría: vehiculo.categoría || "Sedán",
      transmisión: vehiculo.transmisión || "Automática",
      combustible: vehiculo.combustible || "Gasolina",
      pasajeros: vehiculo.pasajeros || "5",
      precioDiario: vehiculo.precioDiario || "50",
      estado: vehiculo.estado || "Disponible",
      imagenUrl: fotosExistentes[0] || "",
      imagenes: fotosExistentes,
      reservas: Array.isArray(vehiculo.reservas) ? vehiculo.reservas : [],
    });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCambioEstadoRapido = async (id, nuevoEstado) => {
    try {
      await updateVehiculo(id, { estado: nuevoEstado });
      setVehiculos((prev) =>
        prev.map((v) => (v.id === id ? { ...v, estado: nuevoEstado } : v))
      );
    } catch (error) {
      console.error("Error al actualizar estado:", error);
    }
  };

  const confirmarReservaPendiente = async (reserva) => {
    const objetivo = vehiculos.find(
      (v) =>
        v.id === reserva.vehiculoId ||
        `${v.marca || ""} ${v.modelo || ""}`.trim().toLowerCase() ===
          `${reserva.marca || ""} ${reserva.modelo || ""}`.trim().toLowerCase()
    );

    if (!objetivo) {
      alert("No se encontró el vehículo asociado a esta reserva.");
      return;
    }

    try {
      setConfirmandoId(reserva.id);
      const reservasActualizadas = [
        ...(Array.isArray(objetivo.reservas) ? objetivo.reservas : []),
        {
          desde: reserva.desde,
          hasta: reserva.hasta,
          habilDesde: sumarDiasISO(reserva.hasta, 2),
        },
      ];

      await updateVehiculo(objetivo.id, {
        reservas: reservasActualizadas,
        estado: "Rentado",
      });

      const monto = Number(reserva.monto) || 0;
      const prevGanancia = Number(gananciasPorVehiculo[objetivo.id]) || 0;
      const nuevasGanancias = {
        ...gananciasPorVehiculo,
        [objetivo.id]: prevGanancia + monto,
      };
      setGananciasPorVehiculo(nuevasGanancias);
      localStorage.setItem(
        STORAGE_GANANCIAS_KEY,
        JSON.stringify(nuevasGanancias)
      );

      const mesIngreso = (
        reserva.desde || new Date().toISOString().slice(0, 10)
      ).slice(0, 7);
      const nuevoRegistro = {
        id: Date.now().toString(),
        vehiculoId: objetivo.id,
        vehiculoNombre: `${objetivo.marca} ${objetivo.modelo}`.trim(),
        mes: mesIngreso,
        monto,
        desde: reserva.desde,
        hasta: reserva.hasta,
      };
      const nuevoHistorial = [nuevoRegistro, ...historialGanancias];
      setHistorialGanancias(nuevoHistorial);
      localStorage.setItem(
        STORAGE_HISTORIAL_GANANCIAS_KEY,
        JSON.stringify(nuevoHistorial)
      );

      const restantes = reservasPendientes.filter((r) => r.id !== reserva.id);
      setReservasPendientes(restantes);
      localStorage.setItem(
        STORAGE_RESERVAS_PENDIENTES_KEY,
        JSON.stringify(restantes)
      );

      await cargarVehiculos();
    } catch (error) {
      console.error("Error al confirmar reserva:", error);
    } finally {
      setConfirmandoId(null);
    }
  };

  const descartarReservaPendiente = (id) => {
    const restantes = reservasPendientes.filter((r) => r.id !== id);
    setReservasPendientes(restantes);
    try {
      localStorage.setItem(
        STORAGE_RESERVAS_PENDIENTES_KEY,
        JSON.stringify(restantes)
      );
    } catch {
      // Ignorar
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const fotosFinales =
      Array.isArray(form.imagenes) && form.imagenes.length > 0
        ? form.imagenes.filter(Boolean).slice(0, 2)
        : form.imagenUrl
        ? [form.imagenUrl]
        : [];

    const pesoKb = calcularPesoKb(fotosFinales);
    if (pesoKb > MAX_DOCS_KB) {
      setAvisoPeso(
        `El peso estimado (~${pesoKb} KB) excede el límite seguro de ${MAX_DOCS_KB} KB.`
      );
      return;
    }

    const payload = {
      ...form,
      imagenes: fotosFinales,
      imagenUrl: fotosFinales[0] || "",
      reservas: Array.isArray(form.reservas) ? form.reservas : [],
    };

    try {
      setGuardando(true);
      if (editandoId) {
        await updateVehiculo(editandoId, payload);
      } else {
        await addVehiculo(payload);
      }
      resetForm();
      await cargarVehiculos();
    } catch (error) {
      console.error("Error al guardar el vehículo:", error);
      setAvisoPeso("Ocurrió un error al guardar en la base de datos.");
    } finally {
      setGuardando(false);
    }
  };

  const handleDelete = async (id) => {
    if (confirm("¿Estás seguro de que deseas eliminar este vehículo?")) {
      try {
        await deleteVehiculo(id);
        setVehiculos((prev) => prev.filter((v) => v.id !== id));
      } catch (error) {
        console.error("Error al eliminar vehículo:", error);
      }
    }
  };

  const margenTotalFlota = useMemo(
    () =>
      Object.values(gananciasPorVehiculo).reduce(
        (acc, val) => acc + (Number(val) || 0),
        0
      ),
    [gananciasPorVehiculo]
  );

  const resumenMensual = useMemo(() => {
    const registrosMes = historialGanancias.filter(
      (item) => item.mes === mesSeleccionado
    );
    const totalMes = registrosMes.reduce(
      (acc, item) => acc + (Number(item.monto) || 0),
      0
    );
    const promedioRenta =
      registrosMes.length > 0 ? Math.round(totalMes / registrosMes.length) : 0;

    const porVehiculo = vehiculos
      .map((v) => {
        const generadoMes = registrosMes
          .filter((r) => r.vehiculoId === v.id)
          .reduce((acc, r) => acc + (Number(r.monto) || 0), 0);

        const generadoHistorico = Number(gananciasPorVehiculo[v.id]) || 0;
        const porcentajeMes =
          totalMes > 0 ? Math.round((generadoMes / totalMes) * 100) : 0;

        return {
          id: v.id,
          nombre: `${v.marca} ${v.modelo}`.trim(),
          año: v.año,
          categoria: v.categoría || "Vehículo",
          generadoMes,
          generadoHistorico,
          porcentajeMes,
        };
      })
      .sort((a, b) => b.generadoMes - a.generadoMes);

    const vehiculoLider =
      porVehiculo.length > 0 && porVehiculo[0].generadoMes > 0
        ? porVehiculo[0]
        : null;

    return {
      totalMes,
      promedioRenta,
      porVehiculo,
      cantidadRentas: registrosMes.length,
      vehiculoLider,
    };
  }, [historialGanancias, mesSeleccionado, vehiculos, gananciasPorVehiculo]);

  const fotosForm =
    Array.isArray(form.imagenes) && form.imagenes.length > 0
      ? form.imagenes.filter(Boolean)
      : form.imagenUrl
      ? [form.imagenUrl]
      : [];

  const pesoActualKb = calcularPesoKb(fotosForm);

  const theme = darkMode
    ? {
        page: "bg-[#050505] text-white",
        header: "border-neutral-800 bg-[#0a0a0a]",
        card: "border-neutral-800 bg-[#0a0a0a]",
        subCard: "border-neutral-800 bg-[#111111]",
        input: "border-neutral-800 bg-[#111111] text-white",
        dateInput: "border-neutral-800 bg-[#1a1a1a] text-white",
        label: "text-neutral-400",
        muted: "text-neutral-400",
        btnSecondary:
          "border-neutral-800 bg-neutral-900 text-neutral-300 hover:text-white",
        dropdown: "border-neutral-800 bg-[#0e0e0e] text-white",
        track: "bg-neutral-800",
      }
    : {
        page: "bg-neutral-100 text-neutral-900",
        header: "border-neutral-200 bg-white shadow-xs",
        card: "border-neutral-200 bg-white shadow-xs",
        subCard: "border-neutral-200 bg-neutral-50",
        input: "border-neutral-300 bg-white text-neutral-900",
        dateInput: "border-neutral-300 bg-white text-neutral-900",
        label: "text-neutral-600",
        muted: "text-neutral-500",
        btnSecondary:
          "border-neutral-300 bg-neutral-100 text-neutral-700 hover:text-black",
        dropdown: "border-neutral-200 bg-white text-neutral-900 shadow-lg",
        track: "bg-neutral-200",
      };

  if (verificandoSesion) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#050505] text-xs font-bold tracking-wider text-neutral-400 uppercase">
        Verificando acceso...
      </main>
    );
  }

  if (!autenticado) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#050505] px-4 text-white selection:bg-orange-500 selection:text-black">
        <div className="w-full max-w-sm rounded-3xl border border-neutral-800 bg-[#0a0a0a] p-7 shadow-2xl">
          <div className="mb-6 flex flex-col items-center text-center">
            <IsotipoAdmin size="lg" darkMode={true} />
            <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-orange-500/15 px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-orange-400 uppercase">
              <Lock className="h-3 w-3" /> Área Protegida
            </span>
            <h1 className="text-base font-black tracking-wider uppercase">
              Acceso Administrativo
            </h1>
            <p className="mt-1 text-[11px] font-semibold tracking-widest text-neutral-400 uppercase">
              Cabassa Rent Car
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-400 uppercase">
                Usuario
              </label>
              <input
                type="text"
                value={usuarioInput}
                onChange={(e) => setUsuarioInput(e.target.value)}
                placeholder="Ingresa tu usuario"
                autoComplete="username"
                className="w-full rounded-xl border border-neutral-800 bg-[#111111] p-2.5 text-xs text-white outline-none focus:border-orange-500"
                required
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-neutral-400 uppercase">
                Contraseña
              </label>
              <input
                type="password"
                value={claveInput}
                onChange={(e) => setClaveInput(e.target.value)}
                placeholder="••••••••"
                autoComplete="current-password"
                className="w-full rounded-xl border border-neutral-800 bg-[#111111] p-2.5 text-xs text-white outline-none focus:border-orange-500"
                required
              />
            </div>

            {errorLogin && (
              <p className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs font-semibold text-red-400">
                {errorLogin}
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-orange-500 py-3 text-xs font-black tracking-wider text-black uppercase transition hover:bg-orange-400"
            >
              Iniciar Sesión
            </button>
          </form>

          <div className="mt-5 text-center">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-bold text-neutral-400 transition hover:text-orange-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Volver al catálogo</span>
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main
      className={`min-h-screen transition-colors duration-200 selection:bg-orange-500 selection:text-black ${theme.page}`}
    >
      <header className={`border-b ${theme.header}`}>
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-6 py-4">
          <div className="flex items-center gap-3">
            <IsotipoAdmin size="md" darkMode={darkMode} />
            <div>
              <h1 className="text-lg font-black tracking-wider uppercase">
                {vistaActiva === "ganancias"
                  ? "Ganancias y Rendimiento"
                  : "Panel Administrativo"}
              </h1>
              <p
                className={`text-[11px] font-medium tracking-widest uppercase ${theme.muted}`}
              >
                Ganancia general: ${margenTotalFlota} USD
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {vistaActiva === "ganancias" && (
              <button
                type="button"
                onClick={() => setVistaActiva("flota")}
                className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition hover:border-orange-500 ${theme.btnSecondary}`}
              >
                <ArrowLeft className="h-3.5 w-3.5 text-orange-500" />
                <span>Volver a Flota</span>
              </button>
            )}

            {/* BOTÓN MENÚ DESPLEGABLE */}
            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuAbierto((prev) => !prev)}
                className="flex items-center gap-1.5 rounded-xl border border-orange-500/40 bg-orange-500/15 px-3.5 py-2 text-xs font-extrabold text-orange-500 uppercase transition hover:bg-orange-500 hover:text-black"
              >
                <Menu className="h-4 w-4" />
                <span>Menú</span>
              </button>

              {menuAbierto && (
                <div
                  className={`absolute right-0 z-30 mt-2 w-56 rounded-2xl border p-1.5 ${theme.dropdown}`}
                >
                  <button
                    type="button"
                    onClick={alternarTema}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition hover:bg-orange-500/15 hover:text-orange-500"
                  >
                    {darkMode ? (
                      <>
                        <Sun className="h-4 w-4 text-orange-500" />
                        <span>Modo Claro</span>
                      </>
                    ) : (
                      <>
                        <Moon className="h-4 w-4 text-orange-500" />
                        <span>Modo Oscuro</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setVistaActiva(
                        vistaActiva === "ganancias" ? "flota" : "ganancias"
                      );
                      setMenuAbierto(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition hover:bg-orange-500/15 hover:text-orange-500"
                  >
                    <TrendingUp className="h-4 w-4 text-orange-500" />
                    <span>
                      {vistaActiva === "ganancias"
                        ? "Ver Flota y Vehículos"
                        : "Ganancias del Mes"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setCalculadoraFlotante((prev) => !prev);
                      setMenuAbierto(false);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition hover:bg-orange-500/15 hover:text-orange-500"
                  >
                    <Calculator className="h-4 w-4 text-orange-500" />
                    <span>Calculadora</span>
                  </button>
                </div>
              )}
            </div>

            <Link
              href="/"
              className={`flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-bold transition hover:border-orange-500 ${theme.btnSecondary}`}
            >
              <ArrowLeft className="h-3.5 w-3.5 text-orange-500" />
              <span>Ver Catálogo</span>
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-bold text-red-500 transition hover:bg-red-500 hover:text-white"
              title="Cerrar sesión"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* CALCULADORA FLOTANTE */}
      {calculadoraFlotante && (
        <div
          className={`fixed right-5 bottom-5 z-40 w-72 rounded-2xl border p-4 shadow-2xl ${theme.card}`}
        >
          <div className="mb-3 flex items-center justify-between border-b border-neutral-800/30 pb-2">
            <span className="flex items-center gap-1.5 text-xs font-black tracking-wider text-orange-500 uppercase">
              <Calculator className="h-3.5 w-3.5" /> Calculadora
            </span>
            <button
              type="button"
              onClick={() => setCalculadoraFlotante(false)}
              className="rounded-lg p-1 text-neutral-400 hover:text-orange-500"
              aria-label="Cerrar calculadora"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div
            className={`mb-3 rounded-xl border p-3 text-right font-mono ${theme.subCard}`}
          >
            <div className="h-3.5 text-[10px] text-orange-500">
              {calcPrev !== null ? `${calcPrev} ${calcOp || ""}` : ""}
            </div>
            <div className="truncate text-xl font-black">{calcDisplay}</div>
          </div>

          <div className="grid grid-cols-4 gap-1.5">
            {[
              "7",
              "8",
              "9",
              "÷",
              "4",
              "5",
              "6",
              "×",
              "1",
              "2",
              "3",
              "-",
              "C",
              "0",
              ".",
              "+",
            ].map((btn) => {
              const esOp = ["÷", "×", "-", "+"].includes(btn);
              const esClear = btn === "C";
              return (
                <button
                  key={btn}
                  type="button"
                  onClick={() => {
                    if (esClear) handleCalcClear();
                    else if (esOp) handleCalcOp(btn);
                    else handleCalcDigit(btn);
                  }}
                  className={`rounded-xl py-2.5 text-xs font-black transition ${
                    esClear
                      ? "bg-red-500/20 text-red-500 hover:bg-red-500 hover:text-white"
                      : esOp
                      ? "bg-orange-500/20 text-orange-500 hover:bg-orange-500 hover:text-black"
                      : theme.btnSecondary
                  }`}
                >
                  {btn}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleCalcEqual}
              className="col-span-4 rounded-xl bg-orange-500 py-2.5 text-xs font-black text-black uppercase transition hover:bg-orange-400"
            >
              = Calcular
            </button>
          </div>
        </div>
      )}

      <section className="mx-auto max-w-6xl space-y-8 px-6 py-8">
        {vistaActiva === "ganancias" ? (
          /* VISTA DEDICADA: GANANCIAS DEL MES Y GENERAL */
          <div className="space-y-6">
            <div
              className={`flex flex-wrap items-center justify-between gap-4 rounded-2xl border p-6 ${theme.card}`}
            >
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-500/15 px-3 py-1 text-[10px] font-extrabold tracking-wider text-orange-500 uppercase">
                  <BarChart3 className="h-3.5 w-3.5" /> Reporte Financiero
                </span>
                <h2 className="mt-2 text-xl font-black tracking-wide uppercase">
                  Ganancias del Mes y General
                </h2>
                <p className={`text-xs ${theme.muted}`}>
                  Consulta el rendimiento mensual por unidad y el acumulado
                  general de la flota.
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <label className={`text-xs font-bold uppercase ${theme.label}`}>
                  Período:
                </label>
                <input
                  type="month"
                  value={mesSeleccionado}
                  onChange={(e) => setMesSeleccionado(e.target.value)}
                  className={`rounded-xl border px-3.5 py-2 text-xs font-bold outline-none focus:border-orange-500 ${theme.input}`}
                />
              </div>
            </div>

            {/* 4 TARJETAS DE MÉTRICAS PRINCIPALES */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className={`rounded-2xl border p-5 ${theme.card}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-bold uppercase ${theme.muted}`}>
                    Ganancia del Mes
                  </span>
                  <DollarSign className="h-4 w-4 text-emerald-500" />
                </div>
                <p className="mt-2 text-2xl font-black text-emerald-500">
                  ${resumenMensual.totalMes} USD
                </p>
                <p className={`mt-1 text-[11px] ${theme.muted}`}>
                  {resumenMensual.cantidadRentas} renta(s) en {mesSeleccionado}
                </p>
              </div>

              <div className={`rounded-2xl border p-5 ${theme.card}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-bold uppercase ${theme.muted}`}>
                    Ganancia General
                  </span>
                  <TrendingUp className="h-4 w-4 text-orange-500" />
                </div>
                <p className="mt-2 text-2xl font-black text-orange-500">
                  ${margenTotalFlota} USD
                </p>
                <p className={`mt-1 text-[11px] ${theme.muted}`}>
                  Acumulado histórico de toda la flota
                </p>
              </div>

              <div className={`rounded-2xl border p-5 ${theme.card}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-bold uppercase ${theme.muted}`}>
                    Promedio por Renta
                  </span>
                  <BarChart3 className="h-4 w-4 text-orange-500" />
                </div>
                <p className="mt-2 text-2xl font-black">
                  ${resumenMensual.promedioRenta} USD
                </p>
                <p className={`mt-1 text-[11px] ${theme.muted}`}>
                  Ticket promedio del mes seleccionado
                </p>
              </div>

              <div className={`rounded-2xl border p-5 ${theme.card}`}>
                <div className="flex items-center justify-between">
                  <span className={`text-[11px] font-bold uppercase ${theme.muted}`}>
                    Líder del Mes
                  </span>
                  <Award className="h-4 w-4 text-amber-500" />
                </div>
                <p className="mt-2 truncate text-lg font-black uppercase">
                  {resumenMensual.vehiculoLider
                    ? resumenMensual.vehiculoLider.nombre
                    : "Sin movimientos"}
                </p>
                <p className="mt-1 text-[11px] font-semibold text-emerald-500">
                  {resumenMensual.vehiculoLider
                    ? `$${resumenMensual.vehiculoLider.generadoMes} USD (${resumenMensual.vehiculoLider.porcentajeMes}%)`
                    : "Aún sin rentas en este mes"}
                </p>
              </div>
            </div>

            {/* DESGLOSE ESTÉTICO POR VEHÍCULO */}
            <div className={`rounded-2xl border p-6 ${theme.card}`}>
              <div className="mb-5 flex items-center justify-between border-b border-neutral-800/30 pb-4">
                <h3 className="text-sm font-extrabold tracking-wider text-orange-500 uppercase">
                  Desglose por Vehículo ({resumenMensual.porVehiculo.length})
                </h3>
                <span className={`text-xs ${theme.muted}`}>
                  Participación mensual y acumulado general
                </span>
              </div>

              {resumenMensual.porVehiculo.length === 0 ? (
                <p className={`py-6 text-center text-xs ${theme.muted}`}>
                  No hay vehículos registrados en la flota.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {resumenMensual.porVehiculo.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-4 transition hover:border-orange-500/50 ${theme.subCard}`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <span className="rounded-md bg-orange-500/15 px-2 py-0.5 text-[10px] font-extrabold text-orange-500 uppercase">
                            {item.categoria}
                          </span>
                          <h4 className="mt-1.5 text-sm font-black tracking-wide uppercase">
                            {item.nombre} {item.año ? `· ${item.año}` : ""}
                          </h4>
                        </div>

                        <div className="text-right">
                          <p className="text-[10px] font-bold uppercase text-neutral-400">
                            Mes ({mesSeleccionado})
                          </p>
                          <p className="text-base font-black text-emerald-500">
                            ${item.generadoMes} USD
                          </p>
                        </div>
                      </div>

                      <div className="mt-3.5">
                        <div className="mb-1 flex items-center justify-between text-[11px]">
                          <span className={theme.muted}>
                            Ganancia general: ${item.generadoHistorico} USD
                          </span>
                          <span className="font-bold text-orange-500">
                            {item.porcentajeMes}% del mes
                          </span>
                        </div>
                        <div
                          className={`h-2 w-full overflow-hidden rounded-full ${theme.track}`}
                        >
                          <div
                            style={{ width: `${item.porcentajeMes}%` }}
                            className="h-full rounded-full bg-orange-500 transition-all duration-300"
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : (
          /* VISTA PRINCIPAL: RESERVAS PENDIENTES, FORMULARIO Y FLOTA */
          <>
            {/* RESERVAS POR CONFIRMAR DESDE CATÁLOGO */}
            {reservasPendientes.length > 0 && (
              <div
                className={`rounded-2xl border border-orange-500/40 p-6 ${theme.card}`}
              >
                <h2 className="text-sm font-extrabold tracking-wider text-orange-500 uppercase">
                  Reservas por Confirmar ({reservasPendientes.length})
                </h2>

                <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {reservasPendientes.map((res) => (
                    <div
                      key={res.id}
                      className={`flex flex-col justify-between gap-3 rounded-xl border p-4 sm:flex-row sm:items-center ${theme.subCard}`}
                    >
                      <div className="space-y-1">
                        <p className="text-xs font-extrabold uppercase">
                          {res.marca} {res.modelo} · ${res.monto} USD
                        </p>
                        <p className={`text-[11px] ${theme.muted}`}>
                          {res.dias} días · {res.desde} al {res.hasta} (Hábil
                          desde {sumarDiasISO(res.hasta, 2)})
                        </p>
                        {res.lugarFecha && (
                          <p className="text-[11px] text-orange-500">
                            {res.lugarFecha}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={confirmandoId === res.id}
                          onClick={() => confirmarReservaPendiente(res)}
                          className="rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-extrabold text-black uppercase transition hover:bg-emerald-400"
                        >
                          {confirmandoId === res.id ? "..." : "Confirmar"}
                        </button>
                        <button
                          type="button"
                          onClick={() => descartarReservaPendiente(res.id)}
                          className={`rounded-xl border px-3 py-2 text-xs font-bold ${theme.btnSecondary}`}
                        >
                          Quitar
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* FORMULARIO DE CREAR / EDITAR */}
            <div className={`rounded-2xl border p-6 ${theme.card}`}>
              <div className="flex items-center justify-between border-b border-neutral-800/30 pb-4">
                <h2 className="flex items-center gap-2 text-sm font-extrabold tracking-wider text-orange-500 uppercase">
                  {editandoId ? (
                    <>
                      <Edit className="h-4 w-4" /> Editar Vehículo Existente
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" /> Agregar Nuevo Vehículo
                    </>
                  )}
                </h2>
                {editandoId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className={`flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-bold ${theme.btnSecondary}`}
                  >
                    <X className="h-3.5 w-3.5" /> Cancelar Edición
                  </button>
                )}
              </div>

              <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      className={`mb-1 block text-xs font-semibold uppercase ${theme.label}`}
                    >
                      Marca
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: Toyota"
                      value={form.marca}
                      onChange={(e) =>
                        setForm({ ...form, marca: e.target.value })
                      }
                      className={`w-full rounded-xl border p-2.5 text-xs outline-none focus:border-orange-500 ${theme.input}`}
                      required
                    />
                  </div>

                  <div>
                    <label
                      className={`mb-1 block text-xs font-semibold uppercase ${theme.label}`}
                    >
                      Modelo
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: Corolla"
                      value={form.modelo}
                      onChange={(e) =>
                        setForm({ ...form, modelo: e.target.value })
                      }
                      className={`w-full rounded-xl border p-2.5 text-xs outline-none focus:border-orange-500 ${theme.input}`}
                      required
                    />
                  </div>

                  <div>
                    <label
                      className={`mb-1 block text-xs font-semibold uppercase ${theme.label}`}
                    >
                      Año
                    </label>
                    <input
                      type="number"
                      placeholder="Ej: 2023"
                      value={form.año}
                      onChange={(e) =>
                        setForm({ ...form, año: e.target.value })
                      }
                      className={`w-full rounded-xl border p-2.5 text-xs outline-none focus:border-orange-500 ${theme.input}`}
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                  <div>
                    <label
                      className={`mb-1 block text-xs font-semibold uppercase ${theme.label}`}
                    >
                      Categoría
                    </label>
                    <select
                      value={form.categoría}
                      onChange={(e) =>
                        setForm({ ...form, categoría: e.target.value })
                      }
                      className={`w-full rounded-xl border p-2.5 text-xs outline-none focus:border-orange-500 ${theme.input}`}
                    >
                      {CATEGORIAS.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      className={`mb-1 block text-xs font-semibold uppercase ${theme.label}`}
                    >
                      Precio Diario ($ USD)
                    </label>
                    <input
                      type="number"
                      placeholder="Ej: 50"
                      value={form.precioDiario}
                      onChange={(e) =>
                        setForm({ ...form, precioDiario: e.target.value })
                      }
                      className={`w-full rounded-xl border p-2.5 text-xs outline-none focus:border-orange-500 ${theme.input}`}
                      required
                    />
                  </div>

                  <div>
                    <label
                      className={`mb-1 block text-xs font-semibold uppercase ${theme.label}`}
                    >
                      Estado
                    </label>
                    <select
                      value={form.estado}
                      onChange={(e) =>
                        setForm({ ...form, estado: e.target.value })
                      }
                      className={`w-full rounded-xl border p-2.5 text-xs outline-none focus:border-orange-500 ${theme.input}`}
                    >
                      {ESTADOS.map((est) => (
                        <option key={est} value={est}>
                          {est}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      className={`mb-1 block text-xs font-semibold uppercase ${theme.label}`}
                    >
                      Fotos (Máx. 2)
                    </label>
                    <label
                      className={`flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed p-2.5 text-xs font-bold hover:border-orange-500 ${theme.subCard}`}
                    >
                      <Upload className="h-3.5 w-3.5 text-orange-500" />
                      <span>Subir ({fotosForm.length}/2)</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleFotosUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      className={`mb-1 block text-xs font-semibold uppercase ${theme.label}`}
                    >
                      Transmisión
                    </label>
                    <select
                      value={form.transmisión}
                      onChange={(e) =>
                        setForm({ ...form, transmisión: e.target.value })
                      }
                      className={`w-full rounded-xl border p-2.5 text-xs outline-none focus:border-orange-500 ${theme.input}`}
                    >
                      {TRANSMISIONES.map((tr) => (
                        <option key={tr} value={tr}>
                          {tr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      className={`mb-1 block text-xs font-semibold uppercase ${theme.label}`}
                    >
                      Combustible
                    </label>
                    <select
                      value={form.combustible}
                      onChange={(e) =>
                        setForm({ ...form, combustible: e.target.value })
                      }
                      className={`w-full rounded-xl border p-2.5 text-xs outline-none focus:border-orange-500 ${theme.input}`}
                    >
                      {COMBUSTIBLES.map((cb) => (
                        <option key={cb} value={cb}>
                          {cb}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      className={`mb-1 block text-xs font-semibold uppercase ${theme.label}`}
                    >
                      Pasajeros
                    </label>
                    <input
                      type="number"
                      min="1"
                      max="15"
                      value={form.pasajeros}
                      onChange={(e) =>
                        setForm({ ...form, pasajeros: e.target.value })
                      }
                      className={`w-full rounded-xl border p-2.5 text-xs outline-none focus:border-orange-500 ${theme.input}`}
                    />
                  </div>
                </div>

                <div className={`rounded-xl border p-4 ${theme.subCard}`}>
                  <span className="flex items-center gap-2 text-xs font-bold text-orange-500 uppercase">
                    <Calendar className="h-4 w-4" /> Registrar Fechas Ocupadas
                    (+1 día de margen automático)
                  </span>

                  <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label
                        className={`mb-1 block text-[10px] uppercase ${theme.label}`}
                      >
                        Desde:
                      </label>
                      <input
                        type="date"
                        value={reservaDesde}
                        onChange={(e) => setReservaDesde(e.target.value)}
                        className={`w-full rounded-xl border p-2 text-xs outline-none focus:border-orange-500 ${theme.dateInput}`}
                      />
                    </div>

                    <div>
                      <label
                        className={`mb-1 block text-[10px] uppercase ${theme.label}`}
                      >
                        Hasta (entrega):
                      </label>
                      <input
                        type="date"
                        value={reservaHasta}
                        onChange={(e) => setReservaHasta(e.target.value)}
                        className={`w-full rounded-xl border p-2 text-xs outline-none focus:border-orange-500 ${theme.dateInput}`}
                      />
                    </div>

                    <div className="flex items-end">
                      <button
                        type="button"
                        onClick={agregarReservaAlForm}
                        className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-orange-500/40 bg-orange-500/10 text-xs font-bold text-orange-500 hover:bg-orange-500 hover:text-black"
                      >
                        <Plus className="h-3.5 w-3.5" /> Agregar Fecha
                      </button>
                    </div>
                  </div>

                  {avisoReserva && (
                    <p className="mt-2 text-xs font-semibold text-amber-500">
                      {avisoReserva}
                    </p>
                  )}

                  {Array.isArray(form.reservas) && form.reservas.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2 pt-2">
                      {form.reservas.map((r, idx) => (
                        <span
                          key={idx}
                          className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1 text-xs ${theme.card}`}
                        >
                          <Calendar className="h-3 w-3 text-orange-500" />
                          {r.desde} al {r.hasta} ·{" "}
                          <strong className="text-emerald-500">
                            Hábil: {sumarDiasISO(r.hasta, 2)}
                          </strong>
                          <button
                            type="button"
                            onClick={() => quitarReserva(idx)}
                            className="text-neutral-500 hover:text-red-500"
                            title="Quitar rango"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {fotosForm.length > 0 && (
                  <div className="space-y-2 pt-1">
                    <div
                      className={`flex flex-wrap items-center justify-between gap-2 text-[11px] ${theme.muted}`}
                    >
                      <span>
                        Peso estimado en BD:{" "}
                        <strong
                          className={
                            pesoActualKb > 700
                              ? "text-amber-500"
                              : "text-emerald-500"
                          }
                        >
                          ~{pesoActualKb} KB
                        </strong>{" "}
                        / {MAX_DOCS_KB} KB máx.
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-3">
                      {fotosForm.map((foto, idx) => (
                        <div
                          key={idx}
                          className={`relative h-28 w-40 overflow-hidden rounded-xl border ${theme.subCard}`}
                        >
                          <img
                            src={foto}
                            alt={`Foto ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <span className="absolute bottom-1.5 left-1.5 rounded bg-black/75 px-1.5 py-0.5 text-[10px] font-bold text-orange-400">
                            {idx === 0 ? "Portada" : "Foto 2"}
                          </span>
                          <button
                            type="button"
                            onClick={() => quitarFoto(idx)}
                            className="absolute top-1.5 right-1.5 flex h-6 w-6 items-center justify-center rounded-full bg-black/80 text-white hover:bg-red-500"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {avisoPeso && (
                  <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-500">
                    {avisoPeso}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={guardando}
                  className="flex items-center gap-2 rounded-xl bg-orange-500 px-6 py-3 text-xs font-extrabold tracking-wider text-black uppercase transition hover:bg-orange-400"
                >
                  {guardando ? (
                    <>
                      <RefreshCw className="h-4 w-4 animate-spin" /> Guardando...
                    </>
                  ) : editandoId ? (
                    <>
                      <CheckCircle className="h-4 w-4" /> Actualizar Vehículo
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" /> Guardar en Flota
                    </>
                  )}
                </button>
              </form>
            </div>

            {/* LISTADO DE VEHÍCULOS */}
            <div className="space-y-4">
              <h3
                className={`text-xs font-extrabold tracking-widest uppercase ${theme.muted}`}
              >
                Flota Registrada ({vehiculos.length})
              </h3>

              {loading ? (
                <p className={`text-xs ${theme.muted}`}>Cargando flota...</p>
              ) : vehiculos.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-neutral-800 p-8 text-center text-xs text-neutral-500">
                  No hay vehículos registrados aún. Agrega uno usando el
                  formulario.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {vehiculos.map((v) => {
                    const portada =
                      (Array.isArray(v.imagenes) && v.imagenes[0]) ||
                      v.imagenUrl ||
                      "";
                    const cantidadFotos =
                      Array.isArray(v.imagenes) && v.imagenes.length > 0
                        ? v.imagenes.filter(Boolean).length
                        : portada
                        ? 1
                        : 0;

                    const margenVehiculo =
                      Number(gananciasPorVehiculo[v.id]) || 0;

                    return (
                      <div
                        key={v.id}
                        className={`flex flex-col justify-between overflow-hidden rounded-2xl border p-4 ${theme.card}`}
                      >
                        <div>
                          <div
                            className={`relative h-40 w-full overflow-hidden rounded-xl ${theme.subCard}`}
                          >
                            {portada ? (
                              <img
                                src={portada}
                                alt={v.marca}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <div className="flex h-full items-center justify-center text-neutral-500">
                                <Car className="h-10 w-10" />
                              </div>
                            )}
                            <span className="absolute top-2.5 left-2.5 rounded-lg bg-black/80 px-2.5 py-1 text-[10px] font-extrabold tracking-wider text-orange-400 uppercase">
                              {v.categoría || "Vehículo"}
                            </span>
                            {cantidadFotos > 1 && (
                              <span className="absolute top-2.5 right-2.5 rounded-lg bg-black/80 px-2 py-1 text-[10px] font-bold text-neutral-200">
                                {cantidadFotos} fotos
                              </span>
                            )}
                          </div>

                          <div className="mt-3.5 space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <h4 className="text-sm font-black tracking-wide uppercase">
                                {v.marca} {v.modelo}
                              </h4>
                              <span className="text-sm font-black text-orange-500">
                                ${Number(v.precioDiario) || 50}
                                <span
                                  className={`text-[10px] font-semibold ${theme.muted}`}
                                >
                                  /día
                                </span>
                              </span>
                            </div>

                            <p className={`text-[11px] ${theme.muted}`}>
                              {v.año} · {v.transmisión || "Automática"} ·{" "}
                              {v.combustible || "Gasolina"} ·{" "}
                              {v.pasajeros || 5} pas.
                            </p>

                            <p className="text-[11px] font-semibold text-emerald-500">
                              Generado: ${margenVehiculo} USD
                            </p>

                            {Array.isArray(v.reservas) &&
                              v.reservas.length > 0 && (
                                <div className="space-y-0.5 pt-1 text-[11px] text-amber-500">
                                  {v.reservas.map((r, i) => (
                                    <p key={i}>
                                      Tachado: {r.desde} al{" "}
                                      {sumarDiasISO(r.hasta, 1)} (Hábil:{" "}
                                      {sumarDiasISO(r.hasta, 2)})
                                    </p>
                                  ))}
                                </div>
                              )}
                          </div>
                        </div>

                        <div className="mt-4 space-y-2.5 border-t border-neutral-800/30 pt-3">
                          <select
                            value={v.estado || "Disponible"}
                            onChange={(e) =>
                              handleCambioEstadoRapido(v.id, e.target.value)
                            }
                            className={`w-full rounded-xl border px-3 py-2 text-xs font-bold outline-none focus:border-orange-500 ${theme.input}`}
                          >
                            {ESTADOS.map((est) => (
                              <option key={est} value={est}>
                                Estado: {est}
                              </option>
                            ))}
                          </select>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleStartEdit(v)}
                              className={`flex flex-1 items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold transition hover:border-orange-500 hover:text-orange-500 ${theme.btnSecondary}`}
                            >
                              <Edit className="h-3.5 w-3.5" />
                              <span>Editar</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDelete(v.id)}
                              className="flex items-center justify-center gap-1.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2 text-xs font-bold text-red-500 transition hover:bg-red-500 hover:text-white"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Eliminar</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}
      </section>
    </main>
  );
}