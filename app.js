
import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

// =====================================================
// CONFIGURACIÓN DE SUPABASE
// =====================================================

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

// =====================================================
// ELEMENTOS DEL DOM
// =====================================================

const form = document.querySelector("#requestForm");
const steps = [...document.querySelectorAll(".wizard-step")];
const stepLabels = [...document.querySelectorAll(".step-label")];

const backBtn = document.querySelector("#backBtn");
const nextBtn = document.querySelector("#nextBtn");
const submitBtn = document.querySelector("#submitBtn");

const formError = document.querySelector("#formError");
const successPanel = document.querySelector("#successPanel");

let currentStep = 0;
let sending = false;

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

const escapeHTML = value =>
  String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));

// =====================================================
// NOTIFICACIONES
// =====================================================

function showToast(message) {
  const toast = $("#toast");

  if (!toast) return;

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2800);
}

// =====================================================
// NAVEGACIÓN DEL FORMULARIO
// =====================================================

function setStep(index) {
  currentStep = index;

  steps.forEach((step, i) => {
    step.classList.toggle("active", i === index);
  });

  stepLabels.forEach((label, i) => {
    label.classList.toggle("active", i === index);
    label.classList.toggle("completed", i < index);
  });

  const percent = Math.round(((index + 1) / steps.length) * 100);

  if ($("#stepLabel")) {
    $("#stepLabel").textContent = `PASO ${index + 1} DE ${steps.length}`;
  }

  if ($("#progressPercent")) {
    $("#progressPercent").textContent = `${percent}%`;
  }

  if ($("#progressBar")) {
    $("#progressBar").style.width = `${percent}%`;
  }

  if (backBtn) {
    backBtn.disabled = index === 0;
  }

  if (nextBtn) {
    nextBtn.classList.toggle("hidden", index === steps.length - 1);
  }

  if (submitBtn) {
    submitBtn.classList.toggle("hidden", index !== steps.length - 1);
  }

  if (formError) {
    formError.textContent = "";
  }

  if (index === 3) {
    renderReview();
  }

  $(".wizard-card")?.scrollIntoView({
    behavior: "smooth",
    block: "start"
  });
}

// =====================================================
// VALIDACIÓN DE CAMPOS
// =====================================================

function fieldError(input, message) {
  if (!input) return;

  const field = input.closest(".field");

  if (field) {
    field.classList.toggle("invalid", !!message);

    const error = $(".field-error", field);

    if (error) {
      error.textContent = message || "";
    }
  }
}

function validateStep(index) {
  if (formError) {
    formError.textContent = "";
  }

  let valid = true;

  // PASO 1: DATOS PERSONALES
  if (index === 0) {
    const name = $('[name="nombre"]');
    const doc = $('[name="documento"]');
    const phone = $('[name="telefono"]');
    const email = $('[name="correo"]');

    if (!name || !doc || !phone || !email) {
      if (formError) {
        formError.textContent = "No se encontraron todos los campos del formulario.";
      }
      return false;
    }

    [
      [
        name,
        name.value.trim().length >= 5
          ? ""
          : "Escribe tu nombre y apellidos."
      ],
      [
        doc,
        /^[0-9]{8,12}$/.test(doc.value.trim())
          ? ""
          : "Ingresa un documento válido de 8 a 12 dígitos."
      ],
      [
        phone,
        /^[+0-9 ()-]{7,20}$/.test(phone.value.trim())
          ? ""
          : "Ingresa un teléfono válido."
      ],
      [
        email,
        !email.value.trim() ||
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.value.trim())
          ? ""
          : "Revisa el formato del correo."
      ]
    ].forEach(([el, msg]) => {
      fieldError(el, msg);
      if (msg) valid = false;
    });
  }

  // PASO 2: UBICACIÓN Y COMPOSICIÓN FAMILIAR
  if (index === 1) {
    const district = $('[name="distrito"]');
    const province = $('[name="provincia"]');
    const address = $('[name="direccion"]');

    if (!district || !province || !address) {
      if (formError) {
        formError.textContent = "No se encontraron todos los campos de ubicación.";
      }
      return false;
    }

    [
      [
        district,
        district.value.trim()
          ? ""
          : "Indica tu distrito o localidad."
      ],
      [
        province,
        province.value.trim()
          ? ""
          : "Indica tu provincia."
      ],
      [
        address,
        address.value.trim().length >= 5
          ? ""
          : "Escribe una dirección o referencia más completa."
      ]
    ].forEach(([el, msg]) => {
      fieldError(el, msg);
      if (msg) valid = false;
    });

    if (!validateHousehold()) {
      valid = false;
      $("#householdAlert")?.classList.add("visible");
    }
  }

  // PASO 3: NECESIDADES
  if (
    index === 2 &&
    $$('input[name="necesidades"]:checked').length === 0
  ) {
    if (formError) {
      formError.textContent =
        "Selecciona al menos un tipo de apoyo para continuar.";
    }

    valid = false;
  }

  if (!valid && formError && !formError.textContent) {
    formError.textContent =
      "Revisa los campos señalados antes de continuar.";
  }

  return valid;
}

