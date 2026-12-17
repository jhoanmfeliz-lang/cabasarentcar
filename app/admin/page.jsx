"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  getVehiculos,
  addVehiculo,
  updateVehiculo,
  deleteVehiculo,
  getSolicitudesAlquiler,
  eliminarSolicitudAlquiler,
} from "../../src/services/vehiculos";
import { STORAGE_RESERVAS_PENDIENTES_KEY } from "../../src/components/CarCard";
import {
  Car,
  Plus,
  Trash2,
  Edit,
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
  ChevronLeft,
  ChevronRight,
  Maximize2,
  ChevronDown,
  ChevronUp,
  CheckCircle2,
  MapPin,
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

function obtenerDiasOcupadosSet(reservas = []) {
  const ocupados = new Set();
  if (!Array.isArray(reservas)) return ocupados;

  reservas.forEach((r) => {
    if (!r?.desde || !r?.hasta) return;
    const finConBuffer = r.habilDesde
      ? sumarDiasISO(r.habilDesde, -1)
      : sumarDiasISO(r.hasta, 2);

    let actual = r.desde;
    let guard = 0;
    while (actual && actual <= finConBuffer && guard < 366) {
      ocupados.add(actual);
      actual = sumarDiasISO(actual, 1);
      guard += 1;
    }
  });

  return ocupados;
}

function obtenerDiasDelMesISO(yearMonth) {
  if (!yearMonth || !/^\d{4}-\d{2}$/.test(yearMonth)) return [];
  const [y, m] = yearMonth.split("-").map(Number);
  const totalDias = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const dias = [];
  for (let d = 1; d <= totalDias; d += 1) {
    const dd = String(d).padStart(2, "0");
    const mm = String(m).padStart(2, "0");
    dias.push({
      iso: `${y}-${mm}-${dd}`,
      numero: d,
    });
  }
  return dias;
}

function calcularPesoKb(imagenes) {
  const lista = Array.isArray(imagenes) ? imagenes.filter(Boolean) : [];
  const texto = lista.join("");
  if (!texto) return 0;
  return Math.round((texto.length * 3) / 4 / 1024);
}

function comprimirImagen(file, maxWidth = 900, calidad = 0.72) {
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
      : "h-11 w-11 sm:h-12 sm:w-12 rounded-xl p-1.5";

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
  const [mesSeleccionado, setMesSeleccionado] = useState("");

  // Calendario desplegable por vehículo (cerrado por defecto)
  const [calendarioAbiertoId, setCalendarioAbiertoId] = useState(null);
  const [mesDisponibilidad, setMesDisponibilidad] = useState("");

  // Visor en pantalla grande de fotos / vehículo
  const [visorFotos, setVisorFotos] = useState(null);

  const menuRef = useRef(null);

  useEffect(() => {
    const mesActual = new Date().toISOString().slice(0, 7);
    setMesSeleccionado(mesActual);
    setMesDisponibilidad(mesActual);
  }, []);

  useEffect(() => {
    if (!visorFotos) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") {
        setVisorFotos(null);
      } else if (e.key === "ArrowRight" && visorFotos.fotos.length > 1) {
        setVisorFotos((prev) => ({
          ...prev,
          index: (prev.index + 1) % prev.fotos.length,
        }));
      } else if (e.key === "ArrowLeft" && visorFotos.fotos.length > 1) {
        setVisorFotos((prev) => ({
          ...prev,
          index: (prev.index - 1 + prev.fotos.length) % prev.fotos.length,
        }));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [visorFotos]);

  // Estado de Calculadora
  const [calcDisplay, setCalcDisplay] = useState("0");
  const [calcPrev, setCalcPrev] = useState(null);
  const [calcOp, setCalcOp] = useState(null);
  const [calcNuevoNumero, setCalcNuevoNumero] = useState(true);

  const [vehiculos, setVehiculos] = useState([]);
  const [solicitudes, setSolicitudes] = useState([]);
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

  const cargarDatosFirebase = async () => {
    try {
      setLoading(true);
      const [dataVehiculos, dataSolicitudes] = await Promise.all([
        getVehiculos(),
        getSolicitudesAlquiler(),
      ]);
      setVehiculos(Array.isArray(dataVehiculos) ? dataVehiculos : []);
      setSolicitudes(Array.isArray(dataSolicitudes) ? dataSolicitudes : []);
    } catch (error) {
      console.error("Error al cargar datos de Firebase:", error);
    } finally {
      setLoading(false);
    }
  };

  const cargarVehiculos = async () => {
    await cargarDatosFirebase();
  };

  useEffect(() => {
    if (!autenticado) return;
    cargarLocalStorage();
    cargarDatosFirebase();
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
        const base64 = await comprimirImagen(archivo, 900, 0.72);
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

  const confirmarSolicitudAlquiler = async (solicitud) => {
    const objetivo = vehiculos.find(
      (v) =>
        v.id === solicitud.vehiculoId ||
        `${v.marca || ""} ${v.modelo || ""}`.trim().toLowerCase() ===
          `${solicitud.marca || ""} ${solicitud.modelo || ""}`
            .trim()
            .toLowerCase()
    );

    if (!objetivo) {
      alert("No se encontró el vehículo asociado a esta solicitud.");
      return;
    }

    try {
      setConfirmandoId(solicitud.id);
      const reservasActualizadas = [
        ...(Array.isArray(objetivo.reservas) ? objetivo.reservas : []),
        {
          desde: solicitud.desde,
          hasta: solicitud.hasta,
          habilDesde:
            solicitud.habilDesde || sumarDiasISO(solicitud.hasta, 2),
        },
      ];

      await updateVehiculo(objetivo.id, {
        reservas: reservasActualizadas,
        estado: "Rentado",
      });

      const monto =
        Number(solicitud.monto) ||
        (Number(solicitud.dias) || 0) * (Number(objetivo.precioDiario) || 0);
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
        solicitud.desde || new Date().toISOString().slice(0, 10)
      ).slice(0, 7);
      const nuevoRegistro = {
        id: Date.now().toString(),
        vehiculoId: objetivo.id,
        vehiculoNombre: `${objetivo.marca} ${objetivo.modelo}`.trim(),
        mes: mesIngreso,
        monto,
        desde: solicitud.desde,
        hasta: solicitud.hasta,
      };
      const nuevoHistorial = [nuevoRegistro, ...historialGanancias];
      setHistorialGanancias(nuevoHistorial);
      localStorage.setItem(
        STORAGE_HISTORIAL_GANANCIAS_KEY,
        JSON.stringify(nuevoHistorial)
      );

      await eliminarSolicitudAlquiler(solicitud.id);
      await cargarDatosFirebase();
    } catch (error) {
      console.error("Error al confirmar solicitud:", error);
    } finally {
      setConfirmandoId(null);
    }
  };

  const descartarSolicitudAlquiler = async (id) => {
    try {
      await eliminarSolicitudAlquiler(id);
      setSolicitudes((prev) => prev.filter((s) => s.id !== id));
    } catch (error) {
      console.error("Error al descartar solicitud:", error);
    }
  };

  const confirmarReservaPendiente = async (reserva) => {
    await confirmarSolicitudAlquiler(reserva);
  };

  const descartarReservaPendiente = async (id) => {
    await descartarSolicitudAlquiler(id);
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

  const diasDelMes = useMemo(
    () => obtenerDiasDelMesISO(mesDisponibilidad),
    [mesDisponibilidad]
  );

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
        header: "border-neutral-800/80 bg-[#050505]",
        card: "border-neutral-800/90 bg-[#0c0c0c]",
        subCard: "border-neutral-800/80 bg-[#141414]",
        input: "border-neutral-800 bg-[#121212] text-white",
        dateInput: "border-neutral-800/90 bg-[#121212] text-neutral-100",
        label: "text-neutral-300",
        muted: "text-neutral-400",
        btnSecondary:
          "border-neutral-800 bg-[#141414] text-neutral-200 hover:border-orange-500/60 hover:text-white",
        dropdown: "border-neutral-800 bg-[#111111] text-white",
        track: "bg-neutral-800",
      }
    : {
        page: "bg-neutral-100 text-neutral-900",
        header: "border-neutral-200 bg-white shadow-xs",
        card: "border-neutral-200 bg-white shadow-xs",
        subCard: "border-neutral-200 bg-neutral-50",
        input: "border-neutral-300 bg-white text-neutral-900",
        dateInput: "border-neutral-300 bg-white text-neutral-900",
        label: "text-neutral-700",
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
        <div className="w-full max-w-sm rounded-3xl border border-neutral-800 bg-[#0a0a0a] p-6 sm:p-7 shadow-2xl">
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
        </div>
      </main>
    );
  }

  return (
    <main
      className={`min-h-screen overflow-x-hidden transition-colors duration-200 selection:bg-orange-500 selection:text-black ${theme.page}`}
    >
      <header className={`border-b ${theme.header}`}>
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3.5 sm:gap-4 sm:px-6 sm:py-4">
          <div className="flex min-w-0 flex-1 items-center gap-3 sm:gap-3.5">
            <IsotipoAdmin size="md" darkMode={darkMode} />
            <div className="min-w-0">
              <h1 className="truncate text-sm font-black tracking-wider uppercase sm:text-lg">
                {vistaActiva === "ganancias"
                  ? "GANANCIAS Y RENDIMIENTO"
                  : "PANEL ADMINISTRATIVO"}
              </h1>
              <p
                className={`truncate text-[10px] font-bold tracking-widest uppercase ${theme.muted}`}
              >
                MARGEN DE GANANCIA: ${margenTotalFlota} USD
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
            {vistaActiva === "ganancias" && (
              <button
                type="button"
                onClick={() => setVistaActiva("flota")}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition sm:px-3.5 ${theme.btnSecondary}`}
              >
                <ArrowLeft className="h-3.5 w-3.5 text-orange-500" />
                <span>Flota</span>
              </button>
            )}

            <div ref={menuRef} className="relative">
              <button
                type="button"
                onClick={() => setMenuAbierto((prev) => !prev)}
                className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition sm:px-3.5 ${theme.btnSecondary}`}
              >
                <Menu className="h-3.5 w-3.5 text-orange-500" />
                <span>Menú</span>
              </button>

              {menuAbierto && (
                <div
                  className={`fixed inset-x-4 top-20 z-50 rounded-2xl border p-1.5 shadow-2xl sm:absolute sm:inset-x-auto sm:top-full sm:right-0 sm:mt-2 sm:w-56 ${theme.dropdown}`}
                >
                  <button
                    type="button"
                    onClick={alternarTema}
                    className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-bold transition hover:bg-orange-500/15 hover:text-orange-500"
                  >
                    {darkMode ? (
                      <>
                        <Sun className="h-4 w-4 shrink-0 text-orange-500" />
                        <span>Modo Claro</span>
                      </>
                    ) : (
                      <>
                        <Moon className="h-4 w-4 shrink-0 text-orange-500" />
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
                    <TrendingUp className="h-4 w-4 shrink-0 text-orange-500" />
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
                    <Calculator className="h-4 w-4 shrink-0 text-orange-500" />
                    <span>Calculadora</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="flex items-center gap-1.5 rounded-xl border border-red-900/60 bg-red-950/35 px-3 py-2 text-xs font-bold text-red-400 transition hover:bg-red-600 hover:text-white sm:px-3.5"
              title="Cerrar sesión"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Salir</span>
            </button>
          </div>
        </div>
      </header>

      {/* VISTA PREVIA EN PANTALLA GRANDE */}
      {visorFotos && visorFotos.fotos.length > 0 && (
        <div
          onClick={() => setVisorFotos(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-2 sm:p-6 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[95vh] w-full max-w-5xl flex-col overflow-hidden rounded-3xl border border-neutral-800 bg-[#0a0a0a] text-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-neutral-800 px-4 py-3 sm:px-6">
              <div className="min-w-0">
                <p className="truncate text-xs font-black tracking-wider text-orange-400 uppercase sm:text-sm">
                  {visorFotos.titulo || "Vista previa de foto"}
                </p>
                {visorFotos.subtitulo && (
                  <p className="truncate text-[11px] text-neutral-400">
                    {visorFotos.subtitulo}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {visorFotos.fotos.length > 1 && (
                  <span className="rounded-lg border border-neutral-800 bg-[#141414] px-2.5 py-1 text-xs font-bold text-neutral-300">
                    {visorFotos.index + 1} / {visorFotos.fotos.length}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => setVisorFotos(null)}
                  className="rounded-xl border border-neutral-800 bg-[#141414] p-2 text-neutral-300 transition hover:border-orange-500 hover:text-orange-400"
                  aria-label="Cerrar visor"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="relative flex min-h-[320px] flex-1 items-center justify-center bg-[#050505] p-3 sm:p-6">
              <img
                src={visorFotos.fotos[visorFotos.index % visorFotos.fotos.length]}
                alt={visorFotos.titulo || "Foto del vehículo"}
                className="max-h-[75vh] w-auto max-w-full rounded-2xl object-contain"
              />

              {visorFotos.fotos.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setVisorFotos((prev) => ({
                        ...prev,
                        index:
                          (prev.index - 1 + prev.fotos.length) %
                          prev.fotos.length,
                      }))
                    }
                    className="absolute top-1/2 left-3 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/75 text-white transition hover:border-orange-500 hover:text-orange-400"
                    aria-label="Foto anterior"
                  >
                    <ChevronLeft className="h-5 w-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setVisorFotos((prev) => ({
                        ...prev,
                        index: (prev.index + 1) % prev.fotos.length,
                      }))
                    }
                    className="absolute top-1/2 right-3 -translate-y-1/2 flex h-10 w-10 items-center justify-center rounded-full border border-white/15 bg-black/75 text-white transition hover:border-orange-500 hover:text-orange-400"
                    aria-label="Foto siguiente"
                  >
                    <ChevronRight className="h-5 w-5" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CALCULADORA FLOTANTE */}
      {calculadoraFlotante && (
        <div
          className={`fixed right-3 bottom-3 left-3 z-40 rounded-2xl border p-4 shadow-2xl sm:right-5 sm:bottom-5 sm:left-auto sm:w-72 ${theme.card}`}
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
                      : `${theme.subCard} hover:border-orange-500`
                  }`}
                >
                  {btn}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleCalcEqual}
              className="col-span-4 mt-1 rounded-xl bg-orange-500 py-2.5 text-xs font-black tracking-wider text-black uppercase transition hover:bg-orange-400"
            >
              = Calcular
            </button>
          </div>
        </div>
      )}

      <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
        {vistaActiva === "ganancias" ? (
          <section className="space-y-6">
            <div
              className={`flex flex-wrap items-center justify-between gap-4 rounded-3xl border p-5 sm:p-6 ${theme.card}`}
            >
              <div>
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-orange-500 uppercase">
                  <BarChart3 className="h-3.5 w-3.5" /> Reporte Mensual
                </span>
                <h2 className="mt-1 text-lg font-black tracking-wide uppercase sm:text-xl">
                  Ganancias del Mes
                </h2>
                <p className={`text-xs ${theme.muted}`}>
                  Ingresos confirmados por reservas y rendimiento por vehículo.
                </p>
              </div>

              <div className="flex items-center gap-2.5">
                <label
                  htmlFor="mes-ganancias"
                  className={`text-xs font-bold uppercase ${theme.label}`}
                >
                  Mes:
                </label>
                <input
                  id="mes-ganancias"
                  type="month"
                  value={mesSeleccionado}
                  onChange={(e) => setMesSeleccionado(e.target.value)}
                  className={`rounded-xl border px-3 py-2 text-xs font-bold outline-none focus:border-orange-500 ${theme.dateInput}`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className={`rounded-2xl border p-5 ${theme.card}`}>
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[11px] font-bold uppercase ${theme.muted}`}
                  >
                    Total Generado ({mesSeleccionado || "Mes"})
                  </span>
                  <DollarSign className="h-4 w-4 text-orange-500" />
                </div>
                <p className="mt-2 text-2xl font-black text-orange-500">
                  ${resumenMensual.totalMes} USD
                </p>
                <p className={`mt-1 text-[11px] ${theme.muted}`}>
                  {resumenMensual.cantidadRentas} renta(s) confirmada(s)
                </p>
              </div>

              <div className={`rounded-2xl border p-5 ${theme.card}`}>
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[11px] font-bold uppercase ${theme.muted}`}
                  >
                    Promedio por Renta
                  </span>
                  <TrendingUp className="h-4 w-4 text-emerald-500" />
                </div>
                <p className="mt-2 text-2xl font-black">
                  ${resumenMensual.promedioRenta} USD
                </p>
                <p className={`mt-1 text-[11px] ${theme.muted}`}>
                  Margen total flota: ${margenTotalFlota} USD
                </p>
              </div>

              <div className={`rounded-2xl border p-5 ${theme.card}`}>
                <div className="flex items-center justify-between">
                  <span
                    className={`text-[11px] font-bold uppercase ${theme.muted}`}
                  >
                    Vehículo Líder del Mes
                  </span>
                  <Award className="h-4 w-4 text-amber-400" />
                </div>
                <p className="mt-2 truncate text-lg font-black">
                  {resumenMensual.vehiculoLider
                    ? resumenMensual.vehiculoLider.nombre
                    : "Sin rentas aún"}
                </p>
                <p className={`mt-1 text-[11px] ${theme.muted}`}>
                  {resumenMensual.vehiculoLider
                    ? `$${resumenMensual.vehiculoLider.generadoMes} USD en el mes`
                    : "Confirma una solicitud para ver métricas"}
                </p>
              </div>
            </div>

            <div className={`rounded-3xl border p-5 sm:p-6 ${theme.card}`}>
              <h3 className="mb-4 text-sm font-black tracking-wider uppercase">
                Rendimiento por Vehículo
              </h3>

              {resumenMensual.porVehiculo.length === 0 ? (
                <p className={`text-xs ${theme.muted}`}>
                  No hay vehículos registrados todavía.
                </p>
              ) : (
                <div className="space-y-4">
                  {resumenMensual.porVehiculo.map((item) => (
                    <div
                      key={item.id}
                      className={`rounded-2xl border p-4 ${theme.subCard}`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-black">
                            {item.nombre}{" "}
                            {item.año ? (
                              <span className={`font-semibold ${theme.muted}`}>
                                ({item.año})
                              </span>
                            ) : null}
                          </p>
                          <p className={`text-[11px] ${theme.muted}`}>
                            {item.categoria} · Histórico acumulado: $
                            {item.generadoHistorico} USD
                          </p>
                        </div>

                        <div className="text-right">
                          <p className="text-sm font-black text-orange-500">
                            ${item.generadoMes} USD
                          </p>
                          <p className={`text-[11px] font-bold ${theme.muted}`}>
                            {item.porcentajeMes}% del mes
                          </p>
                        </div>
                      </div>

                      <div
                        className={`mt-2.5 h-2 w-full overflow-hidden rounded-full ${theme.track}`}
                      >
                        <div
                          className="h-full rounded-full bg-orange-500 transition-all duration-300"
                          style={{
                            width: `${Math.min(100, Math.max(0, item.porcentajeMes))}%`,
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
        ) : (
          <div className="space-y-8">
            {/* SOLICITUDES DE ALQUILER Y AGENDA (FIRESTORE: solicitudes_alquiler) */}
            <section className={`rounded-3xl border p-5 sm:p-6 ${theme.card}`}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold tracking-widest text-orange-500 uppercase">
                    <Calendar className="h-3.5 w-3.5" /> Bandeja en tiempo real
                  </span>
                  <h2 className="mt-0.5 text-base font-black tracking-wider uppercase sm:text-lg">
                    Solicitudes de Alquiler y Agenda ({solicitudes.length})
                  </h2>
                </div>

                <button
                  type="button"
                  onClick={cargarDatosFirebase}
                  className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition ${theme.btnSecondary}`}
                >
                  <RefreshCw className="h-3.5 w-3.5 text-orange-500" />
                  <span>Actualizar</span>
                </button>
              </div>

              {solicitudes.length === 0 ? (
                <p className={`text-xs ${theme.muted}`}>
                  No hay solicitudes pendientes en Firestore por el momento.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                  {solicitudes.map((sol) => (
                    <div
                      key={sol.id}
                      className={`flex flex-col justify-between gap-4 rounded-2xl border p-4 ${theme.subCard}`}
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-black uppercase">
                              {sol.marca} {sol.modelo}{" "}
                              {sol.año ? (
                                <span className={`font-semibold ${theme.muted}`}>
                                  {sol.año}
                                </span>
                              ) : null}
                            </p>
                            <p className="text-xs font-bold text-orange-400">
                              {sol.desde} → {sol.hasta}
                              {sol.dias ? ` (${sol.dias} días)` : ""}
                            </p>
                          </div>

                          <span className="rounded-full bg-orange-500/15 px-2.5 py-0.5 text-xs font-black text-orange-400">
                            ${Number(sol.monto) || 0} USD
                          </span>
                        </div>

                        {sol.lugarEntrega && (
                          <p
                            className={`flex items-center gap-1 text-xs ${theme.muted}`}
                          >
                            <MapPin className="h-3.5 w-3.5 shrink-0 text-orange-500" />
                            <span>Entrega: {sol.lugarEntrega}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={confirmandoId === sol.id}
                          onClick={() => confirmarSolicitudAlquiler(sol)}
                          className="flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 py-2 text-xs font-black text-black uppercase transition hover:bg-emerald-400 disabled:opacity-60"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>
                            {confirmandoId === sol.id
                              ? "Confirmando..."
                              : "Confirmar Renta"}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => descartarSolicitudAlquiler(sol.id)}
                          className="flex items-center justify-center gap-1 rounded-xl border border-red-900/60 bg-red-950/30 px-3 py-2 text-xs font-bold text-red-400 transition hover:bg-red-600 hover:text-white"
                        >
                          <X className="h-3.5 w-3.5" />
                          <span>Descartar</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* FORMULARIO AGREGAR / EDITAR VEHÍCULO */}
            <section className={`rounded-3xl border p-5 sm:p-6 ${theme.card}`}>
              <div className="mb-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Plus className="h-5 w-5 text-orange-500" />
                  <h2 className="text-base font-black tracking-wider uppercase sm:text-lg">
                    {editandoId
                      ? "Editar Vehículo"
                      : "Agregar Nuevo Vehículo"}
                  </h2>
                </div>

                {editandoId && (
                  <button
                    type="button"
                    onClick={resetForm}
                    className={`flex items-center gap-1 rounded-xl border px-3 py-1.5 text-xs font-bold ${theme.btnSecondary}`}
                  >
                    <X className="h-3.5 w-3.5" />
                    <span>Cancelar edición</span>
                  </button>
                )}
              </div>

              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div>
                    <label
                      className={`mb-1 block text-xs font-bold uppercase ${theme.label}`}
                    >
                      Marca
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej: Toyota"
                      value={form.marca}
                      onChange={(e) =>
                        setForm({ ...form, marca: e.target.value })
                      }
                      className={`w-full rounded-xl border p-2.5 text-xs outline-none focus:border-orange-500 ${theme.input}`}
                    />
                  </div>

                  <div>
                    <label
                      className={`mb-1 block text-xs font-bold uppercase ${theme.label}`}
                    >
                      Modelo
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej: Corolla"
                      value={form.modelo}
                      onChange={(e) =>
                        setForm({ ...form, modelo: e.target.value })
                      }
                      className={`w-full rounded-xl border p-2.5 text-xs outline-none focus:border-orange-500 ${theme.input}`}
                    />
                  </div>

                  <div>
                    <label
                      className={`mb-1 block text-xs font-bold uppercase ${theme.label}`}
                    >
                      Año
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: 2023"
                      value={form.año}
                      onChange={(e) =>
                        setForm({ ...form, año: e.target.value })
                      }
                      className={`w-full rounded-xl border p-2.5 text-xs outline-none focus:border-orange-500 ${theme.input}`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <label
                      className={`mb-1 block text-xs font-bold uppercase ${theme.label}`}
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
                      {CATEGORIAS.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      className={`mb-1 block text-xs font-bold uppercase ${theme.label}`}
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
                      className={`mb-1 block text-xs font-bold uppercase ${theme.label}`}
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
                      {COMBUSTIBLES.map((comb) => (
                        <option key={comb} value={comb}>
                          {comb}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label
                      className={`mb-1 block text-xs font-bold uppercase ${theme.label}`}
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

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label
                      className={`mb-1 block text-xs font-bold uppercase ${theme.label}`}
                    >
                      Precio Diario (USD)
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      required
                      value={form.precioDiario}
                      onChange={(e) =>
                        setForm({ ...form, precioDiario: e.target.value })
                      }
                      className={`w-full rounded-xl border p-2.5 text-xs outline-none focus:border-orange-500 ${theme.input}`}
                    />
                  </div>

                  <div>
                    <label
                      className={`mb-1 block text-xs font-bold uppercase ${theme.label}`}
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
                </div>

                {/* FOTOS DEL VEHÍCULO (MÁXIMO 2) */}
                <div className={`rounded-2xl border p-4 ${theme.subCard}`}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-black uppercase">
                        Fotos del Vehículo ({fotosForm.length}/2)
                      </p>
                      <p className={`text-[11px] ${theme.muted}`}>
                        Peso estimado: ~{pesoActualKb} KB / {MAX_DOCS_KB} KB
                      </p>
                    </div>

                    <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-orange-500/15 px-3 py-2 text-xs font-bold text-orange-400 transition hover:bg-orange-500 hover:text-black">
                      <Upload className="h-3.5 w-3.5" />
                      <span>Subir foto</span>
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={handleFotosUpload}
                        className="hidden"
                      />
                    </label>
                  </div>

                  {avisoPeso && (
                    <p className="mt-2 text-xs font-semibold text-amber-400">
                      {avisoPeso}
                    </p>
                  )}

                  {fotosForm.length > 0 && (
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:w-80">
                      {fotosForm.map((src, idx) => (
                        <div
                          key={`${idx}-${src.slice(0, 20)}`}
                          className="group relative h-24 overflow-hidden rounded-xl border border-neutral-700"
                        >
                          <img
                            src={src}
                            alt={`Foto ${idx + 1}`}
                            className="h-full w-full object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => quitarFoto(idx)}
                            className="absolute top-1.5 right-1.5 rounded-lg bg-black/75 p-1 text-red-400 transition hover:bg-red-600 hover:text-white"
                            title="Quitar foto"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* BLOQUEO MANUAL DE FECHAS */}
                <div className={`rounded-2xl border p-4 ${theme.subCard}`}>
                  <p className="mb-3 text-xs font-black uppercase">
                    Bloquear Fechas / Reservas Manuales
                  </p>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
                    <div>
                      <label
                        className={`mb-1 block text-[11px] font-bold uppercase ${theme.label}`}
                      >
                        Desde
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
                        className={`mb-1 block text-[11px] font-bold uppercase ${theme.label}`}
                      >
                        Hasta
                      </label>
                      <input
                        type="date"
                        value={reservaHasta}
                        onChange={(e) => setReservaHasta(e.target.value)}
                        className={`w-full rounded-xl border p-2 text-xs outline-none focus:border-orange-500 ${theme.dateInput}`}
                      />
                    </div>

                    <button
                      type="button"
                      onClick={agregarReservaAlForm}
                      className={`rounded-xl border px-3.5 py-2 text-xs font-bold transition ${theme.btnSecondary}`}
                    >
                      Agregar rango
                    </button>
                  </div>

                  {avisoReserva && (
                    <p className="mt-2 text-xs font-semibold text-amber-400">
                      {avisoReserva}
                    </p>
                  )}

                  {Array.isArray(form.reservas) && form.reservas.length > 0 && (
                    <div className="mt-3 flex flex-wrap gap-2">
                      {form.reservas.map((r, idx) => (
                        <span
                          key={`${r.desde}-${r.hasta}-${idx}`}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-orange-500/30 bg-orange-500/10 px-3 py-1.5 text-xs font-bold text-orange-300"
                        >
                          <span>
                            {r.desde} → {r.hasta}
                          </span>
                          <button
                            type="button"
                            onClick={() => quitarReserva(idx)}
                            className="text-neutral-300 hover:text-red-400"
                            aria-label="Quitar rango"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={guardando}
                  className="w-full rounded-2xl bg-orange-500 py-3.5 text-xs font-black tracking-wider text-black uppercase transition hover:bg-orange-400 disabled:opacity-60"
                >
                  {guardando
                    ? "Guardando..."
                    : editandoId
                    ? "Guardar Cambios del Vehículo"
                    : "Publicar Vehículo en Flota"}
                </button>
              </form>
            </section>

            {/* FLOTA REGISTRADA */}
            <section className={`rounded-3xl border p-5 sm:p-6 ${theme.card}`}>
              <div className="mb-5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Car className="h-5 w-5 text-orange-500" />
                  <h2 className="text-base font-black tracking-wider uppercase sm:text-lg">
                    Flota Registrada ({vehiculos.length})
                  </h2>
                </div>
              </div>

              {loading ? (
                <p className={`text-xs ${theme.muted}`}>Cargando flota...</p>
              ) : vehiculos.length === 0 ? (
                <p className={`text-xs ${theme.muted}`}>
                  No hay vehículos registrados todavía.
                </p>
              ) : (
                <div className="space-y-4">
                  {vehiculos.map((v) => {
                    const fotosVehiculo =
                      Array.isArray(v.imagenes) && v.imagenes.length > 0
                        ? v.imagenes.filter(Boolean)
                        : v.imagenUrl
                        ? [v.imagenUrl]
                        : [];
                    const calendarioAbierto = calendarioAbiertoId === v.id;
                    const ocupadosSet = obtenerDiasOcupadosSet(v.reservas);

                    return (
                      <div
                        key={v.id}
                        className={`rounded-2xl border p-4 ${theme.subCard}`}
                      >
                        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                          <div className="flex items-center gap-3.5">
                            <div className="relative h-16 w-24 shrink-0 overflow-hidden rounded-xl border border-neutral-700 bg-[#0a0a0a]">
                              {fotosVehiculo[0] ? (
                                <img
                                  src={fotosVehiculo[0]}
                                  alt={`${v.marca} ${v.modelo}`}
                                  className="h-full w-full object-cover"
                                />
                              ) : (
                                <div className="flex h-full w-full items-center justify-center text-[10px] text-neutral-500">
                                  Sin foto
                                </div>
                              )}
                              {fotosVehiculo.length > 0 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setVisorFotos({
                                      fotos: fotosVehiculo,
                                      index: 0,
                                      titulo: `${v.marca} ${v.modelo}`,
                                      subtitulo: v.año || "",
                                    })
                                  }
                                  className="absolute right-1 bottom-1 rounded-md bg-black/75 p-1 text-white hover:text-orange-400"
                                  title="Ver en pantalla grande"
                                >
                                  <Maximize2 className="h-3 w-3" />
                                </button>
                              )}
                            </div>

                            <div>
                              <h3 className="text-sm font-black uppercase">
                                {v.marca} {v.modelo}{" "}
                                {v.año ? (
                                  <span className={`font-semibold ${theme.muted}`}>
                                    ({v.año})
                                  </span>
                                ) : null}
                              </h3>
                              <p className={`text-xs ${theme.muted}`}>
                                {v.categoría || "Vehículo"} · $
                                {Number(v.precioDiario) || 0}/día ·{" "}
                                {Array.isArray(v.reservas)
                                  ? v.reservas.length
                                  : 0}{" "}
                                reserva(s)
                              </p>
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={v.estado || "Disponible"}
                              onChange={(e) =>
                                handleCambioEstadoRapido(v.id, e.target.value)
                              }
                              className={`rounded-xl border px-2.5 py-1.5 text-xs font-bold outline-none focus:border-orange-500 ${theme.input}`}
                            >
                              {ESTADOS.map((est) => (
                                <option key={est} value={est}>
                                  {est}
                                </option>
                              ))}
                            </select>

                            <button
                              type="button"
                              onClick={() =>
                                setCalendarioAbiertoId(
                                  calendarioAbierto ? null : v.id
                                )
                              }
                              className={`flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${theme.btnSecondary}`}
                            >
                              <Calendar className="h-3.5 w-3.5 text-orange-500" />
                              <span>Agenda</span>
                              {calendarioAbierto ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>

                            <button
                              type="button"
                              onClick={() => handleStartEdit(v)}
                              className={`flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition ${theme.btnSecondary}`}
                            >
                              <Edit className="h-3.5 w-3.5 text-orange-500" />
                              <span>Editar</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleDelete(v.id)}
                              className="flex items-center gap-1 rounded-xl border border-red-900/60 bg-red-950/30 px-2.5 py-1.5 text-xs font-bold text-red-400 transition hover:bg-red-600 hover:text-white"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              <span>Eliminar</span>
                            </button>
                          </div>
                        </div>

                        {calendarioAbierto && (
                          <div className="mt-4 border-t border-neutral-800/50 pt-4">
                            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                              <span className="text-xs font-black text-orange-400 uppercase">
                                Disponibilidad del vehículo
                              </span>
                              <input
                                type="month"
                                value={mesDisponibilidad}
                                onChange={(e) =>
                                  setMesDisponibilidad(e.target.value)
                                }
                                className={`rounded-xl border px-2.5 py-1 text-xs font-bold outline-none focus:border-orange-500 ${theme.dateInput}`}
                              />
                            </div>

                            <div className="grid grid-cols-7 gap-1.5 text-center text-xs">
                              {diasDelMes.map((dia) => {
                                const ocupado = ocupadosSet.has(dia.iso);
                                return (
                                  <div
                                    key={dia.iso}
                                    title={
                                      ocupado
                                        ? `${dia.iso} — Ocupado`
                                        : `${dia.iso} — Disponible`
                                    }
                                    className={`rounded-lg py-1.5 text-[11px] font-bold ${
                                      ocupado
                                        ? "bg-red-500/20 text-red-400 line-through"
                                        : "bg-emerald-500/10 text-emerald-400"
                                    }`}
                                  >
                                    {dia.numero}
                                  </div>
                                );
                              })}
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </main>
  );
}