/**
 * CONFIGURACIÓN GLOBAL DEL CRUD
 */
const CONFIG = {
    apiUrl: 'http://localhost:3001/v1/areas/',
    sessionToken: typeof _session3001 !== 'undefined' ? _session3001 : 'TU_TOKEN_AQUI',
    
    // Columnas de la tabla (Las 2 primeras son botones de acción)
    tableColumns: [
        { key: 'accion_editar', label: 'Editar', isAction: true, actionType: 'edit' },
        { key: 'accion_anular', label: 'Anular', isAction: true, actionType: 'delete' },
        { key: 'id', label: 'ID' },
        { key: 'uu_id', label: 'UUID' },
        { key: 'Codigo', label: 'Código' },
        { key: 'Descripcion', label: 'Descripción' },
        { key: 'Estado', label: 'Estado' }
    ],

    // Campos del formulario
    formFields: [
        { key: 'id', type: 'hidden' },
        { key: 'uu_id', type: 'text', label: 'UUID', readonly: true, icon: 'fingerprint' },
        { key: 'Codigo', type: 'text', label: 'Código', required: true, icon: 'badge' },
        { key: 'Descripcion', type: 'text', label: 'Descripción', required: true, icon: 'description' },
        { key: 'Estado', type: 'text', label: 'Estado', readonly: true, icon: 'info_outline' }
    ],

    // Valores por defecto al crear
    defaultValues: {
        id: 0,
        uu_id: '',
        Estado: 'Activo'
    },

    // Configuración de combos
    combos: []
};

// ============================================================================
// UTILIDADES
// ============================================================================

function generateUUID() {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function(c) {
        var r = Math.random() * 16 | 0, v = c == 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
    });
}

function cleanPayload(data) {
    if (Array.isArray(data)) {
        return data.map(item => cleanObject(item));
    } else if (data && typeof data === 'object') {
        return cleanObject(data);
    }
    return data;
}

function cleanObject(obj) {
    const newObj = {};
    for (let key in obj) {
        const cleanKey = key.trim();
        let val = obj[key];
        if (typeof val === 'string') val = val.trim();
        newObj[cleanKey] = val;
    }
    return newObj;
}

function showLoading() {
    $('body').waitMe({ effect: 'bounce', text: 'Procesando...', bg: 'rgba(255,255,255,0.8)' });
}
function hideLoading() {
    $('body').waitMe('hide');
}

// Inicializar tabs de Materialize
function initTabs() {
    const tabsEl = document.getElementById('dynamic-tabs');
    if (tabsEl) {
        M.Tabs.init(tabsEl, {
            onShow: function(tab) {
                // callback cuando cambia de tab
            }
        });
    }
}

// Mostrar un tab específico por su ID de enlace
function showTab(tabLinkId) {
    const tabsInstance = M.Tabs.getInstance(document.getElementById('dynamic-tabs'));
    if (tabsInstance) {
        tabsInstance.select(tabLinkId.replace('tab-link-', ''));
    }
}

// ============================================================================
// FUNCIÓN CENTRALIZADA DE API (AJAX CON SWITCH CASE)
// ============================================================================

function apiCall(action, options = {}) {
    return new Promise((resolve, reject) => {
        let url = CONFIG.apiUrl;
        let method = 'GET';
        let requestData = null;

        switch (action) {
            case 'getTodos':
                url += 'get-todos';
                method = 'GET';
                break;
            case 'getById':
                url += `get-by-id/${options.id}`;
                method = 'GET';
                break;
            case 'guardar':
                url += 'guardar';
                method = 'POST';
                requestData = JSON.stringify(options.data);
                break;
            case 'actualizar':
                url += `actualizar/${options.id}`;
                method = 'PATCH';
                requestData = JSON.stringify(options.data);
                break;
            case 'anular':
                url += `anular-by-id/${options.id}`;
                method = 'DELETE';
                break;
            case 'getCombo':
                url = options.url;
                method = 'GET';
                break;
            default:
                reject(new Error(`Acción '${action}' no está configurada en apiCall.`));
                return;
        }

        const ajaxOptions = {
            url: url,
            type: method,
            headers: {
                'Authorization': `Bearer ${CONFIG.sessionToken}`,
                'Accept': 'application/json',
                'Content-Type': 'application/json'
            },
            success: function(response) {
                if (response && response.data !== undefined) {
                    response.data = cleanPayload(response.data);
                }
                resolve(response);
            },
            error: function(xhr, status, error) {
                let errorMsg = 'Error desconocido en el servidor';
                if (xhr.responseJSON && xhr.responseJSON.msg && xhr.responseJSON.msg.texto) {
                    errorMsg = xhr.responseJSON.msg.texto;
                } else if (xhr.responseJSON && xhr.responseJSON.message) {
                    errorMsg = xhr.responseJSON.message;
                } else if (xhr.responseText) {
                    errorMsg = xhr.responseText;
                } else {
                    errorMsg = error || xhr.statusText;
                }
                reject(new Error(errorMsg));
            }
        };

        if (requestData) {
            ajaxOptions.data = requestData;
        } else if (method === 'GET' && options.queryParams) {
            ajaxOptions.data = options.queryParams;
        }

        $.ajax(ajaxOptions);
    });
}