// =====================================================
// EVENTOS DE NAVEGACIÓN
// =====================================================

nextBtn?.addEventListener("click", () => {
  if (validateStep(currentStep)) {
    setStep(Math.min(currentStep + 1, 3));
  }
});

backBtn?.addEventListener("click", () => {
  setStep(Math.max(currentStep - 1, 0));
});

stepLabels.forEach((label, i) => {
  label.addEventListener("click", () => {
    if (i < currentStep) {
      setStep(i);
    }
  });
});

$$("input, select, textarea", form).forEach(el => {
  el.addEventListener("input", () => fieldError(el, ""));
});

// =====================================================
// CONTADORES DE PERSONAS
// =====================================================

function updateCounter(name, value) {
  const input = $(`[name="${name}"]`);
  const output = $(`#${name}Output`);

  // Actualizar el campo si existe.
  if (input) {
    input.value = String(value);
  }

  // Actualizar el contador visual únicamente si existe.
  if (output) {
    output.textContent = String(value);
  }
}

// Contador de integrantes del hogar.
$$("[data-counter]").forEach(button => {
  button.addEventListener("click", () => {
    const input = $('[name="integrantes"]');

    if (!input) return;

    const next = Math.max(
      1,
      Math.min(
        30,
        Number(input.value) +
        (button.dataset.counter === "mas" ? 1 : -1)
      )
    );

    updateCounter("integrantes", next);
    validateHousehold();
  });
});

// Contadores de menores, adultos mayores y movilidad reducida.
$$("[data-count]").forEach(button => {
  button.addEventListener("click", () => {
    const name = button.dataset.count;
    const input = $(`[name="${name}"]`);
    const totalInput = $('[name="integrantes"]');

    if (!input || !totalInput) return;

    const max = Number(totalInput.value);

    const next = Math.max(
      0,
      Math.min(
        max,
        Number(input.value) + Number(button.dataset.delta)
      )
    );

    updateCounter(name, next);
    validateHousehold();
  });
});

// =====================================================
// VALIDACIÓN DE COMPOSICIÓN FAMILIAR
// =====================================================

function validateHousehold() {
  const totalInput = $('[name="integrantes"]');

  if (!totalInput) return false;

  const total = Number(totalInput.value);

  const campos = ["menores", "mayores", "movilidad"];

  const valid = campos.every(name => {
    const input = $(`[name="${name}"]`);

    return input && Number(input.value) <= total;
  });

  $("#householdAlert")?.classList.toggle("visible", !valid);

  return valid;
}

// =====================================================
// CONTADOR DE CARACTERES
// =====================================================

$('[name="descripcion"]')?.addEventListener("input", event => {
  const counter = $("#charCount");

  if (counter) {
    counter.textContent = event.target.value.length;
  }
});

// =====================================================
// OBTENER DATOS DEL FORMULARIO
// =====================================================

function formDataObject() {
  const fd = new FormData(form);

  const consentimientoInput = $('[name="consentimiento"]');

  return {
    nombre: (fd.get("nombre") || "").trim(),

    documento: (fd.get("documento") || "").trim(),

    telefono: (fd.get("telefono") || "").trim(),

    correo: (fd.get("correo") || "").trim() || null,

    medio_contacto: fd.get("medio_contacto") || "WhatsApp",

    integrantes: Number(fd.get("integrantes")),

    menores: Number(fd.get("menores")),

    adultos_mayores: Number(fd.get("mayores")),

    movilidad_reducida: Number(fd.get("movilidad")),

    distrito: (fd.get("distrito") || "").trim(),

    provincia: (fd.get("provincia") || "").trim(),

    direccion: (fd.get("direccion") || "").trim(),

    necesidades: fd.getAll("necesidades"),

    descripcion: (fd.get("descripcion") || "").trim() || null,

    consentimiento: Boolean(consentimientoInput?.checked)
  };
}

