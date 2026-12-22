// =================================================================
// ZYLOX CUENTAS — COMPONENTS v2 (Cyber-Cut Edition)
// CuentasUI: Home + Inventario & Capacidad + Dashboard 5 Bolsillos + Modales
// =================================================================

const CuentasUI = {
    // --- STATE ---
    _products: [],
    _allProducts: [],
    _inventoryFilter: 'all',
    _inventoryQuery: '',
    _charts: {},
    _materials: null,
    _recentMovements: [],
    _movementsFilter: 'all',
    _selectedBucket: 'ganancia',
    _lastPocketBalances: {
        ganancia: 0,
        costo_operativo: 0,
        mano_de_obra: 0,
        fondo_gwrld: 0
    },

    _BUCKET_META: {
        ganancia: {
            label: 'Ganancia',
            shortLabel: 'Ganancia',
            subtitle: 'Utilidad libre',
            color: '#39FF14',
            textCls: 'text-[#39FF14]',
            badgeCls: 'text-[#39FF14] bg-[#39FF14]/10 border-[#39FF14]/30',
            icon: 'ph-trend-up',
            noteRequired: false
        },
        costo_operativo: {
            label: 'Costo Operativo',
            shortLabel: 'Costo Operativo',
            subtitle: 'Luz + Máquina + Riesgo',
            color: '#FF6B00',
            textCls: 'text-orange-400',
            badgeCls: 'text-orange-400 bg-orange-500/10 border-orange-500/30',
            icon: 'ph-lightning',
            noteRequired: true
        },
        mano_de_obra: {
            label: 'Mano de Obra por Venta',
            shortLabel: 'Mano de Obra',
            subtitle: 'Pago post-proceso',
            color: '#F59E0B',
            textCls: 'text-amber-400',
            badgeCls: 'text-amber-400 bg-amber-500/10 border-amber-500/30',
            icon: 'ph-wrench',
            noteRequired: false
        },
        fondo_gwrld: {
            label: 'Fondo GWRLD',
            shortLabel: 'Fondo GWRLD',
            subtitle: '+0.5x MP + Empaque',
            color: '#B026FF',
            textCls: 'text-purple-400',
            badgeCls: 'text-purple-400 bg-purple-500/10 border-purple-500/30',
            icon: 'ph-vault',
            noteRequired: false
        }
    },

    // =============================================================
    // INIT & HOME STATS
    // =============================================================
    init: async () => {
        CuentasUI._activeMonths = new Set();
        const supabase = window.supabaseClient;
        if (supabase) {
            const { data } = await supabase.from('orders').select('created_at');
            (data || []).forEach(o => {
                if (o.created_at) {
                    CuentasUI._activeMonths.add(o.created_at.substring(0, 7));
                }
            });
        }
        CuentasUI._setMonthValue(null, null);
        CuentasUI.loadHomeStats();

        // Cerrar selector de mes al hacer clic fuera
        document.addEventListener('click', (e) => {
            const dd = document.getElementById('month-picker-dropdown');
            const btn = document.getElementById('month-picker-btn');
            if (dd && !dd.classList.contains('hidden') && !dd.contains(e.target) && btn && !btn.contains(e.target)) {
                dd.classList.add('hidden');
            }
        });
    },

    loadHomeStats: async () => {
        const supabase = window.supabaseClient;
        if (!supabase) return;
        try {
            const [prodRes, ordRes, movRes] = await Promise.all([
                supabase.from('products').select('id', { count: 'exact', head: true }).eq('is_published', true),
                supabase.from('orders').select('id', { count: 'exact', head: true }),
                supabase.from('financial_movements').select('id', { count: 'exact', head: true })
            ]);
            const elP = document.getElementById('home-stat-products');
            const elO = document.getElementById('home-stat-orders');
            const elM = document.getElementById('home-stat-movements');
            if (elP) elP.textContent = prodRes.count ?? 0;
            if (elO) elO.textContent = ordRes.count ?? 0;
            if (elM) elM.textContent = movRes.count ?? 0;
        } catch (e) {
            console.warn('Error cargando stats de Home:', e);
        }
    },

    // =============================================================
    // MONTH PICKER
    // =============================================================
    _MONTH_NAMES: ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'],
    _MONTH_FULL: ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'],
    _pickerYear: new Date().getFullYear(),
    _pickerMonth: 0,
    _activeMonths: new Set(),

    _setMonthValue: (year, month) => {
        const inputEl = document.getElementById('dashboard-month');
        const labelEl = document.getElementById('month-picker-label');
        if (!inputEl || !labelEl) return;

        if (year === null) {
            inputEl.value = '';
            labelEl.textContent = '📊 Todo el Historial';
            CuentasUI._pickerYear = new Date().getFullYear();
            CuentasUI._pickerMonth = -1;
            return;
        }
        const mStr = String(month + 1).padStart(2, '0');
        inputEl.value = `${year}-${mStr}`;
        labelEl.textContent = `📅 ${CuentasUI._MONTH_FULL[month]} ${year}`;
    },

    toggleMonthPicker: () => {
        const dd = document.getElementById('month-picker-dropdown');
        if (!dd) return;
        const isHidden = dd.classList.contains('hidden');
        if (isHidden) {
            dd.classList.remove('hidden');
            CuentasUI._renderPickerGrid();
        } else {
            dd.classList.add('hidden');
        }
    },

    changePickerYear: (delta) => {
        CuentasUI._pickerYear += delta;
        CuentasUI._renderPickerGrid();
    },

    _renderPickerGrid: () => {
        const grid = document.getElementById('picker-months-grid');
        const yearLbl = document.getElementById('picker-year-label');
        if (!grid || !yearLbl) return;
        yearLbl.textContent = CuentasUI._pickerYear;

        const now = new Date();
        const curYear = now.getFullYear();
        const curMonth = now.getMonth();
        const selectedVal = document.getElementById('dashboard-month').value;

        const isAllSelected = selectedVal === '';
        const allCls = isAllSelected
            ? 'col-span-3 py-2 text-xs font-mono uppercase tracking-wider bg-purple-600 text-white font-bold mb-1 border border-purple-400'
            : 'col-span-3 py-2 text-xs font-mono uppercase tracking-wider text-zinc-300 bg-zinc-900 border border-zinc-800 hover:border-purple-500/50 hover:text-white mb-1';

        let html = `<button onclick="CuentasUI.selectAllMonths()" class="${allCls}">📊 Todo el Historial</button>`;

        html += CuentasUI._MONTH_NAMES.map((name, idx) => {
            const monthKey = `${CuentasUI._pickerYear}-${String(idx + 1).padStart(2, '0')}`;
            const isSelected = selectedVal === monthKey;
            const isFuture = CuentasUI._pickerYear > curYear || (CuentasUI._pickerYear === curYear && idx > curMonth);
            const isCurrent = CuentasUI._pickerYear === curYear && idx === curMonth;
            const hasSales = CuentasUI._activeMonths.has(monthKey);

            let cls = 'py-2 text-xs font-mono uppercase tracking-wider transition-all relative ';
            if (isSelected) {
                cls += 'bg-purple-600 text-white font-bold border border-purple-400';
            } else if (isCurrent) {
                cls += 'bg-zinc-900 text-purple-400 font-bold border border-purple-500/40 hover:bg-purple-600/30';
            } else if (isFuture) {
                cls += 'text-zinc-700 cursor-not-allowed opacity-25';
            } else if (!hasSales) {
                cls += 'text-zinc-600 opacity-50 hover:bg-zinc-900 hover:opacity-100';
            } else {
                cls += 'text-zinc-200 font-bold bg-zinc-900/60 border border-zinc-800 hover:border-purple-500/50 hover:text-white';
            }

            const dot = (hasSales && !isSelected) ? '<span class="inline-block w-1.5 h-1.5 rounded-full bg-[#39FF14] ml-1 align-middle"></span>' : '';
            return `<button ${isFuture ? 'disabled' : ''} onclick="CuentasUI.selectMonth(${idx})" class="${cls}">${name}${dot}</button>`;
        }).join('');

        grid.innerHTML = html;
    },

    selectMonth: (monthIdx) => {
        CuentasUI._pickerMonth = monthIdx;
        CuentasUI._setMonthValue(CuentasUI._pickerYear, monthIdx);
        document.getElementById('month-picker-dropdown').classList.add('hidden');
        CuentasUI.loadDashboard();
    },

    selectAllMonths: () => {
        CuentasUI._pickerMonth = -1;
        CuentasUI._setMonthValue(null, null);
        document.getElementById('month-picker-dropdown').classList.add('hidden');
        CuentasUI.loadDashboard();
    },

    // =============================================================
    // VIEW SWITCHING
    // =============================================================
    switchView: (viewName) => {
        document.getElementById('view-home').classList.add('hidden');
        document.getElementById('view-inventory').classList.add('hidden');
        document.getElementById('view-inventory').classList.remove('flex');
        document.getElementById('view-dashboard').classList.add('hidden');
        document.getElementById('view-dashboard').classList.remove('flex');

        if (viewName === 'home') {
            document.getElementById('view-home').classList.remove('hidden');
            CuentasUI.loadHomeStats();
            CuentasUI._syncParentHeader('home');
        } else if (viewName === 'inventory') {
            document.getElementById('view-inventory').classList.remove('hidden');
            document.getElementById('view-inventory').classList.add('flex');
            CuentasUI.loadInventory();
            CuentasUI._syncParentHeader('inventory');
        } else if (viewName === 'dashboard') {
            document.getElementById('view-dashboard').classList.remove('hidden');
            document.getElementById('view-dashboard').classList.add('flex');
            CuentasUI.loadDashboard();
            CuentasUI._syncParentHeader('dashboard');
        }
        CuentasUI.updateFab();
    },

    _syncParentHeader: (context) => {
        if (!window.parent) return;
        try {
            if (context === 'home') {
                window.parent.stageBack = null;
                window.parent.stageModuleHome = null;
            } else {
                window.parent.stageBack = () => CuentasUI.switchView('home');
                window.parent.stageModuleHome = () => CuentasUI.switchView('home');
            }
        } catch (e) { /* cross-origin */ }
    },

    // =============================================================
    // INVENTARIO — CARGA Y CAPACIDAD
    // =============================================================
    loadInventory: async () => {
        const container = document.getElementById('inventory-container');
        container.innerHTML = '<div class="col-span-full flex items-center justify-center h-40"><i class="ph ph-circle-notch ph-spin text-3xl text-cyan-400"></i></div>';

        const supabase = window.supabaseClient;
        if (!supabase) return;

        try {
            const [prodRes, quoteRes, bomRes, matRes] = await Promise.all([
                supabase.from('products')
                    .select('id, name, sku, is_stock_item, card_middle_url, sale_price, stock_quantity, is_published, is_free_shipping')
                    .eq('is_published', true),
                supabase.from('sicma_quotes')
                    .select('product_id, print_data, labor')
                    .not('product_id', 'is', null),
                supabase.from('product_bom')
                    .select('product_id, material_id, quantity_required, product_color_id'),
                supabase.from('materials')
                    .select('id, current_quantity')
            ]);

            if (prodRes.error) throw prodRes.error;
            if (quoteRes.error) throw quoteRes.error;
            if (bomRes.error) throw bomRes.error;
            if (matRes.error) throw matRes.error;

            const products = prodRes.data || [];
            const quotes = quoteRes.data || [];
            const boms = bomRes.data || [];
            const mats = matRes.data || [];

            const matStock = {};
            mats.forEach(m => { matStock[m.id] = m.current_quantity || 0; });

            // Construir recetas base (desde cotizaciones: filamento + imanes + NFC)
            const baseRecipes = {};
            quotes.forEach(q => {
                const slots = (q.print_data?.colorSlots || []).filter(s => s.materialId && Number(s.grams) > 0);
                const magnets = (q.labor?.magnets || []).filter(m => m.materialId && Number(m.qty) > 0);
                const nfc = (q.labor?.nfc || []).filter(n => n.materialId && Number(n.qty) > 0);
                const combined = [
                    ...slots.map(s => ({ material_id: Number(s.materialId), quantity_required: Number(s.grams) })),
                    ...magnets.map(m => ({ material_id: Number(m.materialId), quantity_required: Number(m.qty) })),
                    ...nfc.map(n => ({ material_id: Number(n.materialId), quantity_required: Number(n.qty) }))
                ];
                if (combined.length > 0) {
                    baseRecipes[q.product_id] = combined;
                }
            });

            const quoteProductIds = new Set(Object.keys(baseRecipes).map(String));
            const extraRecipes = {};
            boms.forEach(b => {
                if (!b.product_color_id) {
                    if (!quoteProductIds.has(String(b.product_id))) {
                        if (!baseRecipes[b.product_id]) baseRecipes[b.product_id] = [];
                        baseRecipes[b.product_id].push({ material_id: b.material_id, quantity_required: b.quantity_required });
                    }
                } else {
                    if (!extraRecipes[b.product_id]) extraRecipes[b.product_id] = {};
                    if (!extraRecipes[b.product_id][b.product_color_id]) extraRecipes[b.product_id][b.product_color_id] = [];
                    extraRecipes[b.product_id][b.product_color_id].push({ material_id: b.material_id, quantity_required: b.quantity_required });
                }
            });

            const enriched = products.map(p => {
                let maxCapacity = null;
                const bRecipe = baseRecipes[p.id];
                const variants = extraRecipes[p.id] || {};
                const allVariantKeys = Object.keys(variants);
                const colorVariations = [];

                if (bRecipe && bRecipe.length > 0) {
                    colorVariations.push(bRecipe);
                    for (const vKey of allVariantKeys) {
                        colorVariations.push([...bRecipe, ...variants[vKey]]);
                    }
                } else if (allVariantKeys.length > 0) {
                    for (const vKey of allVariantKeys) {
                        colorVariations.push(variants[vKey]);
                    }
                }

                if (colorVariations.length > 0) {
                    maxCapacity = 0;
                    for (const recipe of colorVariations) {
                        const reqsByMat = {};
                        for (const r of recipe) {
                            reqsByMat[r.material_id] = (reqsByMat[r.material_id] || 0) + r.quantity_required;
                        }
                        let colorCapacity = Infinity;
                        for (const matId in reqsByMat) {
                            const needed = reqsByMat[matId];
                            const available = matStock[matId] || 0;
                            if (needed > 0) {
                                const possible = Math.floor(available / needed);
                                if (possible < colorCapacity) colorCapacity = possible;
                            }
                        }
                        if (colorCapacity > maxCapacity && colorCapacity !== Infinity) {
                            maxCapacity = colorCapacity;
                        }
                    }
                }

                return {
                    ...p,
                    hasRecipe: colorVariations.length > 0,
                    capacity: maxCapacity,
                    baseRecipe: bRecipe || [],
                    extraRecipes: variants
                };
            });

            enriched.sort((a, b) => {
                const capA = a.capacity ?? -1;
                const capB = b.capacity ?? -1;
                if (capA !== capB) return capB - capA;
                return a.name.localeCompare(b.name);
            });

            CuentasUI._products = enriched;
            CuentasUI._allProducts = enriched;
            if (!CuentasUI._selectedProductIds) CuentasUI._selectedProductIds = new Set();

            CuentasUI.applyInventoryFilters();
            CuentasUI.ensureFabExists();

        } catch (e) {
            console.error('Error cargando inventario:', e);
            container.innerHTML = '<div class="col-span-full text-center text-red-400 text-xs mt-8 font-mono">Error al cargar inventario</div>';
        }
    },

    setInventoryFilter: (filterKey) => {
        CuentasUI._inventoryFilter = filterKey || 'all';
        document.querySelectorAll('#inventory-filter-pills .inv-pill').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.filter === CuentasUI._inventoryFilter);
        });
        CuentasUI.applyInventoryFilters();
    },

    filterInventory: (query) => {
        CuentasUI._inventoryQuery = (query || '').toLowerCase().trim();
        CuentasUI.applyInventoryFilters();
    },

    applyInventoryFilters: () => {
        const q = CuentasUI._inventoryQuery;
        const f = CuentasUI._inventoryFilter;

        const filtered = (CuentasUI._allProducts || []).filter(p => {
            if (q) {
                const matchName = p.name && p.name.toLowerCase().includes(q);
                const matchSku = p.sku && p.sku.toLowerCase().includes(q);
                if (!matchName && !matchSku) return false;
            }
            if (f === 'available') return p.capacity !== null && p.capacity > 0;
            if (f === 'depleted') return p.capacity !== null && p.capacity <= 0;
            if (f === 'stock') return !!p.is_stock_item;
            if (f === 'custom') return !p.is_stock_item;
            return true;
        });

        CuentasUI._products = filtered;
        const countBadge = document.getElementById('inventory-count-badge');
        if (countBadge) countBadge.textContent = `${filtered.length} / ${CuentasUI._allProducts.length} items`;

        CuentasUI.renderInventoryList(filtered);
    },

    clearInventorySelection: () => {
        if (CuentasUI._selectedProductIds) CuentasUI._selectedProductIds.clear();
        CuentasUI.applyInventoryFilters();
        CuentasUI.updateFab();
    },

    ensureFabExists: () => {
        let fab = document.getElementById('validator-fab');
        if (!fab) {
            fab = document.createElement('div');
            fab.id = 'validator-fab';
            fab.className = 'fixed bottom-6 right-6 hidden z-50';
            fab.innerHTML = `
                <button onclick="CuentasUI.openValidatorFromFab()" class="bg-cyan-500 hover:bg-cyan-400 text-black shadow-[0_0_25px_rgba(0,245,255,0.4)] h-13 py-3.5 px-6 flex items-center gap-2.5 font-black uppercase tracking-widest text-xs transition-all transform hover:scale-105 border border-cyan-200 cyber-cut-xs">
                    <i class="ph-bold ph-check-square text-lg"></i>
                    Validar Pedido (<span id="validator-fab-count">0</span>)
                </button>
            `;
            document.body.appendChild(fab);
        }
        CuentasUI.updateFab();
    },

    updateFab: () => {
        const fab = document.getElementById('validator-fab');
        const clearBtn = document.getElementById('inventory-clear-sel');
        const count = CuentasUI._selectedProductIds ? CuentasUI._selectedProductIds.size : 0;
        const invEl = document.getElementById('view-inventory');
        const isInventoryView = invEl && !invEl.classList.contains('hidden');

        if (clearBtn) {
            clearBtn.classList.toggle('hidden', !(count > 0 && isInventoryView));
        }
        if (!fab) return;
        if (count > 0 && isInventoryView) {
            fab.classList.remove('hidden');
            const cntEl = document.getElementById('validator-fab-count');
            if (cntEl) cntEl.innerText = count;
        } else {
            fab.classList.add('hidden');
        }
    },

    toggleProductSelection: (id) => {
        if (!CuentasUI._selectedProductIds) CuentasUI._selectedProductIds = new Set();
        if (CuentasUI._selectedProductIds.has(id)) {
            CuentasUI._selectedProductIds.delete(id);
        } else {
            CuentasUI._selectedProductIds.add(id);
        }
        CuentasUI.renderInventoryList(CuentasUI._products);
        CuentasUI.updateFab();
    },

    renderInventoryList: (items) => {
        const container = document.getElementById('inventory-container');
        if (!container) return;

        if (!items || items.length === 0) {
            container.innerHTML = `
                <div class="col-span-full flex flex-col items-center justify-center py-16 text-zinc-600 bg-zinc-900/40 border border-zinc-800/70 cyber-cut-sm">
                    <i class="ph ph-package text-4xl mb-2 text-zinc-500"></i>
                    <p class="text-xs font-mono uppercase tracking-wider">No se encontraron productos con este filtro</p>
                </div>`;
            return;
        }

        const extractId = window.parent?.extractDriveId || (url => {
            if (!url) return null;
            const match = url.match(/(?:id=|\/d\/)([a-zA-Z0-9_-]+)/);
            return match ? match[1] : null;
        });
        const getUrl = window.parent?.getDriveImageUrl || (id => id ? `/api/drive-proxy?id=${id}` : '');

        container.innerHTML = items.map(p => {
            const driveId = extractId(p.card_middle_url);
            const url = getUrl(driveId);

            const stockQty = p.stock_quantity || 0;
            const stockColor = stockQty > 20 ? 'text-[#39FF14]' : (stockQty > 5 ? 'text-amber-400' : 'text-red-400');
            const freeShipBadge = p.is_free_shipping ? '<span class="text-[#39FF14] text-[9px] font-mono border border-[#39FF14]/40 bg-[#39FF14]/10 px-1.5 py-0.5">🚚 FREE</span>' : '';

            let capBadge;
            if (p.capacity === null) {
                capBadge = '<span class="px-2 py-0.5 bg-zinc-800/80 border border-zinc-700 text-zinc-500 font-mono text-[10px] uppercase tracking-wider">Sin receta</span>';
            } else if (p.capacity <= 0) {
                capBadge = '<span class="px-2 py-0.5 bg-red-500/15 border border-red-500/40 text-red-400 font-mono text-[10px] uppercase font-bold tracking-wider">Fabricables: 0</span>';
            } else {
                capBadge = `<span class="px-2 py-0.5 bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 font-mono text-[10px] uppercase font-bold tracking-wider">Fabricables: ${p.capacity}</span>`;
            }

            const isSelected = CuentasUI._selectedProductIds && CuentasUI._selectedProductIds.has(p.id);
            const cardBorder = isSelected
                ? 'border-cyan-400 bg-cyan-950/20 shadow-[0_0_20px_rgba(0,245,255,0.15)]'
                : 'border-zinc-800/90 bg-zinc-900/85 hover:border-zinc-700';

            return `
            <div onclick="CuentasUI.toggleProductSelection(${p.id})"
                class="border ${cardBorder} min-h-[7.5rem] flex transition-all cursor-pointer group overflow-hidden relative cyber-cut-card">
                <div class="w-24 min-h-[7.5rem] bg-zinc-950 flex-shrink-0 relative border-r border-zinc-800/90">
                    ${url
                    ? `<img src="${url}" class="w-full h-full object-cover opacity-85 group-hover:opacity-100 transition-opacity" />`
                    : `<div class="w-full h-full flex items-center justify-center text-zinc-700"><i class="ph ph-image-square text-2xl"></i></div>`
                    }
                    <div class="absolute top-0 left-0 bg-black/85 px-1.5 py-0.5 text-[8px] font-mono ${p.is_stock_item ? 'text-cyan-400' : 'text-purple-400'} border-b border-r border-zinc-800">
                        ${p.is_stock_item ? '📦 STOCK' : '🎨 CUSTOM'}
                    </div>
                </div>

                <div class="flex-1 p-3.5 flex flex-col justify-between min-w-0">
                    <div class="flex items-start justify-between gap-2">
                        <div class="min-w-0">
                            <h3 class="text-sm font-bold text-white uppercase leading-tight truncate">${p.name}</h3>
                            <div class="flex items-center gap-2 mt-1 flex-wrap">
                                <span class="text-[10px] font-mono text-zinc-500 tracking-widest">${p.sku || 'SIN-SKU'}</span>
                                ${freeShipBadge}
                            </div>
                        </div>
                        <div class="w-5 h-5 border flex items-center justify-center shrink-0 transition-colors ${isSelected ? 'bg-cyan-400 border-cyan-300 text-black' : 'border-zinc-700 bg-black/40 text-transparent group-hover:border-zinc-500'}">
                            <i class="ph-bold ph-check text-xs"></i>
                        </div>
                    </div>

                    <div class="flex items-end justify-between border-t border-zinc-800/70 pt-2.5 mt-2 gap-2">
                        <div>
                            <span class="text-[9px] font-mono text-zinc-500 uppercase block">Precio Venta</span>
                            <span class="text-sm font-mono font-black text-[#39FF14]">${Utils.formatCurrency(p.sale_price)}</span>
                        </div>
                        <div class="flex flex-col items-end gap-1">
                            <span class="text-[10px] font-mono text-zinc-400">Físico: <strong class="${stockColor}">${stockQty} u.</strong></span>
                            ${capBadge}
                        </div>
                    </div>
                </div>
            </div>`;
        }).join('');
    },

    // =============================================================
    // VALIDAR PEDIDO — MODAL & EJECUCIÓN
    // =============================================================
    _validatorItems: [],

    openValidatorFromFab: () => {
        CuentasUI._validatorItems = [];
        for (const id of CuentasUI._selectedProductIds) {
            const p = CuentasUI._allProducts.find(x => x.id === id);
            if (p) CuentasUI._validatorItems.push({ id: p.id, name: p.name, qty: 1 });
        }

        let modal = document.getElementById('modal-validator');
        if (modal) modal.remove();

        modal = document.createElement('div');
        modal.id = 'modal-validator';
        modal.className = 'modal-overlay centered';
        modal.innerHTML = `
        <div class="modal-centered no-scrollbar">
            <div class="flex justify-between items-center mb-4 pb-3 border-b border-zinc-800">
                <div>
                    <span class="text-[9px] font-mono text-cyan-400 uppercase tracking-widest block">Simulador BOM</span>
                    <h3 class="text-lg font-black text-white uppercase italic tracking-wide">Validar Pedido</h3>
                </div>
                <button onclick="document.getElementById('modal-validator').remove()" class="w-8 h-8 bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center">✕</button>
            </div>
            <div id="validator-selection" class="space-y-1.5 mb-4 max-h-48 overflow-y-auto no-scrollbar"></div>
            <div id="validator-results" class="mb-4"></div>
            <button onclick="CuentasUI.runValidation()"
                class="w-full py-3.5 bg-cyan-400 text-black font-black uppercase text-xs tracking-widest hover:bg-cyan-300 transition-colors cyber-cut-xs">
                <i class="ph-bold ph-check-circle mr-1"></i> Calcular Materiales Requeridos
            </button>
        </div>`;
        document.body.appendChild(modal);
        modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

        CuentasUI._renderValidatorSelection();
    },

    _renderValidatorSelection: () => {
        const container = document.getElementById('validator-selection');
        if (!container) return;
        container.innerHTML = CuentasUI._validatorItems.map((item, idx) => `
            <div class="flex items-center justify-between bg-zinc-900/90 border border-zinc-800 px-3 py-2">
                <span class="flex-1 text-xs font-semibold text-white truncate pr-2">${item.name}</span>
                <div class="flex items-center gap-1.5">
                    <button onclick="CuentasUI._adjustValidatorQty(${idx}, -1)" class="w-7 h-7 bg-black border border-zinc-700 text-white text-xs flex items-center justify-center hover:border-cyan-400">-</button>
                    <span class="text-sm font-mono font-bold text-cyan-400 w-7 text-center">${item.qty}</span>
                    <button onclick="CuentasUI._adjustValidatorQty(${idx}, 1)" class="w-7 h-7 bg-black border border-zinc-700 text-white text-xs flex items-center justify-center hover:border-cyan-400">+</button>
                    <button onclick="CuentasUI._removeValidatorItem(${idx}, ${item.id})" class="text-zinc-500 hover:text-red-400 text-xs ml-2 px-1">✕</button>
                </div>
            </div>
        `).join('');
    },

    _adjustValidatorQty: (index, delta) => {
        const item = CuentasUI._validatorItems[index];
        if (!item) return;
        item.qty = Math.max(1, item.qty + delta);
        CuentasUI._renderValidatorSelection();
    },

    _removeValidatorItem: (index, productId) => {
        CuentasUI._validatorItems.splice(index, 1);
        CuentasUI._selectedProductIds.delete(productId);
        CuentasUI.renderInventoryList(CuentasUI._products);
        CuentasUI.updateFab();
        CuentasUI._renderValidatorSelection();
        if (CuentasUI._validatorItems.length === 0) {
            const modal = document.getElementById('modal-validator');
            if (modal) modal.remove();
        }
    },

    runValidation: async () => {
        const results = document.getElementById('validator-results');
        const items = CuentasUI._validatorItems;

        if (items.length === 0) {
            Utils.notify('Agrega al menos un producto', 'warning');
            return;
        }

        results.innerHTML = '<div class="text-center text-cyan-400 text-xs py-3 font-mono"><i class="ph ph-circle-notch ph-spin mr-1"></i>Cruzando recetas contra stock...</div>';

        const supabase = window.supabaseClient;
        if (!supabase) return;

        try {
            const requirements = {};
            for (const item of items) {
                const prod = CuentasUI._allProducts.find(p => p.id === item.id);
                if (prod && prod.hasRecipe) {
                    const reqsByMat = {};
                    if (prod.baseRecipe) {
                        for (const r of prod.baseRecipe) {
                            reqsByMat[r.material_id] = (reqsByMat[r.material_id] || 0) + r.quantity_required;
                        }
                    }
                    let maxExtraReqs = {};
                    let maxExtraTotal = 0;
                    for (const vKey in prod.extraRecipes) {
                        const vReqs = {};
                        let vTotal = 0;
                        for (const r of prod.extraRecipes[vKey]) {
                            vReqs[r.material_id] = (vReqs[r.material_id] || 0) + r.quantity_required;
                            vTotal += r.quantity_required;
                        }
                        if (vTotal > maxExtraTotal) {
                            maxExtraTotal = vTotal;
                            maxExtraReqs = vReqs;
                        }
                    }
                    for (const matId in maxExtraReqs) {
                        reqsByMat[matId] = (reqsByMat[matId] || 0) + maxExtraReqs[matId];
                    }
                    for (const matId in reqsByMat) {
                        requirements[matId] = (requirements[matId] || 0) + reqsByMat[matId] * item.qty;
                    }
                }
            }

            const materialIds = Object.keys(requirements).map(Number);
            if (materialIds.length === 0) {
                results.innerHTML = '<div class="text-center text-amber-400 bg-amber-500/10 border border-amber-500/30 text-xs p-3 font-mono">⚠️ Los productos seleccionados no tienen receta vinculada.</div>';
                return;
            }

            const { data: mats, error: mErr } = await supabase
                .from('materials')
                .select('id, name, current_quantity, unit_measure')
                .in('id', materialIds);

            if (mErr) throw mErr;

            const matMap = {};
            (mats || []).forEach(m => { matMap[m.id] = m; });

            let allOk = true;
            const lines = [];

            for (const [matId, needed] of Object.entries(requirements)) {
                const mat = matMap[Number(matId)];
                if (!mat) {
                    lines.push({ name: `Material #${matId}`, needed, available: 0, unit: '?', ok: false });
                    allOk = false;
                    continue;
                }
                const available = mat.current_quantity || 0;
                const ok = available >= needed;
                if (!ok) allOk = false;
                lines.push({
                    name: mat.name,
                    needed: Math.round(needed * 100) / 100,
                    available: Math.round(available * 100) / 100,
                    unit: mat.unit_measure || '',
                    ok
                });
            }

            if (allOk) {
                results.innerHTML = `
                    <div class="bg-[#39FF14]/10 border border-[#39FF14]/40 p-3.5 space-y-2">
                        <div class="validator-result-ok text-xs font-mono uppercase tracking-wider text-center">✅ ¡Stock suficiente para todo el pedido!</div>
                        <div class="max-h-32 overflow-y-auto no-scrollbar space-y-1 pt-2 border-t border-white/10">
                            ${lines.map(l => `
                                <div class="flex justify-between text-[10px] font-mono">
                                    <span class="text-zinc-300 truncate pr-2">${l.name}</span>
                                    <span class="text-[#39FF14] shrink-0">Usa ${l.needed}${l.unit} / Hay ${l.available}${l.unit}</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>`;
            } else {
                const failLines = lines.filter(l => !l.ok);
                results.innerHTML = `
                    <div class="bg-red-950/40 border border-red-500/50 p-3.5">
                        <div class="validator-result-fail text-xs font-mono uppercase mb-2">❌ Faltan ${failLines.length} material(es):</div>
                        <div class="max-h-40 overflow-y-auto no-scrollbar space-y-1.5">
                            ${failLines.map(l => `
                                <div class="flex justify-between items-center text-[10px] py-1 border-b border-red-500/20 gap-2">
                                    <span class="text-zinc-200 font-semibold truncate">${l.name}</span>
                                    <span class="text-red-400 font-mono shrink-0">Pide ${l.needed}${l.unit} · Hay ${l.available}${l.unit} (-${Math.round((l.needed - l.available) * 100) / 100}${l.unit})</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>`;
            }

        } catch (e) {
            console.error('Error validando pedido:', e);
            results.innerHTML = '<div class="text-center text-red-400 text-xs py-2">Error al validar materiales</div>';
        }
    },

    // =============================================================
    // DASHBOARD — CARGA PRINCIPAL
    // =============================================================
    loadDashboard: async () => {
        const container = document.getElementById('dashboard-container');
        if (!container) return;
        container.innerHTML = '<div class="flex items-center justify-center h-44"><i class="ph ph-circle-notch ph-spin text-3xl text-purple-500"></i></div>';

        try {
            const monthVal = document.getElementById('dashboard-month').value;
            const [cardsHtml, chartsHtml, movementsHtml] = await Promise.all([
                CuentasUI._buildCards(monthVal),
                CuentasUI._buildCharts(monthVal),
                CuentasUI._buildMovements()
            ]);

            container.innerHTML = cardsHtml + chartsHtml + movementsHtml;
            CuentasUI._initCharts(monthVal);

        } catch (e) {
            console.error('Error cargando dashboard:', e);
            container.innerHTML = '<div class="text-center text-red-400 text-xs mt-8 font-mono">Error al cargar dashboard financiero</div>';
        }
    },

    // =============================================================
    // DASHBOARD — 5 TARJETAS DE BOLSILLOS + KPI STRIP
    // =============================================================
    _buildCards: async (monthVal) => {
        const supabase = window.supabaseClient;
        if (!supabase) return '';

        let orderIds = null;
        let ordersCount = 0;
        let startDate = null;
        let endDate = null;

        if (monthVal) {
            const [year, month] = monthVal.split('-').map(Number);
            startDate = new Date(year, month - 1, 1).toISOString();
            endDate = new Date(year, month, 1).toISOString();

            const { data: orders } = await supabase
                .from('orders')
                .select('id')
                .gte('created_at', startDate)
                .lt('created_at', endDate);
            orderIds = (orders || []).map(o => o.id);
            ordersCount = orderIds.length;
        } else {
            const { count } = await supabase.from('orders').select('id', { count: 'exact', head: true });
            ordersCount = count || 0;
        }

        // Consultas en paralelo:
        // - order_items con select('*') para soportar tanto columnas congeladas nuevas como esquema previo sin error
        // - financial_movements (los 4 bolsillos)
        // - sicma_quotes + products como respaldo exacto para ventas históricas
        let fmQuery = supabase.from('financial_movements').select('bucket, amount');
        if (monthVal) {
            fmQuery = fmQuery.gte('created_at', startDate).lt('created_at', endDate);
        }

        const oiPromise = (monthVal && (!orderIds || orderIds.length === 0))
            ? Promise.resolve({ data: [] })
            : (monthVal
                ? supabase.from('order_items').select('*').in('order_id', orderIds)
                : supabase.from('order_items').select('*'));

        const [oiRes, fmRes, quotesRes, prodsRes] = await Promise.all([
            oiPromise,
            fmQuery,
            supabase.from('sicma_quotes').select('product_id, results, created_at').not('product_id', 'is', null).order('created_at', { ascending: false }),
            supabase.from('products').select('id, specific_kwh_cost, specific_wear_cost, specific_labor_cost')
        ]);

        const oiRows = oiRes.data || [];
        const fmRows = fmRes.data || [];

        // Mapa de métricas desde la cotización más reciente de cada producto (respaldo histórico)
        const quoteMetricsByProduct = {};
        (quotesRes.data || []).forEach(q => {
            if (!q.product_id || quoteMetricsByProduct[q.product_id]) return;
            const r = q.results || {};
            const energy = Number(r.breakdown?.energy) || 0;
            const wear = Number(r.breakdown?.wear) || 0;
            const hard = r.hardCosts !== undefined ? Number(r.hardCosts) : (energy + wear);
            const risk = Number(r.breakdown?.failureRiskPremium) || 0;
            const labor = Number(r.breakdown?.labor ?? r.softCosts) || 0;
            const mp = r.materiaPrima !== undefined ? Number(r.materiaPrima) : ((Number(r.breakdown?.material) || 0) + (Number(r.breakdown?.supplies) || 0));
            const emp = r.reposicionOtros !== undefined ? Number(r.reposicionOtros) : (Number(r.breakdown?.packaging) || 0);
            const gwrld = Number(r.etiquetas?.fondoGwrld ?? r.fondoGwrld ?? ((mp + emp) * 0.5)) || 0;

            quoteMetricsByProduct[q.product_id] = {
                opCostNoLabor: hard + risk,
                laborCost: labor,
                gwrldFund: gwrld
            };
        });

        const prodMap = {};
        (prodsRes.data || []).forEach(p => { prodMap[p.id] = p; });

        // Acumular métricas por ítem vendido
        let sumProfit = 0;
        let sumGananciaReal = 0;
        let sumOpCost = 0;
        let sumLabor = 0;
        let sumFondoGwrld = 0;
        let totalUnitsSold = 0;
        let totalGrossRevenue = 0;

        for (const row of oiRows) {
            const qty = parseFloat(row.quantity) || 1;
            const profit = parseFloat(row.predicted_profit) || 0;
            const unitPrice = parseFloat(row.unit_price) || 0;
            const predPrice = parseFloat(row.predicted_price) || 0;
            const subtotal = row.subtotal !== undefined && row.subtotal !== null ? (parseFloat(row.subtotal) || 0) : (unitPrice * qty);

            totalUnitsSold += qty;
            totalGrossRevenue += subtotal;
            sumProfit += profit * qty;

            if (row.ganancia_real !== undefined && row.ganancia_real !== null) {
                sumGananciaReal += (parseFloat(row.ganancia_real) || 0) * qty;
            } else {
                sumGananciaReal += (profit + (unitPrice - predPrice)) * qty;
            }

            const qMetrics = quoteMetricsByProduct[row.product_id];
            const prod = prodMap[row.product_id];

            // Mano de Obra por Venta (columna congelada o respaldo desde cotización/producto)
            const hasFrozenLabor = row.predicted_labor_cost !== undefined && row.predicted_labor_cost !== null;
            const itemLabor = hasFrozenLabor
                ? (parseFloat(row.predicted_labor_cost) || 0)
                : (qMetrics ? qMetrics.laborCost : (parseFloat(prod?.specific_labor_cost) || 0));
            sumLabor += itemLabor * qty;

            // Costo Operativo = Luz + Máquina + Riesgo (SIN Mano de Obra para no duplicarse)
            let itemOpCost = 0;
            if (hasFrozenLabor) {
                itemOpCost = parseFloat(row.predicted_operational_cost) || 0;
            } else {
                const rawOp = parseFloat(row.predicted_operational_cost) || 0;
                const prodLabor = parseFloat(prod?.specific_labor_cost) || 0;
                itemOpCost = rawOp > 0 ? Math.max(0, rawOp - prodLabor) : (qMetrics ? qMetrics.opCostNoLabor : 0);
            }
            sumOpCost += itemOpCost * qty;

            // Fondo GWRLD (+0.5x MP + Empaque)
            const hasFrozenFondo = row.predicted_gwrld_fund !== undefined && row.predicted_gwrld_fund !== null;
            const itemFondo = hasFrozenFondo
                ? (parseFloat(row.predicted_gwrld_fund) || 0)
                : (qMetrics ? qMetrics.gwrldFund : 0);
            sumFondoGwrld += itemFondo * qty;
        }

        // Movimientos financieros (retiros por bolsillo)
        let fmGanancia = 0, fmOpCost = 0, fmManoObra = 0, fmFondoGwrld = 0;
        for (const row of fmRows) {
            const amt = parseFloat(row.amount) || 0;
            if (row.bucket === 'ganancia') fmGanancia += amt;
            else if (row.bucket === 'costo_operativo') fmOpCost += amt;
            else if (row.bucket === 'mano_de_obra') fmManoObra += amt;
            else if (row.bucket === 'fondo_gwrld') fmFondoGwrld += amt;
        }

        const saldoGanancia = sumProfit + fmGanancia;
        const saldoGananciaReal = sumGananciaReal + fmGanancia;
        const saldoOpCost = sumOpCost + fmOpCost;
        const saldoManoObra = sumLabor + fmManoObra;
        const saldoFondoGwrld = sumFondoGwrld + fmFondoGwrld;

        CuentasUI._lastPocketBalances = {
            ganancia: saldoGanancia,
            costo_operativo: saldoOpCost,
            mano_de_obra: saldoManoObra,
            fondo_gwrld: saldoFondoGwrld
        };

        const labelSuffix = monthVal ? 'del Mes' : 'Disponible';
        const realDiff = saldoGananciaReal - saldoGanancia;
        const realDiffSign = realDiff >= 0 ? '+' : '';

        const renderSubLedger = (generated, withdrawn) => `
            <div class="flex items-center justify-between text-[10px] font-mono text-zinc-500 pt-2.5 mt-3 border-t border-white/5">
                <span>Ventas: <strong class="text-zinc-300">${Utils.formatCurrency(generated)}</strong></span>
                ${withdrawn !== 0 ? `<span class="text-red-400">Retiros: ${Utils.formatCurrency(withdrawn)}</span>` : `<span class="text-zinc-600">Sin retiros</span>`}
            </div>`;

        return `
        <!-- Period Summary Strip -->
        <div class="grid grid-cols-3 gap-2.5">
            <div class="bg-zinc-900/75 border border-zinc-800/90 px-3.5 py-2.5 flex items-center justify-between cyber-cut-xs">
                <div>
                    <span class="text-[9px] font-mono text-zinc-500 uppercase tracking-wider block">Órdenes</span>
                    <span class="text-base sm:text-lg font-mono font-black text-white">${ordersCount}</span>
                </div>
                <i class="ph ph-receipt text-xl text-zinc-600 hidden sm:block"></i>
            </div>
            <div class="bg-zinc-900/75 border border-zinc-800/90 px-3.5 py-2.5 flex items-center justify-between cyber-cut-xs">
                <div>
                    <span class="text-[9px] font-mono text-zinc-500 uppercase tracking-wider block">Unidades</span>
                    <span class="text-base sm:text-lg font-mono font-black text-cyan-400">${totalUnitsSold}</span>
                </div>
                <i class="ph ph-package text-xl text-cyan-500/40 hidden sm:block"></i>
            </div>
            <div class="bg-zinc-900/75 border border-zinc-800/90 px-3.5 py-2.5 flex items-center justify-between cyber-cut-xs">
                <div class="min-w-0">
                    <span class="text-[9px] font-mono text-zinc-500 uppercase tracking-wider block">Facturación</span>
                    <span class="text-sm sm:text-lg font-mono font-black text-[#39FF14] truncate block">${Utils.formatCurrency(totalGrossRevenue)}</span>
                </div>
                <i class="ph ph-currency-circle-dollar text-xl text-[#39FF14]/40 hidden sm:block"></i>
            </div>
        </div>

        <!-- Fila 1: Tarjetas Principales de Ganancia (2) -->
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <!-- 1. Ganancia -->
            <div class="pocket-card hero" style="--card-accent: #39FF14;">
                <div class="flex items-start justify-between gap-2 mb-3">
                    <div class="flex items-center gap-2">
                        <div class="w-8 h-8 bg-[#39FF14]/10 border border-[#39FF14]/30 text-[#39FF14] flex items-center justify-center">
                            <i class="ph-bold ph-trend-up text-base"></i>
                        </div>
                        <div>
                            <div class="text-xs font-black text-white uppercase tracking-wider">Ganancia ${labelSuffix}</div>
                            <div class="text-[10px] font-mono text-zinc-500">Utilidad neta proyectada</div>
                        </div>
                    </div>
                    <button onclick="CuentasUI.openMovementForm('ganancia')" class="px-2.5 py-1 bg-zinc-900 hover:bg-[#39FF14] text-zinc-300 hover:text-black border border-zinc-700 hover:border-[#39FF14] text-[9px] font-mono font-bold uppercase tracking-wider transition-colors">
                        Retirar ↗
                    </button>
                </div>
                <div class="pocket-value text-[#39FF14]">${Utils.formatCurrency(saldoGanancia)}</div>
                ${renderSubLedger(sumProfit, fmGanancia)}
            </div>

            <!-- 2. Ganancia Real -->
            <div class="pocket-card hero" style="--card-accent: #00F5FF;">
                <div class="flex items-start justify-between gap-2 mb-3">
                    <div class="flex items-center gap-2">
                        <div class="w-8 h-8 bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 flex items-center justify-center">
                            <i class="ph-bold ph-seal-check text-base"></i>
                        </div>
                        <div>
                            <div class="text-xs font-black text-white uppercase tracking-wider">Ganancia Real ${labelSuffix}</div>
                            <div class="text-[10px] font-mono text-zinc-500">Ajustada al precio final cobrado</div>
                        </div>
                    </div>
                    <span class="px-2 py-0.5 text-[9px] font-mono font-bold border ${realDiff >= 0 ? 'text-cyan-300 bg-cyan-500/10 border-cyan-500/30' : 'text-red-400 bg-red-500/10 border-red-500/30'}">
                        ${realDiffSign}${Utils.formatCurrency(realDiff)} vs base
                    </span>
                </div>
                <div class="pocket-value text-cyan-400">${Utils.formatCurrency(saldoGananciaReal)}</div>
                ${renderSubLedger(sumGananciaReal, fmGanancia)}
            </div>
        </div>

        <!-- Fila 2: Bolsillos Operativos, Mano de Obra y Fondo GWRLD (3) -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            <!-- 3. Costo Operativo -->
            <div class="pocket-card" style="--card-accent: #FF6B00;">
                <div class="flex items-start justify-between gap-2 mb-3">
                    <div class="flex items-center gap-2">
                        <div class="w-8 h-8 bg-orange-500/10 border border-orange-500/30 text-orange-400 flex items-center justify-center">
                            <i class="ph-bold ph-lightning text-base"></i>
                        </div>
                        <div>
                            <div class="text-xs font-black text-white uppercase tracking-wider">Costo Operativo</div>
                            <div class="text-[10px] font-mono text-zinc-500">Luz + Máquina + Prima Riesgo</div>
                        </div>
                    </div>
                    <button onclick="CuentasUI.openMovementForm('costo_operativo')" class="px-2 py-1 bg-zinc-900 hover:bg-orange-500 text-zinc-300 hover:text-black border border-zinc-700 hover:border-orange-400 text-[9px] font-mono font-bold uppercase tracking-wider transition-colors">
                        Retirar ↗
                    </button>
                </div>
                <div class="pocket-value text-orange-400">${Utils.formatCurrency(saldoOpCost)}</div>
                ${renderSubLedger(sumOpCost, fmOpCost)}
            </div>

            <!-- 4. Mano de Obra por Venta -->
            <div class="pocket-card" style="--card-accent: #F59E0B;">
                <div class="flex items-start justify-between gap-2 mb-3">
                    <div class="flex items-center gap-2">
                        <div class="w-8 h-8 bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center">
                            <i class="ph-bold ph-wrench text-base"></i>
                        </div>
                        <div>
                            <div class="text-xs font-black text-white uppercase tracking-wider">Mano de Obra</div>
                            <div class="text-[10px] font-mono text-zinc-500">Pago por venta (post-proceso)</div>
                        </div>
                    </div>
                    <button onclick="CuentasUI.openMovementForm('mano_de_obra')" class="px-2 py-1 bg-zinc-900 hover:bg-amber-400 text-zinc-300 hover:text-black border border-zinc-700 hover:border-amber-300 text-[9px] font-mono font-bold uppercase tracking-wider transition-colors">
                        Retirar ↗
                    </button>
                </div>
                <div class="pocket-value text-amber-400">${Utils.formatCurrency(saldoManoObra)}</div>
                ${renderSubLedger(sumLabor, fmManoObra)}
            </div>

            <!-- 5. Fondo GWRLD -->
            <div class="pocket-card" style="--card-accent: #B026FF;">
                <div class="flex items-start justify-between gap-2 mb-3">
                    <div class="flex items-center gap-2">
                        <div class="w-8 h-8 bg-purple-500/15 border border-purple-500/40 text-purple-400 flex items-center justify-center">
                            <i class="ph-bold ph-vault text-base"></i>
                        </div>
                        <div>
                            <div class="text-xs font-black text-white uppercase tracking-wider">Fondo GWRLD</div>
                            <div class="text-[10px] font-mono text-zinc-500">+0.5x Materia Prima + Empaque</div>
                        </div>
                    </div>
                    <button onclick="CuentasUI.openMovementForm('fondo_gwrld')" class="px-2 py-1 bg-zinc-900 hover:bg-purple-500 text-zinc-300 hover:text-white border border-zinc-700 hover:border-purple-400 text-[9px] font-mono font-bold uppercase tracking-wider transition-colors">
                        Retirar ↗
                    </button>
                </div>
                <div class="pocket-value text-purple-400">${Utils.formatCurrency(saldoFondoGwrld)}</div>
                ${renderSubLedger(sumFondoGwrld, fmFondoGwrld)}
            </div>
        </div>`;
    },

    // =============================================================
    // DASHBOARD — GRÁFICAS
    // =============================================================
    _buildCharts: async () => {
        return `
        <div class="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            <div class="chart-box">
                <div class="flex items-center justify-between mb-3">
                    <span class="chart-title">🏆 Productos Más Vendidos</span>
                    <span class="text-[9px] font-mono text-zinc-600 uppercase">Top 8</span>
                </div>
                <div class="chart-canvas-wrap">
                    <canvas id="chart-top-products"></canvas>
                    <div id="chart-top-empty" class="hidden absolute inset-0 flex items-center justify-center text-xs font-mono text-zinc-600">Sin ventas en este período</div>
                </div>
            </div>
            <div class="chart-box">
                <div class="flex items-center justify-between mb-3">
                    <span class="chart-title">⚖️ Distribución Stock vs Custom</span>
                    <span class="text-[9px] font-mono text-zinc-600 uppercase">Unidades</span>
                </div>
                <div class="chart-canvas-wrap">
                    <canvas id="chart-stock-custom"></canvas>
                    <div id="chart-sc-empty" class="hidden absolute inset-0 flex items-center justify-center text-xs font-mono text-zinc-600">Sin ventas en este período</div>
                </div>
            </div>
        </div>`;
    },

    _initCharts: async (monthVal) => {
        const supabase = window.supabaseClient;
        if (!supabase) return;

        if (CuentasUI._charts.topProducts) CuentasUI._charts.topProducts.destroy();
        if (CuentasUI._charts.stockCustom) CuentasUI._charts.stockCustom.destroy();

        try {
            let orderIds;
            if (monthVal) {
                const [year, month] = monthVal.split('-').map(Number);
                const startDate = new Date(year, month - 1, 1).toISOString();
                const endDate = new Date(year, month, 1).toISOString();
                const { data: orders, error: ordErr } = await supabase
                    .from('orders')
                    .select('id')
                    .gte('created_at', startDate)
                    .lt('created_at', endDate);
                if (ordErr) throw ordErr;
                orderIds = (orders || []).map(o => o.id);
            } else {
                const { data: orders, error: ordErr } = await supabase.from('orders').select('id');
                if (ordErr) throw ordErr;
                orderIds = (orders || []).map(o => o.id);
            }

            let items = [];
            if (orderIds.length > 0) {
                const { data: oi, error: oiErr } = await supabase
                    .from('order_items')
                    .select('quantity, product_id, products(name, is_stock_item)')
                    .in('order_id', orderIds);
                if (oiErr) throw oiErr;
                items = oi || [];
            }

            if (items.length === 0) {
                document.getElementById('chart-top-empty')?.classList.remove('hidden');
                document.getElementById('chart-sc-empty')?.classList.remove('hidden');
                return;
            }

            const prodCounts = {};
            let stockQty = 0, customQty = 0;

            for (const item of items) {
                const qty = item.quantity || 1;
                const pName = item.products?.name || 'Desconocido';
                const isStock = item.products?.is_stock_item;

                prodCounts[pName] = (prodCounts[pName] || 0) + qty;
                if (isStock) stockQty += qty;
                else customQty += qty;
            }

            const sorted = Object.entries(prodCounts).sort((a, b) => b[1] - a[1]).slice(0, 8);

            const topCtx = document.getElementById('chart-top-products');
            if (topCtx) {
                CuentasUI._charts.topProducts = new Chart(topCtx, {
                    type: 'bar',
                    data: {
                        labels: sorted.map(s => s[0]),
                        datasets: [{
                            data: sorted.map(s => s[1]),
                            backgroundColor: 'rgba(57, 255, 20, 0.55)',
                            borderColor: '#39FF14',
                            borderWidth: 1
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        indexAxis: 'y',
                        plugins: { legend: { display: false } },
                        scales: {
                            x: {
                                ticks: { color: '#71717a', font: { size: 10 }, precision: 0 },
                                grid: { color: 'rgba(255,255,255,0.04)' }
                            },
                            y: {
                                ticks: { color: '#d4d4d8', font: { size: 10 } },
                                grid: { display: false }
                            }
                        }
                    }
                });
            }

            const scCtx = document.getElementById('chart-stock-custom');
            if (scCtx) {
                CuentasUI._charts.stockCustom = new Chart(scCtx, {
                    type: 'doughnut',
                    data: {
                        labels: [`Stock (${stockQty})`, `Custom (${customQty})`],
                        datasets: [{
                            data: [stockQty, customQty],
                            backgroundColor: ['rgba(0, 245, 255, 0.72)', 'rgba(176, 38, 255, 0.72)'],
                            borderColor: ['#00F5FF', '#B026FF'],
                            borderWidth: 1
                        }]
                    },
                    options: {
                        responsive: true,
                        maintainAspectRatio: false,
                        cutout: '62%',
                        plugins: {
                            legend: {
                                position: 'bottom',
                                labels: { color: '#d4d4d8', font: { size: 11 }, padding: 14 }
                            }
                        }
                    }
                });
            }

        } catch (e) {
            console.error('Error cargando gráficas:', e);
        }
    },

    // =============================================================
    // DASHBOARD — MOVIMIENTOS RECIENTES CON FILTRO
    // =============================================================
    _buildMovements: async () => {
        const supabase = window.supabaseClient;
        if (!supabase) return '';

        const [fmRes, mmRes] = await Promise.all([
            supabase.from('financial_movements')
                .select('id, bucket, amount, note, created_at')
                .order('created_at', { ascending: false })
                .limit(15),
            supabase.from('material_movements')
                .select('id, material_id, quantity, reason, note, created_at, materials(name, unit_measure)')
                .order('created_at', { ascending: false })
                .limit(15)
        ]);

        const all = [];
        (fmRes.data || []).forEach(r => all.push({ type: 'money', ...r }));
        (mmRes.data || []).forEach(r => all.push({ type: 'material', ...r }));
        all.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
        CuentasUI._recentMovements = all.slice(0, 20);

        return `
        <div class="chart-box">
            <div class="flex flex-wrap items-center justify-between gap-2 mb-3 pb-2.5 border-b border-zinc-800/80">
                <span class="chart-title">📜 Movimientos Recientes</span>
                <div class="flex items-center gap-1" id="movements-filter-bar">
                    <button onclick="CuentasUI.filterMovements('all')" data-mf="all" class="inv-pill active">Todos</button>
                    <button onclick="CuentasUI.filterMovements('money')" data-mf="money" class="inv-pill">💸 Dinero</button>
                    <button onclick="CuentasUI.filterMovements('material')" data-mf="material" class="inv-pill">🧪 Material</button>
                </div>
            </div>
            <div id="movements-list-body" class="space-y-1.5">
                ${CuentasUI._renderMovementsRows(CuentasUI._recentMovements)}
            </div>
        </div>`;
    },

    filterMovements: (filterType) => {
        CuentasUI._movementsFilter = filterType || 'all';
        document.querySelectorAll('#movements-filter-bar .inv-pill').forEach(b => {
            b.classList.toggle('active', b.dataset.mf === CuentasUI._movementsFilter);
        });
        const list = CuentasUI._movementsFilter === 'all'
            ? CuentasUI._recentMovements
            : CuentasUI._recentMovements.filter(m => m.type === CuentasUI._movementsFilter);
        const body = document.getElementById('movements-list-body');
        if (body) body.innerHTML = CuentasUI._renderMovementsRows(list);
    },

    _renderMovementsRows: (list) => {
        if (!list || list.length === 0) {
            return `<div class="text-center text-zinc-600 text-xs py-6 font-mono">Sin movimientos registrados en esta categoría</div>`;
        }

        const reasonLabels = {
            uso_personal: 'Uso Personal',
            stock_marketing: 'Stock / Marketing',
            reposicion: 'Reposición',
            ajuste_conteo: 'Ajuste de Conteo'
        };

        return list.map(m => {
            if (m.type === 'money') {
                const meta = CuentasUI._BUCKET_META[m.bucket] || {
                    shortLabel: m.bucket || 'Bolsillo',
                    color: '#a1a1aa',
                    badgeCls: 'text-zinc-300 bg-zinc-800 border-zinc-700',
                    icon: 'ph-coins'
                };
                const amtColor = m.amount >= 0 ? 'text-[#39FF14]' : 'text-red-400';
                return `
                <div class="movement-item" style="--mv-accent: ${meta.color};">
                    <div class="w-8 h-8 border ${meta.badgeCls} flex items-center justify-center shrink-0">
                        <i class="ph-bold ${meta.icon} text-sm"></i>
                    </div>
                    <div class="flex-1 min-w-0">
                        <div class="flex items-center gap-2">
                            <span class="text-xs text-white font-bold uppercase tracking-wide">${meta.shortLabel}</span>
                            <span class="text-[9px] font-mono px-1.5 py-0.5 border ${meta.badgeCls} uppercase">Retiro</span>
                        </div>
                        <div class="text-[11px] text-zinc-400 truncate mt-0.5">${m.note || 'Sin nota adicional'}</div>
                    </div>
                    <div class="text-right shrink-0">
                        <div class="text-sm font-mono font-bold ${amtColor}">${Utils.formatCurrency(m.amount)}</div>
                        <div class="text-[9px] font-mono text-zinc-600">${Utils.formatDate(m.created_at)}</div>
                    </div>
                </div>`;
            } else {
                const matName = m.materials?.name || `Material #${m.material_id}`;
                const unit = m.materials?.unit_measure || '';
                const qtyColor = m.quantity > 0 ? 'text-[#39FF14]' : 'text-red-400';
                const qtyPrefix = m.quantity > 0 ? '+' : '';
                return `
                <div class="movement-item" style="--mv-accent: #00F5FF;">
                    <div class="w-8 h-8 border border-cyan-500/30 bg-cyan-500/10 text-cyan-400 flex items-center justify-center shrink-0">
                        <i class="ph-bold ph-flask text-sm"></i>
                    </div>
                    <div class="flex-1 min-w-0">
                        <div class="text-xs text-white font-bold truncate">${matName}</div>
                        <div class="text-[11px] text-zinc-400 truncate mt-0.5">${reasonLabels[m.reason] || m.reason}${m.note ? ' — ' + m.note : ''}</div>
                    </div>
                    <div class="text-right shrink-0">
                        <div class="text-sm font-mono font-bold ${qtyColor}">${qtyPrefix}${m.quantity}${unit}</div>
                        <div class="text-[9px] font-mono text-zinc-600">${Utils.formatDate(m.created_at)}</div>
                    </div>
                </div>`;
            }
        }).join('');
    },

    // =============================================================
    // REGISTRAR MOVIMIENTO — MODAL (4 BOLSILLOS + MATERIAL)
    // =============================================================
    openMovementForm: (defaultBucket = 'ganancia') => {
        const existing = document.getElementById('movement-modal');
        if (existing) existing.remove();

        CuentasUI._selectedBucket = CuentasUI._BUCKET_META[defaultBucket] ? defaultBucket : 'ganancia';

        const bucketCardsHtml = Object.entries(CuentasUI._BUCKET_META).map(([key, meta]) => {
            const bal = CuentasUI._lastPocketBalances[key] || 0;
            const isSel = key === CuentasUI._selectedBucket;
            return `
            <button type="button" onclick="CuentasUI._selectBucket('${key}')" data-bucket="${key}"
                style="--b-color: ${meta.color};"
                class="bucket-option ${isSel ? 'selected' : ''}">
                <div class="flex items-center justify-between mb-1">
                    <span class="text-[11px] font-black text-white uppercase tracking-wide flex items-center gap-1.5">
                        <i class="ph-bold ${meta.icon} ${meta.textCls}"></i> ${meta.shortLabel}
                    </span>
                </div>
                <div class="text-[11px] font-mono font-bold ${meta.textCls}">${Utils.formatCurrency(bal)}</div>
                <div class="text-[9px] font-mono text-zinc-500 truncate mt-0.5">${meta.subtitle}</div>
            </button>`;
        }).join('');

        const modal = document.createElement('div');
        modal.id = 'movement-modal';
        modal.className = 'modal-overlay';
        modal.innerHTML = `
        <div class="modal-sheet no-scrollbar">
            <div class="flex justify-between items-center mb-4 pb-3 border-b border-zinc-800">
                <div>
                    <span class="text-[9px] font-mono text-purple-400 uppercase tracking-widest block">Tesorería &amp; Bodega</span>
                    <h3 class="text-lg font-black text-white uppercase italic tracking-wide">Registrar Movimiento</h3>
                </div>
                <button onclick="document.getElementById('movement-modal').remove()" class="w-8 h-8 bg-zinc-900 border border-zinc-800 text-zinc-400 hover:text-white flex items-center justify-center">✕</button>
            </div>

            <div class="tab-bar">
                <button class="tab-btn active" onclick="CuentasUI._switchMovementTab('dinero', this)">
                    <i class="ph-bold ph-money mr-1"></i> Retiro Bolsillo
                </button>
                <button class="tab-btn" onclick="CuentasUI._switchMovementTab('material', this)">
                    <i class="ph-bold ph-flask mr-1"></i> Ajuste Material
                </button>
            </div>

            <div id="tab-dinero">
                <input type="hidden" id="mv-bucket" value="${CuentasUI._selectedBucket}" />
                <div class="mb-4">
                    <label class="text-[10px] font-mono text-zinc-400 uppercase tracking-wider mb-2 block font-bold">Selecciona el Bolsillo</label>
                    <div class="grid grid-cols-2 gap-2" id="mv-bucket-grid">
                        ${bucketCardsHtml}
                    </div>
                </div>
                <div class="mb-4">
                    <label class="text-[10px] font-mono text-zinc-400 uppercase tracking-wider mb-1.5 block font-bold">Monto a Retirar (COP)</label>
                    <input type="number" id="mv-amount" placeholder="0" min="0" step="100"
                        class="w-full px-3.5 py-2.5 text-base font-mono font-bold">
                    <p class="text-[10px] font-mono text-zinc-500 mt-1">Se descontará del bolsillo seleccionado como retiro negativo.</p>
                </div>
                <div class="mb-5">
                    <label class="text-[10px] font-mono text-zinc-400 uppercase tracking-wider mb-1.5 block font-bold">Concepto / Nota <span id="note-required" class="text-zinc-500">(opcional)</span></label>
                    <textarea id="mv-note" rows="2" placeholder="Ej: Pago de energía, compra de resinas, pago mano de obra..."
                        class="w-full px-3.5 py-2 text-xs resize-none"></textarea>
                </div>
                <button onclick="CuentasUI._submitMoneyMovement()"
                    class="w-full py-3.5 bg-purple-600 hover:bg-purple-500 text-white font-black uppercase text-xs tracking-widest transition-colors border border-purple-400/50 cyber-cut-xs">
                    Confirmar Retiro
                </button>
            </div>

            <div id="tab-material" class="hidden">
                <div class="mb-4">
                    <label class="text-[10px] font-mono text-zinc-400 uppercase tracking-wider mb-1.5 block font-bold">Ubicación / Material</label>
                    <div id="mv-mat-hierarchy" class="space-y-2">
                        <div class="text-xs text-zinc-500 py-1 font-mono"><i class="ph ph-circle-notch ph-spin"></i> Cargando...</div>
                    </div>
                    <div id="mv-mat-selected" class="mt-3 p-2.5 bg-zinc-900 border border-cyan-500/40 hidden"></div>
                </div>
                <div class="mb-4">
                    <label class="text-[10px] font-mono text-zinc-400 uppercase tracking-wider mb-1.5 block font-bold">Cantidad</label>
                    <input type="number" id="mv-mat-qty" placeholder="0" step="any"
                        class="w-full px-3.5 py-2.5 text-sm font-mono font-bold">
                    <p class="text-[10px] font-mono text-zinc-500 mt-1">Negativo (-100) = consumo · Positivo (1000) = reposición</p>
                </div>
                <div class="mb-4">
                    <label class="text-[10px] font-mono text-zinc-400 uppercase tracking-wider mb-1.5 block font-bold">Razón</label>
                    <select id="mv-mat-reason" class="w-full px-3.5 py-2.5 text-xs font-mono">
                        <option value="uso_personal">Uso Personal</option>
                        <option value="stock_marketing">Stock / Marketing</option>
                        <option value="reposicion">Reposición</option>
                        <option value="ajuste_conteo">Ajuste de Conteo</option>
                    </select>
                </div>
                <div class="mb-5">
                    <label class="text-[10px] font-mono text-zinc-400 uppercase tracking-wider mb-1.5 block font-bold">Nota <span class="text-zinc-500">(opcional)</span></label>
                    <textarea id="mv-mat-note" rows="2" placeholder="Comentario adicional..."
                        class="w-full px-3.5 py-2 text-xs resize-none"></textarea>
                </div>
                <button onclick="CuentasUI._submitMaterialMovement()"
                    class="w-full py-3.5 bg-cyan-400 hover:bg-cyan-300 text-black font-black uppercase text-xs tracking-widest transition-colors cyber-cut-xs">
                    Guardar Ajuste de Material
                </button>
            </div>
        </div>`;
        document.body.appendChild(modal);
        modal.onclick = (e) => { if (e.target === modal) modal.remove(); };

        CuentasUI._onBucketChange();
        CuentasUI._selectedMaterialId = null;
        CuentasUI._initMaterialHierarchy();
    },

    _selectBucket: (bucketKey) => {
        if (!CuentasUI._BUCKET_META[bucketKey]) return;
        CuentasUI._selectedBucket = bucketKey;
        const hiddenInput = document.getElementById('mv-bucket');
        if (hiddenInput) hiddenInput.value = bucketKey;

        document.querySelectorAll('#mv-bucket-grid .bucket-option').forEach(btn => {
            btn.classList.toggle('selected', btn.dataset.bucket === bucketKey);
        });
        CuentasUI._onBucketChange();
    },

    _selectedMaterialId: null,

    _switchMovementTab: (tab, btnEl) => {
        document.getElementById('tab-dinero').classList.toggle('hidden', tab !== 'dinero');
        document.getElementById('tab-material').classList.toggle('hidden', tab !== 'material');
        const tabBar = btnEl.parentElement;
        tabBar.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
        btnEl.classList.add('active');
    },

    _onBucketChange: () => {
        const bucket = document.getElementById('mv-bucket')?.value || CuentasUI._selectedBucket;
        const meta = CuentasUI._BUCKET_META[bucket];
        const label = document.getElementById('note-required');
        if (label) {
            const req = meta?.noteRequired;
            label.textContent = req ? '(obligatoria)' : '(opcional)';
            label.className = req ? 'text-red-400' : 'text-zinc-500';
        }
    },

    // --- MATERIAL HIERARCHY ---
    _initMaterialHierarchy: async () => {
        const container = document.getElementById('mv-mat-hierarchy');
        if (!container) return;

        container.innerHTML = '<div class="text-xs text-zinc-500 py-1 font-mono"><i class="ph ph-circle-notch ph-spin"></i> Cargando Docks...</div>';

        const supabase = window.supabaseClient;
        const { data } = await supabase.from('materials').select('id, name').is('parent_id', null).order('name');

        if (!data || data.length === 0) {
            container.innerHTML = '<div class="text-xs text-zinc-500 font-mono">No hay ubicaciones raíz.</div>';
            return;
        }

        container.innerHTML = '';
        CuentasUI._renderHierarchySelect(0, data);
    },

    _renderHierarchySelect: (level, items) => {
        const container = document.getElementById('mv-mat-hierarchy');
        if (!container) return;

        container.querySelectorAll('.hier-select').forEach(sel => {
            if (parseInt(sel.dataset.level) >= level) sel.remove();
        });

        CuentasUI._clearMaterial();
        if (!items || items.length === 0) return;

        const select = document.createElement('select');
        select.className = 'w-full px-3 py-2.5 text-xs font-mono bg-black border border-zinc-700 text-white hier-select mb-2';
        select.dataset.level = level;

        let placeholder = '';
        switch (level) {
            case 0: placeholder = 'Seleccionar Nodo (Dock)...'; break;
            case 1: placeholder = 'Seleccionar Sección...'; break;
            case 2: placeholder = 'Seleccionar Cuadrante...'; break;
            case 3: placeholder = 'Seleccionar Celda...'; break;
            default: placeholder = 'Seleccionar Ítem...'; break;
        }

        select.innerHTML = `<option value="">-- ${placeholder} --</option>` + items.map(i => {
            const stockStr = i.unit_measure ? ` (Stock: ${i.current_quantity || 0} ${i.unit_measure})` : '';
            return `<option value="${i.id}" data-name="${i.name}" data-qty="${i.current_quantity || 0}" data-unit="${i.unit_measure || ''}">${i.name}${stockStr}</option>`;
        }).join('');

        select.onchange = (e) => CuentasUI._onHierarchyChange(level, e.target);
        container.appendChild(select);
    },

    _onHierarchyChange: async (level, selectEl) => {
        const val = selectEl.value;
        const selectedOption = selectEl.options[selectEl.selectedIndex];

        const container = document.getElementById('mv-mat-hierarchy');
        container.querySelectorAll('.hier-select').forEach(sel => {
            if (parseInt(sel.dataset.level) > level) sel.remove();
        });
        CuentasUI._clearMaterial();

        if (!val) return;

        const supabase = window.supabaseClient;
        const { data } = await supabase.from('materials').select('id, name, current_quantity, unit_measure').eq('parent_id', val).order('name');

        if (data && data.length > 0) {
            CuentasUI._renderHierarchySelect(level + 1, data);
        } else {
            const name = selectedOption.dataset.name;
            const qty = selectedOption.dataset.qty;
            const unit = selectedOption.dataset.unit;
            if (unit) {
                CuentasUI._selectMaterial(val, name, qty, unit);
            }
        }
    },

    _selectMaterial: (id, name, qty, unit) => {
        CuentasUI._selectedMaterialId = id;
        const selContainer = document.getElementById('mv-mat-selected');
        selContainer.classList.remove('hidden');
        selContainer.innerHTML = `
            <div class="flex items-center gap-2.5 text-xs">
                <i class="ph-bold ph-flask text-cyan-400 text-lg"></i>
                <div class="flex-1 min-w-0">
                    <div class="text-white font-bold truncate">${name}</div>
                    <div class="text-cyan-300 font-mono text-[11px]">Stock actual: ${qty} ${unit}</div>
                </div>
            </div>`;
    },

    _clearMaterial: () => {
        CuentasUI._selectedMaterialId = null;
        const selContainer = document.getElementById('mv-mat-selected');
        if (selContainer) {
            selContainer.classList.add('hidden');
            selContainer.innerHTML = '';
        }
    },

    // --- SUBMIT MONEY MOVEMENT ---
    _submitMoneyMovement: async () => {
        const bucket = document.getElementById('mv-bucket').value;
        const amountRaw = parseFloat(document.getElementById('mv-amount').value);
        const note = document.getElementById('mv-note').value.trim();
        const meta = CuentasUI._BUCKET_META[bucket];

        if (!amountRaw || amountRaw <= 0) {
            Utils.notify('Ingresa un monto mayor a 0', 'warning');
            return;
        }
        if (meta?.noteRequired && !note) {
            Utils.notify(`La nota es obligatoria para ${meta.shortLabel}`, 'warning');
            return;
        }

        const supabase = window.supabaseClient;
        const amount = -Math.abs(amountRaw);

        try {
            const payload = {
                bucket,
                amount,
                note: note || null,
                created_by: window.SYSTEM_USER_ID
            };

            const { error } = await supabase
                .from('financial_movements')
                .insert(payload);

            if (error) throw error;

            Utils.notify(`Retiro registrado en ${meta?.shortLabel || bucket}`, 'success');
            document.getElementById('movement-modal').remove();
            CuentasUI.loadDashboard();

        } catch (e) {
            console.error('Error registrando movimiento:', e);
            if (/check|bucket|23514/i.test(e.message || e.code || '')) {
                Utils.notify('Falta actualizar el CHECK de bolsillos en Supabase (ejecuta el SQL indicado)', 'error', 4000);
            } else {
                Utils.notify('Error: ' + e.message, 'error');
            }
        }
    },

    // --- SUBMIT MATERIAL MOVEMENT ---
    _submitMaterialMovement: async () => {
        const materialId = CuentasUI._selectedMaterialId;
        const quantity = parseFloat(document.getElementById('mv-mat-qty').value);
        const reason = document.getElementById('mv-mat-reason').value;
        const note = document.getElementById('mv-mat-note').value.trim();

        if (!materialId) {
            Utils.notify('Selecciona un material hoja', 'warning');
            return;
        }
        if (!quantity || quantity === 0) {
            Utils.notify('Ingresa una cantidad distinta de 0', 'warning');
            return;
        }

        const supabase = window.supabaseClient;

        try {
            const payload = {
                material_id: materialId,
                quantity,
                reason,
                note: note || null,
                created_by: window.SYSTEM_USER_ID
            };

            const { error } = await supabase
                .from('material_movements')
                .insert(payload);

            if (error) throw error;

            Utils.notify('Movimiento de material registrado', 'success');
            document.getElementById('movement-modal').remove();

            CuentasUI._materials = null;
            CuentasUI.loadDashboard();

        } catch (e) {
            console.error('Error registrando movimiento material:', e);
            Utils.notify('Error: ' + e.message, 'error');
        }
    }
};