// ============================================================================
// LÓGICA DEL CRUD
// ============================================================================

async function cargarTabla() {
    showLoading();
    try {
        const response = await apiCall('getTodos');
        const data = Array.isArray(response.data) ? response.data : [];
        renderTabla(data);
    } catch (error) {
        console.error(error);
        toastr.error('Error al cargar los datos: ' + error.message, 'Error');
    } finally {
        hideLoading();
    }
}

function renderTabla(data) {
    const thead = $('#tablaHead');
    const tbody = $('#tablaBody');
    thead.empty();
    tbody.empty();

    let headerRow = '<tr>';
    CONFIG.tableColumns.forEach(col => {
        headerRow += `<th>${col.label}</th>`;
    });
    headerRow += '</tr>';
    thead.append(headerRow);

    if (data.length === 0) {
        tbody.append(`<tr><td colspan="${CONFIG.tableColumns.length}" class="center-align">No hay registros</td></tr>`);
        return;
    }

    data.forEach(row => {
        let tr = '<tr>';
        CONFIG.tableColumns.forEach(col => {
            if (col.isAction) {
                if (col.actionType === 'edit') {
                    tr += `<td class="table-actions">
                        <button class="btn btn-small waves-effect waves-light blue btn-edit" data-id="${row.id}">
                            <i class="material-icons">edit</i>
                        </button>
                    </td>`;
                } else if (col.actionType === 'delete') {
                    tr += `<td class="table-actions">
                        <button class="btn btn-small waves-effect waves-light red btn-anular" data-id="${row.id}">
                            <i class="material-icons">delete</i>
                        </button>
                    </td>`;
                }
            } else {
                tr += `<td>${row[col.key] !== null && row[col.key] !== undefined ? row[col.key] : ''}</td>`;
            }
        });
        tr += '</tr>';
        tbody.append(tr);
    });
}

