// MASTER USER ID (Para todas las ventas POS)
const MASTER_USER_ID = "c4a011c5-d8af-47ab-bc2f-f245b3cf6462";

const WizardLogic = {
    goToStep: (stepNum) => {
        // Combo Mode skip logic
        if (OrdersUI.state.isComboMode && stepNum === 2) stepNum = 3;

        if (stepNum === 2 && OrdersUI.state.selectedProductIds.size === 0) return Utils.notify("Selecciona al menos un producto", "warning");
        if (stepNum === 3 && OrdersUI.state.isComboMode && OrdersUI.state.selectedProductIds.size === 0) return Utils.notify("Selecciona al menos un combo", "warning");
        
        if (stepNum === 3) {
            if (OrdersUI.state.isComboMode) {
                WizardLogic.buildCartFromStep1Directly();
            } else {
                if (!WizardLogic.validateStep2()) return;
                WizardLogic.buildCartFromStep2();
            }
        }

        document.getElementById('view-home').classList.add('hidden');
        document.getElementById('view-pos').classList.remove('hidden');
        document.getElementById('view-pos').classList.add('flex');

        [1, 2, 3, 4].forEach(n => document.getElementById(`step-${n}`).classList.add('hidden'));
        document.getElementById(`step-${stepNum}`).classList.remove('hidden');

        if (stepNum === 1) OrdersUI.renderStep1();
        if (stepNum === 2) OrdersUI.renderStep2();
        if (stepNum === 3) OrdersUI.renderStep3();
        if (stepNum === 4) CartManager.prepareCheckout();

        OrdersUI.updateParentHeader('wizard', stepNum);
        OrdersUI.state.currentStep = stepNum;
    },

    nextStep: () => {
        let next = OrdersUI.state.currentStep + 1;
        if (OrdersUI.state.isComboMode && OrdersUI.state.currentStep === 1) next = 3;
        WizardLogic.goToStep(next);
    },

    toggleProductSelection: (id) => {
        const set = OrdersUI.state.selectedProductIds;
        if (set.has(id)) set.delete(id);
        else set.add(id);
        OrdersUI.renderStep1();
    },

    updateNextButtonState: () => {
        const btn = document.getElementById('btn-next-1');
        if (!btn) return;
        if (OrdersUI.state.selectedProductIds.size > 0) {
            btn.disabled = false;
            btn.classList.remove('opacity-50', 'cursor-not-allowed');
        } else {
            btn.disabled = true;
            btn.classList.add('opacity-50', 'cursor-not-allowed');
        }
    },

    adjustQty: (id, delta) => {
        const input = document.getElementById(`qty-${id}`);
        if (!input) return;
        let val = parseInt(input.value) || 1;
        val += delta;
        if (val < 1) val = 1;
        input.value = val;
    },

    // --- NUEVO: Selección con Precio Dinámico ---
    selectVariantForProduct: (prodId, variantName, variantId, variantPrice, btnElement) => {
        const allBtns = document.querySelectorAll(`.variant-btn-${prodId}`);
        allBtns.forEach(b => {
            b.classList.remove('variant-selected', 'border-[#39FF14]');
            b.classList.add('border-zinc-700', 'text-zinc-400');
        });
        btnElement.classList.remove('border-zinc-700', 'text-zinc-400');
        btnElement.classList.add('variant-selected');

        // Actualizar datos en la tarjeta
        const card = document.getElementById(`config-card-${prodId}`);
        if (card) {
            card.dataset.selectedVariantId = variantId;
            card.dataset.selectedVariantName = variantName;
            card.dataset.finalPrice = variantPrice; // Guardamos el precio específico
            card.classList.remove('border-red-500');

            // Actualizar visualmente el precio en la tarjeta
            const priceDisplay = document.getElementById(`price-display-${prodId}`);
            if (priceDisplay) {
                priceDisplay.innerText = Utils.formatCurrency(variantPrice);
                // Animación sutil
                priceDisplay.classList.add('text-white', 'scale-110');
                setTimeout(() => priceDisplay.classList.remove('text-white', 'scale-110'), 200);
            }
        }
    },

    validateStep2: () => {
        const cards = document.querySelectorAll('.product-config-card');
        let isValid = true;
        let firstError = null;

        cards.forEach(card => {
            const hasVariants = card.dataset.hasVariants === 'true';
            const selectedId = card.dataset.selectedVariantId;

            if (hasVariants && (!selectedId || selectedId === 'undefined')) {
                isValid = false;
                card.classList.add('border-red-500', 'animate-pulse');
                setTimeout(() => card.classList.remove('animate-pulse'), 1000);
                if (!firstError) firstError = card;
            }
        });

        if (!isValid) {
            Utils.notify("Faltan variantes por seleccionar", "error");
            if (firstError) firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        return isValid;
    },

    buildCartFromStep2: () => {
        CartManager.cart = [];
        const cards = document.querySelectorAll('.product-config-card');

        cards.forEach(card => {
            const id = parseInt(card.dataset.id);
            const p = OrdersUI.state.products.find(x => x.id === id);
            const qty = parseInt(document.getElementById(`qty-${id}`).value) || 1;
            const variantId = card.dataset.selectedVariantId || null;
            const variantName = card.dataset.selectedVariantName || (p.product_colors?.length > 0 ? null : 'N/A');

            // USAR EL PRECIO SELECCIONADO (Si hay variante, se usó el data-final-price)
            // Si no hay variante, se usó el default en renderStep2
            const finalUnitPrice = parseFloat(card.dataset.finalPrice) || (p.sale_price || p.base_price);

            if (p.product_colors?.length > 0 && !variantName) return;

            const snap = OrdersUI.getProductFinancialSnapshot(p);

            CartManager.cart.push({
                uniqueId: Date.now() + Math.random(),
                productId: id,
                name: p.name,
                basePrice: finalUnitPrice, // Aquí va el precio correcto
                qty: qty,
                variantName: variantName,
                variantId: variantId,
                // Fotografía congelada para Cuentas: Costo Operativo (Luz+Máquina+Riesgo), Mano de Obra y Fondo GWRLD separados.
                predictedPrice: p.base_price || 0,
                predictedProfit: p.profit_margin || 0,
                predictedOperationalCost: snap.operationalCost,
                predictedLaborCost: snap.laborCost,
                predictedGwrldFund: snap.gwrldFund
            });
        });
    },

    buildCartFromStep1Directly: () => {
        CartManager.cart = [];
        const items = OrdersUI.state.isComboMode ? OrdersUI.state.bundles : OrdersUI.state.products;

        for (const id of OrdersUI.state.selectedProductIds) {
            const p = items.find(x => x.id === id);
            if (!p) continue;

            const finalUnitPrice = p.sale_price || p.base_price;
            const snap = OrdersUI.getProductFinancialSnapshot(p);

            CartManager.cart.push({
                uniqueId: Date.now() + Math.random(),
                productId: id,
                name: p.name,
                basePrice: finalUnitPrice,
                qty: 1,
                variantName: 'N/A',
                variantId: null,
                predictedPrice: p.base_price || 0,
                predictedProfit: p.profit_margin || 0,
                predictedOperationalCost: snap.operationalCost,
                predictedLaborCost: snap.laborCost,
                predictedGwrldFund: snap.gwrldFund
            });
        }
    }
};

const CartManager = {
    cart: [],

    renderReviewTable: () => {
        const container = document.getElementById('step3-cart-list');
        if (!container) return;

        if (CartManager.cart.length === 0) {
            container.innerHTML = '<div class="text-center p-10 text-zinc-500 font-mono text-xs">CARRITO VACÍO</div>';
            document.getElementById('step3-subtotal').innerText = "$0";
            return;
        }

        let subtotal = 0;
        container.innerHTML = CartManager.cart.map(item => {
            const total = item.basePrice * item.qty;
            subtotal += total;
            return `
            <div class="bg-zinc-950 border border-zinc-800 p-3 flex justify-between items-center group hover:border-zinc-700 transition-colors">
                <div class="flex items-center gap-4">
                    <button onclick="CartManager.removeItem(${item.uniqueId})" class="text-zinc-600 hover:text-red-500 transition-colors"><i class="ph-fill ph-minus-circle text-xl"></i></button>
                    <div>
                        <div class="text-sm font-bold text-white uppercase tracking-tight">${item.name}</div>
                        <div class="text-[10px] text-zinc-500 font-mono mt-1 flex items-center gap-2">
                            <span class="text-zinc-400 font-bold">${Utils.formatCurrency(item.basePrice)} c/u</span>
                            ${item.variantName !== 'N/A' ? `<span class="bg-zinc-800 text-[#39FF14] px-1.5 py-0.5 rounded text-[9px] uppercase font-bold border border-zinc-700">${item.variantName}</span>` : ''}
                        </div>
                    </div>
                </div>
                <div class="flex items-center gap-4 shrink-0">
                    <div class="flex items-center bg-black border border-zinc-800 rounded overflow-hidden">
                        <button onclick="CartManager.adjustCartQty(${item.uniqueId}, -1)" class="w-7 h-7 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors">-</button>
                        <div class="w-8 text-center text-xs font-mono text-white">${item.qty}</div>
                        <button onclick="CartManager.adjustCartQty(${item.uniqueId}, 1)" class="w-7 h-7 flex items-center justify-center text-zinc-400 hover:text-white hover:bg-zinc-800 transition-colors">+</button>
                    </div>
                    <div class="text-[#39FF14] font-mono font-bold w-20 text-right">${Utils.formatCurrency(total)}</div>
                </div>
            </div>`;
        }).join('');

        const subEl = document.getElementById('step3-subtotal');
        if (subEl) subEl.innerText = Utils.formatCurrency(subtotal);
    },

    removeItem: (uid) => {
        CartManager.cart = CartManager.cart.filter(x => x.uniqueId !== uid);
        CartManager.renderReviewTable();
        // Si el carrito queda vacío y estamos en combos, devolvemos al paso 1 (ya que el paso 2 se salta)
        if (CartManager.cart.length === 0) {
            const emptyStep = OrdersUI.state.isComboMode ? 1 : 2;
            WizardLogic.goToStep(emptyStep);
        }
    },

    adjustCartQty: (uid, delta) => {
        const item = CartManager.cart.find(x => x.uniqueId === uid);
        if (item) {
            item.qty += delta;
            if (item.qty < 1) item.qty = 1;
            CartManager.renderReviewTable();
        }
    },

    clearAll: () => {
        showConfirmModal("¿Eliminar todos los items?", () => {
            CartManager.cart = [];
            WizardLogic.goToStep(1);
        });
    },

    prepareCheckout: () => {
        const subtotal = CartManager.cart.reduce((s, i) => s + (i.basePrice * i.qty), 0);
        const suggEl = document.getElementById('suggested-total');
        if (suggEl) suggEl.innerText = Utils.formatCurrency(subtotal);

        const inputTotal = document.getElementById('final-total');
        // Solo prellenar si está vacío para permitir edición
        if (inputTotal && !inputTotal.value) inputTotal.value = subtotal;

        CartManager.recalcFinal();
    },

    recalcFinal: () => {
        const inputTotal = document.getElementById('final-total');
        if (!inputTotal) return;

        const manualTotal = parseFloat(inputTotal.value) || 0;
        const subtotalCatalog = CartManager.cart.reduce((s, i) => s + (i.basePrice * i.qty), 0);

        // Ganancia real de cada producto (de la calculadora), no un 30% asumido para todos.
        const baseProfit = CartManager.cart.reduce((s, i) => s + ((i.predictedProfit || 0) * i.qty), 0);
        const diff = manualTotal - subtotalCatalog;
        const totalProfit = manualTotal > 0 ? (baseProfit + diff) : 0;

        const profitEl = document.getElementById('final-profit');
        if (profitEl) profitEl.value = Math.round(totalProfit);

        const diffEl = document.getElementById('profit-diff');
        if (diffEl) {
            diffEl.innerText = (diff >= 0 ? '+' : '') + Utils.formatCurrency(diff);
            diffEl.className = diff >= 0 ? "text-[#39FF14] font-mono" : "text-red-500 font-mono";
        }
    },

    submitOrder: async () => {
        const total = parseFloat(document.getElementById('final-total').value);
        if (!total || total <= 0) return Utils.notify("Monto inválido", "error");

        const btn = document.getElementById('btn-submit-order');
        const originalText = btn.innerText;
        btn.disabled = true;
        btn.innerText = "PROCESANDO...";

        try {
            const supabase = window.supabaseClient;

            // 1. Crear Orden (USANDO MASTER_USER_ID)
            const { data: order, error } = await supabase.from('orders').insert([{
                user_id: MASTER_USER_ID, // <--- CAMBIO AQUÍ
                total_amount: total,
                total_profit: parseFloat(document.getElementById('final-profit').value) || 0,
                status: 'paid',
                payment_method: 'cash_pos',
                shipping_address: {},
                guest_info: document.getElementById('final-client').value || "CONSUMIDOR FINAL",
                order_source: 'manual_pos'
            }]).select().single();

            if (error) throw error;

            const factor = (CartManager.cart.reduce((s, i) => s + i.basePrice * i.qty, 0) || 1);
            const ratio = total / factor;

            // Receta (base + variante) de todos los productos del carrito, en una sola consulta.
            const productIds = [...new Set(CartManager.cart.map(i => i.productId))];
            const { data: allBom } = await supabase.from('product_bom').select('product_id, material_id, quantity_required, product_color_id').in('product_id', productIds);

            for (const item of CartManager.cart) {
                const baseOrderItem = {
                    order_id: order.id,
                    product_id: item.productId,
                    quantity: item.qty,
                    unit_price: item.basePrice * ratio,
                    subtotal: (item.basePrice * item.qty) * ratio,
                    selected_color: item.variantName === 'N/A' ? null : item.variantName,
                    selected_size: 'ÚNICA',
                    predicted_price: item.predictedPrice || 0,
                    predicted_profit: item.predictedProfit || 0,
                    predicted_operational_cost: item.predictedOperationalCost || 0
                };
                let { data: insertedItem, error: itemError } = await supabase.from('order_items').insert({
                    ...baseOrderItem,
                    predicted_labor_cost: item.predictedLaborCost || 0,
                    predicted_gwrld_fund: item.predictedGwrldFund || 0
                }).select().single();

                if (itemError && /predicted_labor_cost|predicted_gwrld_fund|PGRST204|42703/i.test(itemError.message || itemError.code || '')) {
                    ({ data: insertedItem, error: itemError } = await supabase.from('order_items').insert(baseOrderItem).select().single());
                }

                if (itemError) throw itemError;

                // Consumo real de esta línea: receta base + la de la variante elegida (si hay).
                // Esto es lo que dispara el descuento real de inventario (ya conectado en Supabase).
                const recipeRows = (allBom || []).filter(b =>
                    b.product_id === item.productId &&
                    (b.product_color_id === null || String(b.product_color_id) === String(item.variantId))
                );
                if (recipeRows.length > 0) {
                    const consumptionPayload = recipeRows.map(r => ({
                        order_item_id: insertedItem.id,
                        material_id: r.material_id,
                        quantity: r.quantity_required * item.qty
                    }));
                    const { error: qmError } = await supabase.from('quote_materials').insert(consumptionPayload);
                    if (qmError) console.error('❌ Error registrando consumo de material:', qmError);
                }

                const { data: prod } = await supabase.from('products').select('stock_quantity').eq('id', item.productId).single();
                if (prod) {
                    await supabase.from('products').update({
                        stock_quantity: Math.max(0, prod.stock_quantity - item.qty)
                    }).eq('id', item.productId);
                }
            }

            Utils.notify(`Venta #${order.id} Registrada`, "success");
            OrdersUI.switchView('home');

            // Limpiar formulario final
            document.getElementById('final-total').value = '';
            document.getElementById('final-client').value = '';
            document.getElementById('final-profit').value = '';

        } catch (e) {
            console.error(e);
            Utils.notify("Error: " + e.message, "error");
        } finally {
            btn.disabled = false;
            btn.innerText = originalText;
        }
    }
};