// =====================================================
// RESUMEN DE LA SOLICITUD
// =====================================================

function renderReview() {
  const d = formDataObject();

  const item = (label, value) => `
    <div class="review-item">
      <small>${label}</small>
      <b>${escapeHTML(value || "No indicado")}</b>
    </div>
  `;

  const reviewSummary = $("#reviewSummary");

  if (!reviewSummary) return;

  reviewSummary.innerHTML = `
    <div class="review-block">

      <div class="review-block-head">
        <b>Datos de contacto</b>
        <button type="button" data-edit="0">Editar</button>
      </div>

      <div class="review-grid">
        ${item("Nombre", d.nombre)}
        ${item("Documento", d.documento)}
        ${item("Teléfono", d.telefono)}
        ${item("Correo", d.correo || "No proporcionado")}
      </div>

    </div>

    <div class="review-block">

      <div class="review-block-head">
        <b>Composición y ubicación</b>
        <button type="button" data-edit="1">Editar</button>
      </div>

      <div class="review-grid">
        ${item("Integrantes", d.integrantes)}
        ${item("Menores", d.menores)}
        ${item("Adultos mayores", d.adultos_mayores)}
        ${item("Movilidad reducida", d.movilidad_reducida)}
        ${item("Distrito", d.distrito)}
        ${item("Provincia", d.provincia)}
        ${item("Dirección", d.direccion)}
      </div>

    </div>

    <div class="review-block">

      <div class="review-block-head">
        <b>Apoyo solicitado</b>
        <button type="button" data-edit="2">Editar</button>
      </div>

      <p class="review-needs">
        ${d.necesidades.map(n => `
          <span>${escapeHTML(n)}</span>
        `).join("")}
      </p>

      ${
        d.descripcion
          ? `<p class="review-description">${escapeHTML(d.descripcion)}</p>`
          : ""
      }

    </div>
  `;

  $$("[data-edit]", reviewSummary).forEach(button => {
    button.addEventListener("click", () => {
      setStep(Number(button.dataset.edit));
    });
  });
}

// =====================================================
// REGISTRAR SOLICITUD EN SUPABASE
// =====================================================

form?.addEventListener("submit", async event => {
  event.preventDefault();

  if (sending) return;

  if (!form.reportValidity()) return;

  const payload = formDataObject();

  // Verificar consentimiento.
  if (!payload.consentimiento) {
    if (formError) {
      formError.textContent =
        "Debes confirmar la autorización para enviar la solicitud.";
    }

    return;
  }

  // Verificar composición familiar.
  if (!validateHousehold()) {
    setStep(1);
    return;
  }

  sending = true;

  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.innerHTML =
      '<span class="spinner"></span> Enviando...';
  }

  if (formError) {
    formError.textContent = "";
  }

  try {
    // IMPORTANTE:
    // Ahora utilizamos la función RPC creada en Supabase.
    // Ya no consultamos directamente la tabla solicitudes.

    const { data, error } = await supabase.rpc(
      "registrar_solicitud",
      {
        p_datos: payload
      }
    );

    if (error) {
      throw error;
    }

    if (
      !data ||
      data.exito !== true ||
      !data.codigo_seguimiento
    ) {
      throw new Error(
        "El servidor no devolvió un código de seguimiento válido."
      );
    }

    // Ocultar formulario.
    form.classList.add("hidden");

    // Preparar fecha.
    const date = new Date(data.created_at).toLocaleString(
      "es-PE",
      {
        dateStyle: "long",
        timeStyle: "short"
      }
    );

    // Mostrar confirmación.
    if (!successPanel) {
      throw new Error(
        "No se encontró el panel de confirmación en el HTML."
      );
    }

    successPanel.classList.remove("hidden");

    successPanel.innerHTML = `
      <div class="success-mark">✓</div>

      <span class="eyebrow">
        REGISTRO COMPLETADO
      </span>

      <h2>Tu solicitud ya está en camino.</h2>

      <p>
        Hemos recibido la información.
        Guarda tu código: lo necesitarás para consultar
        el avance de tu caso.
      </p>

      <div class="generated-code">
        <span>${escapeHTML(data.codigo_seguimiento)}</span>

        <button type="button" id="copyCode">
          Copiar código
        </button>
      </div>

      <div class="success-details">
        <span>✓</span>

        <div>
          <b>Solicitud registrada</b>
          <small>${escapeHTML(date)}</small>
        </div>
      </div>

      <div class="success-next">
        <b>¿Qué sigue ahora?</b>

        <p>
          El equipo revisará tu información.
          La evaluación no significa que el apoyo esté aprobado;
          podrás consultar cualquier actualización con tu código.
        </p>
      </div>

      <button type="button" class="btn-finish" id="goTracking">
        Consultar mi solicitud <span>→</span>
      </button>
    `;

    // Copiar código.
    $("#copyCode")?.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(
          data.codigo_seguimiento
        );

        showToast("Código copiado.");
      } catch {
        showToast("Copia tu código manualmente.");
      }
    });

    // Ir a seguimiento.
    $("#goTracking")?.addEventListener("click", () => {
      const trackingInput = $("#trackingCode");

      if (trackingInput) {
        trackingInput.value = data.codigo_seguimiento;
      }

      $("#consultar")?.scrollIntoView({
        behavior: "smooth"
      });
    });

    successPanel.scrollIntoView({
      behavior: "smooth",
      block: "center"
    });

  } catch (error) {
    console.error("Error al registrar solicitud:", error);

    if (formError) {
      formError.textContent =
        error?.message?.includes("Failed to fetch")
          ? "No pudimos conectar con el servidor. Revisa tu conexión e inténtalo nuevamente."
          : `No se pudo registrar la solicitud. ${error.message || "Inténtalo nuevamente."}`;
    }

    showToast(
      "No se pudo enviar. Tus datos siguen en el formulario."
    );

  } finally {
    sending = false;

    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.innerHTML =
        'Enviar solicitud <span>✓</span>';
    }
  }
});