async function abrirTab(id, existingData = null) {
    const tabId = `tab-${id}`;
    const tabLinkId = `tab-link-${id}`;

    // Si el tab ya existe, solo darle foco
    if ($(`#${tabId}`).length > 0) {
        showTab(tabLinkId);
        return;
    }

    let data = existingData;
    
    if (!data && id !== 0) {
        showLoading();
        try {
            const response = await apiCall('getById', { id: id });
            data = response.data;
        } catch (error) {
            hideLoading();
            toastr.error('Error al obtener el registro: ' + error.message, 'Error');
            return;
        }
        hideLoading();
    }

    if (id === 0) {
        data = { ...CONFIG.defaultValues, uu_id: generateUUID() };
    }

    const tituloTab = id === 0 ? 'Nuevo Registro' : `Editar ID: ${id}`;
    const iconoTab = id === 0 ? 'add_circle' : 'edit';
    
    const tabLi = `
        <li class="tab" id="${tabLinkId}">
            <a href="#${tabId}">
                <i class="material-icons tiny left">${iconoTab}</i>
                ${tituloTab}
                <span class="btn-close-tab" data-tab="${tabId}" data-link="${tabLinkId}">&times;</span>
            </a>
        </li>
    `;
    $('#dynamic-tabs').append(tabLi);

    // Construir el formulario con estilo Materialize
    let formHtml = `<form id="form-${id}" class="form-container">`;
    
    CONFIG.formFields.forEach(field => {
        const value = data[field.key] !== undefined ? data[field.key] : '';
        const readonlyAttr = field.readonly ? 'readonly' : '';
        const requiredAttr = field.required ? 'required' : '';
        const iconHtml = field.icon ? `<i class="material-icons prefix">${field.icon}</i>` : '';
        const inputId = `${field.key}-${id}`;
        
        if (field.type === 'hidden') {
            formHtml += `<input type="hidden" name="${field.key}" value="${value}">`;
        } else {
            formHtml += `
                <div class="row">
                    <div class="input-field col s12 ${field.icon ? 's11' : ''}">
                        ${iconHtml}
                        <input id="${inputId}" type="${field.type}" name="${field.key}" 
                               value="${value}" ${readonlyAttr} ${requiredAttr} 
                               ${field.step ? `step="${field.step}"` : ''}>
                        <label for="${inputId}" class="${value ? 'active' : ''}">${field.label}</label>
                    </div>
                </div>
            `;
        }
    });

    // Renderizar Combos configurados
    CONFIG.combos.forEach(combo => {
        const selectId = `${combo.fieldKey}-${id}`;
        formHtml += `
            <div class="row">
                <div class="input-field col s12">
                    <select class="combo-load" name="${combo.fieldKey}" id="${selectId}"
                            data-url="${combo.url}" data-value="${combo.valueKey}" 
                            data-text="${combo.textKey}" data-default="${combo.defaultValue}">
                        <option value="" disabled selected>Cargando...</option>
                    </select>
                    <label>${combo.label}</label>
                </div>
            </div>
        `;
    });

    // Botones de acción
    formHtml += `
        <div class="row" style="margin-top: 20px;">
            <div class="col s12 right-align">
                <button type="submit" class="btn waves-effect waves-light teal btn-guardar" data-id="${id}">
                    <i class="material-icons left">save</i>Guardar
                </button>
                <button type="button" class="btn waves-effect waves-light grey btn-cancelar-tab" data-tab="${tabId}" data-link="${tabLinkId}">
                    <i class="material-icons left">close</i>Cancelar
                </button>
            </div>
        </div>
    </form>`;

    const tabPane = `<div id="${tabId}" class="tab-content-pane">${formHtml}</div>`;
    $('#dynamic-tabs-content').append(tabPane);

    // Reinicializar tabs para incluir el nuevo
    initTabs();
    showTab(tabLinkId);

    // Inicializar selects de Materialize
    setTimeout(() => {
        $(`#${tabId}`).find('select').each(function() {
            M.FormSelect.init(this);
        });
    }, 100);

    // Cargar datos de los combos si existen
    cargarCombosEnTab(tabId);
}

async function cargarCombosEnTab(tabId) {
    const tabContainer = $(`#${tabId}`);
    const selects = tabContainer.find('.combo-load');
    
    for (let select of selects) {
        const $select = $(select);
        const url = $select.data('url');
        const valueKey = $select.data('value');
        const textKey = $select.data('text');
        const defaultValue = $select.data('default');
        const selectId = $select.attr('id');

        try {
            const response = await apiCall('getCombo', { url: url });
            const data = Array.isArray(response.data) ? response.data : [];
            
            let options = `<option value="${defaultValue}">-- Seleccione --</option>`;
            data.forEach(item => {
                options += `<option value="${item[valueKey]}">${item[textKey]}</option>`;
            });
            $select.html(options);
            
            // Reinicializar el select de Materialize
            const selectInstance = M.FormSelect.getInstance(document.getElementById(selectId));
            if (selectInstance) {
                selectInstance.destroy();
            }
            M.FormSelect.init(document.getElementById(selectId));
        } catch (error) {
            $select.html('<option value="">Error al cargar</option>');
            console.error('Error cargando combo:', error);
        }
    }
}

