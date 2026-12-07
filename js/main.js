const sectors = {
  EJECUTIVO: {
    label: "Ejecutivo",
    privileges: "Acceso total a información Pública, Limitada y Confidencial.",
    permissions: { PUBLICO: "FULL", LIMITADO: "FULL", CONFIDENCIAL: "FULL" }
  },
  ADMINISTRATIVO: {
    label: "Administrativo",
    privileges: "Acceso completo a Público y Limitado. Confidencial bloqueado.",
    permissions: { PUBLICO: "FULL", LIMITADO: "FULL", CONFIDENCIAL: "DENIED" }
  },
  OPERATIVO: {
    label: "Operativo",
    privileges: "Acceso completo a Público. Limitado sanitizado y Confidencial bloqueado.",
    permissions: { PUBLICO: "FULL", LIMITADO: "SANITIZED", CONFIDENCIAL: "DENIED" }
  }
};

const policies = {
  PUBLICO: {
    label: "PÚBLICO",
    summary: "Información operativa general sin datos sensibles.",
    access: ["Acceso habilitado para los tres sectores.", "Compartición interna permitida."],
    storage: ["Repositorio institucional.", "Respaldo periódico."],
    dlp: ["Sin enmascaramiento obligatorio.", "Control básico de integridad."]
  },
  LIMITADO: {
    label: "LIMITADO",
    summary: "Datos financieros, PII o infraestructura interna.",
    access: ["Acceso completo para Ejecutivo y Administrativo.", "Operativo recibe vista sanitizada."],
    storage: ["Servidor departamental cifrado.", "Retención controlada."],
    dlp: ["Enmascarar RFC, CURP y datos bancarios.", "Marcar salidas con usuario y rol."]
  },
  CONFIDENCIAL: {
    label: "CONFIDENCIAL",
    summary: "Información crítica de Dirección, fusiones o credenciales.",
    access: ["Acceso exclusivo para Ejecutivo.", "Bloqueo para Administrativo y Operativo."],
    storage: ["Bóveda aislada.", "Cifrado extremo a extremo."],
    dlp: ["Bloquear copia e impresión.", "Auditar toda apertura y intento."]
  }
};

const samples = {
  public: {
    title: "Manual_Operativo_Turnos_Planta.md",
    sector: "OPERATIVO",
    content: "Guía Operativa: turnos matutino y vespertino, uso obligatorio de casco y chaleco, check-list diario de arranque de maquinaria."
  },
  limited: {
    title: "Nomina_Facturacion_Administrativa_Q4.csv",
    sector: "ADMINISTRATIVO",
    content: "RFC: SOVM910815MDF, CURP: SOVM910815MDFGLR04, correo m.solis@corporativo.mx, CLABE 4532881044219012, salario $38500 MXN."
  },
  confidential: {
    title: "Plan_Fusion_MA_2026.pdf",
    sector: "EJECUTIVO",
    content: "ESTRICTAMENTE CONFIDENCIAL. Consejo de Dirección. Adquisición por $42.5 MDD, NDA, reestructura y clave EXEC-KEY-9941-SECRET."
  },
  mixed: {
    title: "Reporte_Incidente_TI.log",
    sector: "AUTO",
    content: "Incidente en switch operativo IP 10.18.40.12 VLAN 30. Contraseña administrativa Adm1n_R00t!2026 y correo supervisor@corporativo.mx."
  }
};

let activeRole = "EJECUTIVO";
let documents = [
  { id: 1, title: "Protocolo_Seguridad_Industrial.pdf", level: "PUBLICO", owner: "OPERATIVO", content: "Rutas de evacuación y normas de seguridad industrial." },
  { id: 2, title: "Relacion_Proveedores.xlsx", level: "LIMITADO", owner: "ADMINISTRATIVO", content: "Contratos vigentes, RFC, correo y montos pendientes." },
  { id: 3, title: "Acta_Consejo_Ejecutivo.docx", level: "CONFIDENCIAL", owner: "EJECUTIVO", content: "Acta ejecutiva, llave maestra EXEC-VAULT-7782." }
];
let logs = [];

function getAccessMode(documentItem) {
  return sectors[activeRole].permissions[documentItem.level];
}

function sanitize(text) {
  let output = text;
  output = output.replace(/[A-Z]{4}\d{6}[HM][A-Z]{5}[0-9A-Z]\d/gi, "[CURP OCULTA]");
  output = output.replace(/[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}/gi, "[RFC OCULTO]");
  output = output.replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/gi, "[CORREO OCULTO]");
  output = output.replace(/\$[0-9,.]+\s*(MXN|USD|MDD)?/gi, "[MONTO RESERVADO]");
  output = output.replace(/(password|contraseña|clave|secret)[^ ]*/gi, "[CREDENCIAL CIFRADA]");
  output = output.replace(/10\.\d{1,3}\.\d{1,3}\.\d{1,3}/g, "10.***.***.***");
  return output;
}