// =====================================================
// CONSULTAR ESTADO DE SOLICITUD
// =====================================================

$("#trackForm")?.addEventListener("submit", async event => {
  event.preventDefault();

  const input = $("#trackingCode");
  const code = input?.value.trim().toUpperCase();
  const box = $("#trackingResult");

  if (!code || !box) return;

  box.classList.remove("hidden");

  box.innerHTML = `
    <div class="loading-line">
      <span class="spinner dark"></span>
      Buscando tu solicitud...
    </div>
  `;

  try {
    const { data, error } = await supabase.rpc(
      "consultar_solicitud",
      {
        p_codigo: code
      }
    );

    if (error) {
      throw error;
    }

    if (!data || data.encontrada === false) {
      box.innerHTML = `
        <b>No encontramos ese código.</b>
        <p>
          Verifica que esté escrito correctamente.
          Ejemplo: RS-A1B2C3D4.
        </p>
      `;

      return;
    }

    const statusLabels = {
      recibida: "Solicitud recibida",
      en_revision: "En revisión",
      aprobada: "Apoyo aprobado",
      en_preparacion: "Apoyo en preparación",
      atendida: "Atención realizada",
      no_procede: "Solicitud cerrada"
    };

    const updates = (data.seguimientos || [])
      .map(u => `
        <li>
          <i></i>

          <span>
            <b>${escapeHTML(u.titulo)}</b>

            <small>
              ${escapeHTML(u.fecha)}
              ·
              ${escapeHTML(u.detalle || "")}
            </small>
          </span>
        </li>
      `)
      .join("");

    box.innerHTML = `
      <div class="tracking-found">

        <span class="tracking-check">✓</span>

        <div>
          <b>Solicitud encontrada</b>
          <small>${escapeHTML(data.codigo)}</small>
        </div>

      </div>

      <div class="tracking-status">
        <small>ESTADO ACTUAL</small>

        <b>
          ${escapeHTML(
            statusLabels[data.estado] || data.estado
          )}
        </b>
      </div>

      <p class="tracking-priority">
        Nivel de evaluación:
        <b>
          ${escapeHTML(data.prioridad || "Pendiente de evaluación")}
        </b>
      </p>

      <div class="tracking-history">

        <b>Últimas actualizaciones</b>

        ${
          updates
            ? `<ul>${updates}</ul>`
            : `
              <p>
                Tu solicitud fue registrada.
                Aún no hay novedades publicadas.
              </p>
            `
        }

      </div>

      <small class="tracking-disclaimer">
        La evaluación de prioridad es orientativa
        y puede ser revisada por el equipo responsable.
      </small>
    `;

  } catch (error) {
    console.error("Error al consultar solicitud:", error);

    box.innerHTML = `
      <b>No pudimos consultar en este momento.</b>
      <p>
        Inténtalo nuevamente en unos minutos.
      </p>
    `;
  }
});

// =====================================================
// INICIALIZACIÓN
// =====================================================

if (form && steps.length > 0) {
  setStep(0);
}