async function guardarRegistro(id, formData) {
    showLoading();
    try {
        const action = id === 0 ? 'guardar' : 'actualizar';
        const response = await apiCall(action, { id: id, data: formData });
        
        const mensajeExito = (response.msg && response.msg.texto) ? response.msg.texto : 'Registro guardado exitosamente';
        toastr.success(mensajeExito, 'Éxito');
        
        const tabId = `tab-${id}`;
        const tabLinkId = `tab-link-${id}`;
        $(`#${tabId}`).remove();
        $(`#${tabLinkId}`).remove();

        // Reinicializar tabs y volver al listado
        initTabs();
        showTab('tab-link-listado');
        
        cargarTabla();
    } catch (error) {
        console.error(error);
        toastr.error('Error al guardar: ' + error.message, 'Error');
    } finally {
        hideLoading();
    }
}

function anularRegistro(id) {
    $.confirm({
        title: 'Confirmar Anulación',
        content: `¿Está seguro que desea anular el registro con ID: <strong>${id}</strong>?`,
        icon: 'mdi mdi-alert',
        theme: 'material',
        closeIcon: true,
        buttons: {
            confirmar: {
                text: 'Sí, Anular',
                btnClass: 'btn-danger',
                action: async function () {
                    showLoading();
                    try {
                        const response = await apiCall('anular', { id: id });
                        
                        const mensajeExito = (response.msg && response.msg.texto) ? response.msg.texto : 'Registro anulado correctamente';
                        toastr.success(mensajeExito, 'Éxito');
                        
                        cargarTabla();
                    } catch (error) {
                        console.error(error);
                        toastr.error('Error al anular: ' + error.message, 'Error');
                    } finally {
                        hideLoading();
                    }
                }
            },
            cancelar: {
                text: 'No, Cancelar',
                btnClass: 'btn-default'
            }
        }
    });
}

// ============================================================================
// EVENT LISTENERS
// ============================================================================

$(document).ready(function() {
    // Configuración de Toastr
    toastr.options = {
        "closeButton": true,
        "progressBar": true,
        "positionClass": "toast-top-right",
        "timeOut": "4000",
        "showMethod": "fadeIn",
        "hideMethod": "fadeOut"
    };

    // Inicializar tabs de Materialize
    initTabs();

    // Cargar tabla inicial
    cargarTabla();

    // Botón Nuevo
    $('#btnNuevo').on('click', function() {
        abrirTab(0);
    });

    // Botón Recargar
    $('#btnRecargar').on('click', function() {
        cargarTabla();
    });

    // Delegación de eventos: Editar
    $('#tablaBody').on('click', '.btn-edit', function() {
        const id = $(this).data('id');
        abrirTab(id);
    });

    // Delegación de eventos: Anular
    $('#tablaBody').on('click', '.btn-anular', function() {
        const id = $(this).data('id');
        anularRegistro(id);
    });

    // PREVENIR que se pueda cerrar el tab fijo de listado
    $(document).on('click', '#tab-link-listado', function(e) {
        e.stopPropagation();
    });

    // Cerrar Tab dinámico (botón X)
    $(document).on('click', '.btn-close-tab', function(e) {
        e.preventDefault();
        e.stopPropagation();
        const tabId = $(this).data('tab');
        const tabLinkId = $(this).data('link');
        $(`#${tabId}`).remove();
        $(`#${tabLinkId}`).remove();
        
        // Reinicializar tabs y volver al listado
        initTabs();
        showTab('tab-link-listado');
    });

    // Cancelar Tab dinámico
    $(document).on('click', '.btn-cancelar-tab', function(e) {
        e.preventDefault();
        const tabId = $(this).data('tab');
        const tabLinkId = $(this).data('link');
        $(`#${tabId}`).remove();
        $(`#${tabLinkId}`).remove();
        
        // Reinicializar tabs y volver al listado
        initTabs();
        showTab('tab-link-listado');
    });

    // Submit del formulario
    $(document).on('submit', 'form', function(e) {
        e.preventDefault();
        const form = $(this);
        const id = parseInt(form.find('.btn-guardar').data('id'));
        
        const formData = {};
        const arrayData = form.serializeArray();
        $.each(arrayData, function() {
            formData[this.name] = this.value;
        });

        form.find('.combo-load').each(function() {
            formData[$(this).attr('name')] = $(this).val();
        });

        guardarRegistro(id, formData);
    });
});