function classify(title, sectorHint, content) {
  const text = (title + " " + content).toLowerCase();
  const executiveWords = ["fusión", "adquisición", "m&a", "consejo", "confidencial", "ejecutivo", "nda", "clave", "secret"];
  const limitedWords = ["rfc", "curp", "nómina", "factura", "contrato", "salario", "proveedor", "correo", "clabe", "ip", "vlan"];

  let executiveMatches = executiveWords.filter(function(word) { return text.indexOf(word) !== -1; }).length;
  let limitedMatches = limitedWords.filter(function(word) { return text.indexOf(word) !== -1; }).length;

  let level = "PUBLICO";
  if (executiveMatches >= 2) level = "CONFIDENCIAL";
  else if (limitedMatches >= 2) level = "LIMITADO";

  let owner = "OPERATIVO";
  if (sectorHint !== "AUTO") owner = sectorHint;
  else if (level === "CONFIDENCIAL") owner = "EJECUTIVO";
  else if (level === "LIMITADO") owner = "ADMINISTRATIVO";

  const findings = [];
  if (executiveMatches) findings.push("Datos ejecutivos detectados: " + executiveMatches);
  if (limitedMatches) findings.push("Datos administrativos detectados: " + limitedMatches);
  if (!findings.length) findings.push("Sin datos sensibles detectados");

  return { level: level, owner: owner, findings: findings, sanitized: sanitize(content) };
}

function setActiveRole(roleKey) {
  if (!sectors[roleKey]) return;
  activeRole = roleKey;

  document.querySelectorAll(".role-btn").forEach(function(button) {
    button.classList.toggle("active", button.dataset.role === roleKey);
  });

  document.getElementById("privilegeText").textContent = "Privilegios actuales: " + sectors[roleKey].privileges;
  document.getElementById("repoView").textContent = "Vista: " + sectors[roleKey].label;
  renderRepository();
}

document.querySelectorAll(".role-btn").forEach(function(button) {
  button.addEventListener("click", function() {
    setActiveRole(button.dataset.role);
  });
});

function renderRepository() {
  const grid = document.getElementById("repositoryGrid");
  grid.innerHTML = "";

  documents.forEach(function(documentItem) {
    const mode = getAccessMode(documentItem);
    const card = document.createElement("article");
    card.className = "doc-card " + documentItem.level.toLowerCase() + (mode === "DENIED" ? " denied" : "");

    let state = "Acceso Completo";
    let preview = documentItem.content;
    if (mode === "SANITIZED") {
      state = "Vista Sanitizada DLP";
      preview = sanitize(documentItem.content);
    } else if (mode === "DENIED") {
      state = "Acceso Denegado";
      preview = "Contenido cifrado y oculto por política de sector.";
    }

    card.innerHTML =
      "<strong>" + documentItem.level + "</strong>" +
      "<h3>" + escapeHtml(documentItem.title) + "</h3>" +
      "<div class=\"doc-preview\">" + escapeHtml(preview) + "</div>" +
      "<div class=\"doc-actions\"><span>" + state + "</span>" +
      "<button type=\"button\" class=\"open-btn\" data-id=\"" + documentItem.id + "\">Abrir</button></div>";

    grid.appendChild(card);
  });

  grid.querySelectorAll(".open-btn").forEach(function(button) {
    button.addEventListener("click", function() {
      openDocument(Number(button.dataset.id));
    });
  });
}

function openDocument(id) {
  const documentItem = documents.find(function(item) { return item.id === id; });
  if (!documentItem) return;

  const mode = getAccessMode(documentItem);
  const notice = document.getElementById("modalNotice");
  const content = document.getElementById("modalContent");

  document.getElementById("modalTitle").textContent = documentItem.title;

  if (mode === "DENIED") {
    notice.textContent = "ACCESO DENEGADO: su sector no puede visualizar este documento.";
    content.textContent = "Contenido bloqueado por política.";
    addLog("Intento bloqueado", documentItem, "DENEGADO");
  } else if (mode === "SANITIZED") {
    notice.textContent = "VISTA SANITIZADA DLP: los datos sensibles están ocultos.";
    content.textContent = sanitize(documentItem.content);
    addLog("Lectura sanitizada", documentItem, "VISTA PARCIAL");
  } else {
    notice.textContent = "ACCESO AUTORIZADO: contenido completo habilitado.";
    content.textContent = documentItem.content;
    addLog("Lectura autorizada", documentItem, "PERMITIDO");
  }

  document.getElementById("modalBackdrop").classList.add("open");
}

document.getElementById("closeModal").addEventListener("click", function() {
  document.getElementById("modalBackdrop").classList.remove("open");
});

document.getElementById("modalBackdrop").addEventListener("click", function(event) {
  if (event.target === event.currentTarget) event.currentTarget.classList.remove("open");
});

document.querySelectorAll(".sample").forEach(function(button) {
  button.addEventListener("click", function() {
    document.querySelectorAll(".sample").forEach(function(sampleButton) {
      sampleButton.classList.toggle("active", sampleButton === button);
    });
    const sample = samples[button.dataset.sample];
    document.getElementById("docTitle").value = sample.title;
    document.getElementById("sectorHint").value = sample.sector;
    document.getElementById("docContent").value = sample.content;
  });
});

const dropzone = document.getElementById("dropzone");
const fileInput = document.getElementById("fileInput");

dropzone.addEventListener("click", function() { fileInput.click(); });

dropzone.addEventListener("dragover", function(event) {
  event.preventDefault();
  dropzone.classList.add("dragging");
});

dropzone.addEventListener("dragleave", function() {
  dropzone.classList.remove("dragging");
});

dropzone.addEventListener("drop", function(event) {
  event.preventDefault();
  dropzone.classList.remove("dragging");
  if (event.dataTransfer.files.length) readFile(event.dataTransfer.files[0]);
});

fileInput.addEventListener("change", function() {
  if (fileInput.files.length) readFile(fileInput.files[0]);
});

async function readFile(file) {
  const field = document.getElementById("docContent");
  document.getElementById("docTitle").value = file.name;
  const ext = file.name.split(".").pop().toLowerCase();
  field.value = "Leyendo archivo...";
  try {
    if (ext === "pdf") {
      pdfjsLib.GlobalWorkerOptions.workerSrc = "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      const pdf = await pdfjsLib.getDocument({ data: await file.arrayBuffer() }).promise;
      let text = "";
      for (let i = 1; i <= pdf.numPages; i++) {
        const page = await pdf.getPage(i);
        const content = await page.getTextContent();
        text += content.items.map(item => item.str).join(" ") + "\n";
      }
      field.value = text.slice(0, 6000);
    } else if (ext === "xls" || ext === "xlsx") {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
      let text = "";
      workbook.SheetNames.forEach(name => text += "[Hoja: " + name + "]\n" + XLSX.utils.sheet_to_csv(workbook.Sheets[name]) + "\n");
      field.value = text.slice(0, 6000);
    } else if (ext === "docx") {
      const arrayBuffer = await file.arrayBuffer();
      mammoth.convertToHtml({ arrayBuffer: arrayBuffer })
        .then(function(result) { field.value = result.value.slice(0, 6000); })
        .catch(function(err) { field.value = "Error al leer DOCX: " + err.message; });
    } else {
      field.value = await file.text();
    }
  } catch (error) {
    field.value = "No se pudo leer el archivo: " + error.message;
  }
}

document.getElementById("classificationForm").addEventListener("submit", function(event) {
  event.preventDefault();
  const title = document.getElementById("docTitle").value.trim();
  const sectorHint = document.getElementById("sectorHint").value;
  const content = document.getElementById("docContent").value.trim();
  if (!title || !content) return;

  const result = classify(title, sectorHint, content);
  renderResult(title, result);

  documents.unshift({
    id: Date.now(),
    title: title,
    level: result.level,
    owner: result.owner,
    content: content
  });

  renderRepository();
  addLog("Archivo clasificado", { title: title, level: result.level, owner: result.owner }, "CLASIFICADO");
});

function renderResult(title, result) {
  document.getElementById("resultEmpty").style.display = "none";
  document.getElementById("resultBox").style.display = "block";

  const box = document.getElementById("classificationBox");
  box.className = "classification " + result.level.toLowerCase();

  document.getElementById("classificationSector").textContent = "Sector Propietario: " + sectors[result.owner].label;
  document.getElementById("classificationLevel").textContent = policies[result.level].label;
  document.getElementById("classificationSummary").textContent = policies[result.level].summary;

  const findings = document.getElementById("findings");
  findings.innerHTML = "";
  result.findings.forEach(function(finding) {
    const span = document.createElement("span");
    span.className = "finding";
    span.textContent = finding;
    findings.appendChild(span);
  });

  fillPolicy("accessPolicy", policies[result.level].access);
  fillPolicy("storagePolicy", policies[result.level].storage);
  fillPolicy("dlpPolicy", policies[result.level].dlp);
}

function fillPolicy(id, items) {
  const list = document.getElementById(id);
  list.innerHTML = "";
  items.forEach(function(item) {
    const li = document.createElement("li");
    li.textContent = item;
    list.appendChild(li);
  });
}

function addLog(eventName, documentItem, status) {
  const now = new Date();
  logs.unshift({
    time: now.toLocaleTimeString("es-MX", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
    event: eventName,
    role: sectors[activeRole].label,
    title: documentItem.title,
    classification: (documentItem.level || "--") + " / " + sectors[documentItem.owner || activeRole].label,
    status: status
  });
  renderAudit();
}

function renderAudit() {
  const body = document.getElementById("auditBody");
  body.innerHTML = "";
  logs.forEach(function(log) {
    const row = document.createElement("tr");
    row.innerHTML =
      "<td>" + escapeHtml(log.time) + "</td>" +
      "<td>" + escapeHtml(log.event) + "</td>" +
      "<td>" + escapeHtml(log.role) + "</td>" +
      "<td>" + escapeHtml(log.title) + "</td>" +
      "<td>" + escapeHtml(log.classification) + "</td>" +
      "<td>" + escapeHtml(log.status) + "</td>";
    body.appendChild(row);
  });
}

function escapeHtml(value) {
  const element = document.createElement("div");
  element.textContent = value;
  return element.innerHTML;
}

setActiveRole("EJECUTIVO");