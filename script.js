// Global constant lookup tables for custom dynamic colored resources mapping
const RESOURCE_COLORS = {
    0: { name: 'A', bg: 'bg-indigo-600', text: 'text-indigo-400', border: 'border-indigo-500/30', hex: '#4f46e5' },
    1: { name: 'B', bg: 'bg-emerald-600', text: 'text-emerald-400', border: 'border-emerald-500/30', hex: '#059669' },
    2: { name: 'C', bg: 'bg-amber-600', text: 'text-amber-400', border: 'border-amber-500/30', hex: '#d97706' },
    3: { name: 'D', bg: 'bg-fuchsia-600', text: 'text-fuchsia-400', border: 'border-fuchsia-500/30', hex: '#c026d3' }
};
//MAIN ENGINE/LOGIC
class BankersEngine {
    constructor() {
        this.resetState();
    }

    resetState() {
        this.numProcesses = 5;
        this.numResources = 3;
        this.allocation = [];
        this.max = [];
        this.need = [];
        this.available = [];
    }

    calculateNeedMatrix() {
        this.need = [];
        for (let i = 0; i < this.numProcesses; i++) {
            this.need[i] = [];
            for (let j = 0; j < this.numResources; j++) {
                this.need[i][j] = Math.max(0, this.max[i][j] - this.allocation[i][j]);
            }
        }
        return this.need;
    }

    
     //checking execution condition
    isLessThanOrEqual(needRow, workVector) {
        for (let j = 0; j < this.numResources; j++) {
            if (needRow[j] > workVector[j]) return false;
        }
        return true;
    }
}

// 2. STATE CONTROLLER (MANAGES STEPS, PLAY, PAUSE, RESET)
class StateController {
    constructor(engine, uiManager, animationManager, logger) {
        this.engine = engine;
        this.ui = uiManager;
        this.animator = animationManager;
        this.logger = logger;
        
        this.isPlaying = false;
        this.playInterval = null;
        this.currentStepIndex = 0;
        this.steps = []; // Precompiled visual execution step queue
        
        this.initEventListeners();
    }

    initEventListeners() {
        document.getElementById('btn-generate').addEventListener('click', () => this.generateMockData());
        document.getElementById('input-processes').addEventListener('change', () => this.generateMockData());
        document.getElementById('input-resources').addEventListener('change', () => this.generateMockData());
        
        document.getElementById('btn-next').addEventListener('click', () => this.stepForward());
        document.getElementById('btn-play').addEventListener('click', () => this.play());
        document.getElementById('btn-pause').addEventListener('click', () => this.pause());
        document.getElementById('btn-reset').addEventListener('click', () => this.resetSimulation());
    }

    generateMockData() {
        this.pause();
        this.engine.numProcesses = parseInt(document.getElementById('input-processes').value);
        this.engine.numResources = parseInt(document.getElementById('input-resources').value);
        
        // Build balanced random data sets
        this.engine.allocation = [];
        this.engine.max = [];
        this.engine.available = [];
        
        for (let j = 0; j < this.engine.numResources; j++) {
            this.engine.available.push(Math.floor(Math.random() * 3) + 2); // 2 to 4
        }

        for (let i = 0; i < this.engine.numProcesses; i++) {
            this.engine.allocation[i] = [];
            this.engine.max[i] = [];
            for (let j = 0; j < this.engine.numResources; j++) {
                const allocVal = Math.floor(Math.random() * 3); // 0 to 2
                const maxVal = allocVal + Math.floor(Math.random() * 4); // Up to alloc + 3
                this.engine.allocation[i].push(allocVal);
                this.engine.max[i].push(maxVal);
            }
        }
        
        this.engine.calculateNeedMatrix();
        this.resetSimulation();
        this.logger.log("Generated dynamic system vectors and matrices.", "system");
    }

    resetSimulation() {
    this.pause();
    this.currentStepIndex = 0;

    this.engine.calculateNeedMatrix();

    this.compileSimulationSteps();
    this.ui.renderMatrixTables(this.engine);
    this.ui.renderInitialState(this.engine);
    this.ui.updateWorkVectorDisplay(this.engine.available);
    this.ui.resetSafetyStatus();

    this.logger.clear();
    this.logger.log("Simulator engine re-initialized. Ready for evaluation.", "system");

    this.animator.animateMatrixArrival();
    }

    readInputsFromUI() {
        // Fallback safety to scrape manual adjustments made on inputs directly inside tables
        const rows = document.querySelectorAll('#matrix-tbody tr');
        if (rows.length === this.engine.numProcesses) {
            for (let i = 0; i < this.engine.numProcesses; i++) {
                for (let j = 0; j < this.engine.numResources; j++) {
                    const allocInp = document.getElementById(`alloc-${i}-${j}`);
                    const maxInp = document.getElementById(`max-${i}-${j}`);
                    if (allocInp && maxInp) {
                        this.engine.allocation[i][j] = parseInt(allocInp.value) || 0;
                        this.engine.max[i][j] = parseInt(maxInp.value) || 0;
                    }
                }
            }
            for (let j = 0; j < this.engine.numResources; j++) {
                const availInp = document.getElementById(`avail-input-${j}`);
                if (availInp) this.engine.available[j] = parseInt(availInp.value) || 0;
            }
            this.engine.calculateNeedMatrix();
        }
    }

    /**
     * PRE-COMPILER VISUAL STEP ENGINE
     * Maps the full execution cycle into operational instructions
     */
    compileSimulationSteps() {
        this.steps = [];
        
        // Phase 1: Matrix calculation step events
        for (let i = 0; i < this.engine.numProcesses; i++) {
            for (let j = 0; j < this.engine.numResources; j++) {
                this.steps.push({
                    type: 'COMPUTE_NEED_CELL',
                    pIndex: i,
                    rIndex: j,
                    allocVal: this.engine.allocation[i][j],
                    maxVal: this.engine.max[i][j],
                    needVal: this.engine.need[i][j]
                });
            }
            
        }

        


        // Phase 2: Chronological Safety Evaluation Analysis Loop
        let work = [...this.engine.available];
        let finish = new Array(this.engine.numProcesses).fill(false);
        let safeSequence = [];
        
        let checkedCount = 0;
        let loopLimit = this.engine.numProcesses * this.engine.numProcesses;
        let stepSafetyCounter = 0;

        // Clone tracking arrays for real loop logging simulation
        while (checkedCount < this.engine.numProcesses && stepSafetyCounter < loopLimit) {
            let foundExecutableProcess = false;

            for (let i = 0; i < this.engine.numProcesses; i++) {
                stepSafetyCounter++;
                if (!finish[i]) {
                    const currentNeed = this.engine.need[i];
                    const canExecute = this.engine.isLessThanOrEqual(currentNeed, work);
                    
                    this.steps.push({
                        type: 'CHECK_PROCESS_SAFETY',
                        pIndex: i,
                        need: [...currentNeed],
                        workBefore: [...work],
                        isSafe: canExecute,
                        finishState: [...finish]
                    });

                    if (canExecute) {
                        // Resource accumulation simulation
                        for (let j = 0; j < this.engine.numResources; j++) {
                            work[j] += this.engine.allocation[i][j];
                        }
                        finish[i] = true;
                        safeSequence.push(i);
                        foundExecutableProcess = true;
                        checkedCount++;

                        this.steps.push({
                            type: 'EXECUTE_PROCESS_RESOURCE_RELEASE',
                            pIndex: i,
                            allocRow: [...this.engine.allocation[i]],
                            workAfter: [...work],
                            sequenceSoFar: [...safeSequence]
                        });
                    }
                }
            }

            if (!foundExecutableProcess) {
                // System is locked in Unsafe deadlocks
                this.steps.push({
                    type: 'SYSTEM_UNSAFE_DEADLOCK',
                    remaining: finish.map((f, idx) => f ? null : idx).filter(v => v !== null)
                });
                return;
            }
        }

        if (safeSequence.length === this.engine.numProcesses) {
            this.steps.push({
                type: 'SYSTEM_SAFE_COMPLETED',
                sequence: safeSequence
            });
        }
    }

    stepForward() {
    // If we are at the very beginning of a manual step-through, capture current UI inputs
    if (this.currentStepIndex === 0) {
        this.readInputsFromUI();
        this.compileSimulationSteps();
    }

    if (this.currentStepIndex >= this.steps.length) {
        this.pause();
        this.logger.log("Simulation complete. No further steps remaining.", "system");
        return;
    }

    const step = this.steps[this.currentStepIndex];
    this.executeVisualStep(step);
    this.currentStepIndex++;
}

    executeVisualStep(step) {
        switch(step.type) {
            case 'COMPUTE_NEED_CELL':
                this.ui.highlightNeedCalculationCell(step.pIndex, step.rIndex);
                this.ui.updateFormulaDisplay(`Need[P${step.pIndex}][${RESOURCE_COLORS[step.rIndex].name}] = ${step.maxVal} - ${step.allocVal} = ${step.needVal}`);
                document.getElementById(`need-${step.pIndex}-${step.rIndex}`).textContent = step.needVal;
                this.logger.log(`Calculated Need cell for P${step.pIndex} Resource ${RESOURCE_COLORS[step.rIndex].name}: ${step.maxVal} - ${step.allocVal} = ${step.needVal}`, 'calc');
                break;

            case 'CHECK_PROCESS_SAFETY':
                this.ui.clearAllCellHighlights();
                this.ui.setProcessCardChecking(step.pIndex);
                this.ui.updateWorkVectorDisplay(step.workBefore);
                
                const conditionStr = `[${step.need.join(',')}] ≤ [${step.workBefore.join(',')}]`;
                if (step.isSafe) {
                    this.ui.setExplanationCard(true, `Process P${step.pIndex} evaluation: SUCCESS. <br><span class='font-mono text-emerald-400'>Need ${conditionStr}</span>. System has enough resources to execute.`);
                    this.logger.log(`Checking Process P${step.pIndex}: Need ${conditionStr} holds TRUE. Proceeding to execution.`, 'success');
                } else {
                    this.ui.setExplanationCard(false, `Process P${step.pIndex} evaluation: FAILED. <br><span class='font-mono text-rose-400'>Need ${conditionStr}</span> is FALSE. Insufficient Work tokens. Process passes to back of queue.`);
                    this.logger.log(`Checking Process P${step.pIndex}: Need ${conditionStr} holds FALSE. Deferred.`, 'warn');
                    this.animator.animateProcessRejection(step.pIndex);
                }
                break;

            case 'EXECUTE_PROCESS_RESOURCE_RELEASE':
                this.ui.setProcessCardSafe(step.pIndex);
                this.animator.animateResourceTransfer(step.pIndex, true, () => {
                    this.ui.updateWorkVectorDisplay(step.workAfter);
                    this.ui.updateTimeline(step.sequenceSoFar);
                    this.ui.updateTokenPool(step.workAfter);
                });
                this.ui.setExplanationCard(true, `Process P${step.pIndex} completed execution successfully. Released allocated tokens back to resource pool. <br><span class='font-mono text-emerald-400'>New Work = Work + Allocation</span>`);
                this.logger.log(`Process P${step.pIndex} ran cleanly. Relinquished resources [${step.allocRow.join(',')}] to main system pool.`, 'info');
                break;

            case 'SYSTEM_UNSAFE_DEADLOCK':
                this.ui.triggerSystemPanicState(step.remaining);
                this.logger.log(`CRITICAL WARNING: System entered an UNSAFE deadlocked state! Remaining active processes [P${step.remaining.join(', P')}] cannot resolve requests.`, 'danger');
                this.pause();
                break;

            case 'SYSTEM_SAFE_COMPLETED':
                this.ui.triggerSystemSafeComplete(step.sequence);
                this.logger.log(`COMPLETION SUCCESS: Full system verification completed safely. Safe sequence verified: <span class='font-bold text-white tracking-widest'>⟨ ${step.sequence.map(v => 'P'+v).join(', ')} ⟩</span>`, 'success');
                this.pause();
                break;
        }
    }

    play() {
    if (this.isPlaying) return;
    
    // Capture any manual numbers typed into the inputs right before playing
    this.readInputsFromUI();
    this.compileSimulationSteps();

    this.isPlaying = true;
    document.getElementById('btn-play').classList.add('opacity-50');
    document.getElementById('btn-play').disabled = true;
    document.getElementById('btn-pause').classList.remove('opacity-50');
    document.getElementById('btn-pause').disabled = false;

    this.playInterval = setInterval(() => {
        this.stepForward();
    }, 1100);
}

    pause() {
        this.isPlaying = false;
        clearInterval(this.playInterval);
        document.getElementById('btn-play').classList.remove('opacity-50');
        document.getElementById('btn-play').disabled = false;
        document.getElementById('btn-pause').classList.add('opacity-50');
        document.getElementById('btn-pause').disabled = true;
    }
}

// 3. UI LAYOUT MANAGER
class UIManager {
    renderMatrixTables(engine) {
        const tbody = document.getElementById('matrix-tbody');
        tbody.innerHTML = '';

        for (let i = 0; i < engine.numProcesses; i++) {
            const tr = document.createElement('tr');
            tr.className = "hover:bg-slate-900/40 transition-colors border-b border-slate-900";
            tr.id = `matrix-row-${i}`;

            let htmlStr = `<td class="py-3 px-3 font-bold text-slate-300">P${i}</td>`;

            htmlStr += `<td class="py-3 px-3 bg-slate-900/10 space-x-1.5">`;
            for (let j = 0; j < engine.numResources; j++) {
                htmlStr += `<input type="number" min="0" max="20" value="${engine.allocation[i][j]}" id="alloc-${i}-${j}" class="matrix-input">`;
            }
            htmlStr += `</td>`;

            htmlStr += `<td class="py-3 px-3 bg-slate-900/30 space-x-1.5">`;
            for (let j = 0; j < engine.numResources; j++) {
                htmlStr += `<input type="number" min="0" max="20" value="${engine.max[i][j]}" id="max-${i}-${j}" class="matrix-input">`;
            }
            htmlStr += `</td>`;

            htmlStr += `<td class="py-3 px-3 bg-indigo-950/5 space-x-1.5 text-indigo-200">`;
            for (let j = 0; j < engine.numResources; j++) {
                htmlStr += `<span id="need-${i}-${j}" class="inline-block w-[48px] text-center font-bold bg-slate-950/40 border border-slate-900 rounded py-1.5 text-sm transition-all">-</span>`;
            }
            htmlStr += `</td>`;

            tr.innerHTML = htmlStr;
            tbody.appendChild(tr);
        }

        const availContainer = document.getElementById('available-inputs-container');
        availContainer.innerHTML = '';
        for (let j = 0; j < engine.numResources; j++) {
            const div = document.createElement('div');
            div.className = "flex flex-col items-center flex-1 bg-slate-900 p-2 rounded-lg border border-slate-800";
            div.innerHTML = `
                <span class="text-[10px] font-bold text-slate-500 mb-1">${RESOURCE_COLORS[j].name}</span>
                <input type="number" min="0" max="30" value="${engine.available[j]}" id="avail-input-${j}" class="matrix-input w-full text-center">
            `;
            availContainer.appendChild(div);
        }
    }

    renderInitialState(engine) {
        const queueContainer = document.getElementById('process-queue-cards');
        queueContainer.innerHTML = '';
        queueContainer.style.position = 'relative';

        for (let i = 0; i < engine.numProcesses; i++) {
            const card = document.createElement('div');
            card.id = `proc-card-${i}`;
            card.className = "process-card relative bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col items-center justify-center w-20 shadow-md";
            card.innerHTML = `
                <span class="text-xs font-black text-slate-200">P${i}</span>
                <span class="text-[10px] text-slate-500 font-mono mt-1">Waiting</span>
            `;
            queueContainer.appendChild(card);
        }

        this.updateTokenPool(engine.available);
        document.getElementById('formula-box').classList.remove('hidden');
    }

    // New: Show pointer on current checking process
    setProcessCardChecking(pIndex) {
        this.resetAllProcessCardsVisuals();
        
        const card = document.getElementById(`proc-card-${pIndex}`);
        if (!card) return;

        card.classList.add('active-checking');
        card.querySelector('span:last-child').textContent = "Checking...";
        card.querySelector('span:last-child').className = "text-[10px] text-amber-400 font-bold font-mono mt-1";

        // Add pointer
        let pointer = card.querySelector('.queue-pointer');
        if (!pointer) {
            pointer = document.createElement('div');
            pointer.className = 'queue-pointer';
            pointer.innerHTML = '→';
            card.appendChild(pointer);
        }
    }

    setProcessCardSafe(pIndex) {
        const card = document.getElementById(`proc-card-${pIndex}`);
        if (!card) return;

        card.classList.remove('active-checking');
        card.classList.add('state-safe');
        card.querySelector('span:last-child').textContent = "✓ Safe";
        card.querySelector('span:last-child').className = "text-[10px] text-emerald-400 font-bold font-mono mt-1";

        // Remove pointer
        const pointer = card.querySelector('.queue-pointer');
        if (pointer) pointer.remove();
    }

    resetAllProcessCardsVisuals() {
        for (let i = 0; i < 10; i++) {
            const card = document.getElementById(`proc-card-${i}`);
            if (card) {
                card.classList.remove('active-checking', 'state-safe');
                const status = card.querySelector('span:last-child');
                if (status) {
                    status.textContent = "Waiting";
                    status.className = "text-[10px] text-slate-500 font-mono mt-1";
                }
                const pointer = card.querySelector('.queue-pointer');
                if (pointer) pointer.remove();
            }
        }
    }

    updateFormulaDisplay(txt) {
        const formulaEl = document.getElementById('formula-text');
        if (formulaEl) formulaEl.textContent = txt;
    }

    // ... (rest of the methods remain same)

    renderInitialState(engine) {
        // Construct Initial Waiting Queue Visual Cards
        const queueContainer = document.getElementById('process-queue-cards');
        queueContainer.innerHTML = '';
        for (let i = 0; i < engine.numProcesses; i++) {
            const card = document.createElement('div');
            card.id = `proc-card-${i}`;
            card.className = "process-card bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col items-center justify-center w-20 shadow-md";
            card.innerHTML = `
                <span class="text-xs font-black text-slate-200">P${i}</span>
                <span class="text-[9px] text-slate-500 font-mono mt-0.5">Waiting</span>
            `;
            queueContainer.appendChild(card);
        }

        // Render Visual Resource Pool Tokens Layout
        this.updateTokenPool(engine.available);
        
        // Hide/Reset contextual elements
        document.getElementById('formula-box').classList.remove('hidden');
    }

    updateTokenPool(availableVector) {
        const tokenPool = document.getElementById('token-pool');
        tokenPool.innerHTML = '';
        
        availableVector.forEach((count, rIdx) => {
            for (let c = 0; c < count; c++) {
                const config = RESOURCE_COLORS[rIdx];
                const token = document.createElement('span');
                token.className = `resource-token ${config.bg} text-white font-mono font-bold text-[9px] rounded-full flex items-center justify-center shadow`;
                token.style.width = '20px';
                token.style.height = '20px';
                token.textContent = config.name;
                tokenPool.appendChild(token);
            }
        });
        
        if (tokenPool.children.length === 0) {
            tokenPool.innerHTML = "<span class='text-xs italic text-slate-600'>Pool exhausted</span>";
        }
    }

    updateWorkVectorDisplay(vector) {
        const container = document.getElementById('work-vector-display');
        container.innerHTML = '';
        vector.forEach((val, idx) => {
            const config = RESOURCE_COLORS[idx];
            container.innerHTML += `
                <div class="flex items-center gap-1.5 bg-slate-950 px-2.5 py-1 rounded-lg border border-slate-800">
                    <span class="text-xs ${config.text} font-bold">${config.name}:</span>
                    <span class="text-base text-slate-100 font-extrabold tracking-tight">${val}</span>
                </div>
            `;
        });
    }

    highlightNeedCalculationCell(pIndex, rIndex) {
        this.clearAllCellHighlights();
        const cell = document.getElementById(`need-${pIndex}-${rIndex}`);
        if (cell) cell.classList.add('cell-computed-pulse');
        
        // Highlight active source inputs as well
        const aInp = document.getElementById(`alloc-${pIndex}-${rIndex}`);
        const mInp = document.getElementById(`max-${pIndex}-${rIndex}`);
        if (aInp) aInp.classList.add('cell-evaluating');
        if (mInp) mInp.classList.add('cell-evaluating');
    }

    clearAllCellHighlights() {
        document.querySelectorAll('.cell-computed-pulse').forEach(el => el.classList.remove('cell-computed-pulse'));
        document.querySelectorAll('.cell-evaluating').forEach(el => el.classList.remove('cell-evaluating'));
    }

    setProcessCardChecking(pIndex) {
        this.resetAllProcessCardsVisuals();
        const card = document.getElementById(`proc-card-${pIndex}`);
        if (card) {
            card.classList.add('active-checking');
            card.querySelector('span:last-child').textContent = "Checking...";
            card.querySelector('span:last-child').className = "text-[9px] text-amber-400 font-bold font-mono mt-0.5";
        }
    }

    setProcessCardSafe(pIndex) {
        const card = document.getElementById(`proc-card-${pIndex}`);
        if (card) {
            card.classList.remove('active-checking');
            card.classList.add('state-safe');
            card.querySelector('span:last-child').textContent = "Executing";
            card.querySelector('span:last-child').className = "text-[9px] text-emerald-400 font-bold font-mono mt-0.5";
        }
    }

    resetAllProcessCardsVisuals() {
        for (let i = 0; i < 10; i++) {
            const card = document.getElementById(`proc-card-${i}`);
            if (card && !card.classList.contains('state-safe')) {
                card.className = "process-card bg-slate-900 border border-slate-800 rounded-xl p-3 flex flex-col items-center justify-center w-20 shadow-md";
                card.querySelector('span:last-child').textContent = "Waiting";
                card.querySelector('span:last-child').className = "text-[9px] text-slate-500 font-mono mt-0.5";
            }
        }
    }

    updateFormulaDisplay(txt) {
        document.getElementById('formula-box').innerHTML = `<i class="fa-solid fa-calculator text-[11px]"></i> <span>${txt}</span>`;
    }

    setExplanationCard(isSuccess, markup) {
        const card = document.getElementById('explanation-card');
        card.className = `flex-1 border p-4 rounded-xl flex flex-col justify-center text-xs transition-all min-h-[140px] text-left leading-relaxed ${
            isSuccess ? 'bg-emerald-950/20 border-emerald-500/20 text-slate-300' : 'bg-rose-950/20 border-rose-500/20 text-slate-300'
        }`;
        card.innerHTML = markup;
    }

    updateTimeline(sequence) {
        const container = document.getElementById('timeline-container');
        container.innerHTML = '';
        sequence.forEach((pIdx, sNum) => {
            container.innerHTML += `
                <div class="flex items-center gap-1.5 shrink-0">
                    <div class="bg-indigo-600 text-white font-bold px-3 py-1.5 rounded-lg flex items-center gap-1.5 border border-indigo-400/20 shadow">
                        <span class="text-[10px] text-indigo-200 bg-indigo-800 h-4 w-4 rounded flex items-center justify-center">${sNum+1}</span>
                        <span>P${pIdx}</span>
                    </div>
                    ${sNum < sequence.length - 1 ? '<i class="fa-solid fa-chevron-right text-[10px] text-slate-700 mx-0.5"></i>' : ''}
                </div>
            `;
        });
    }

    triggerSystemPanicState(remaining) {
        document.getElementById('body-wrapper').classList.add('system-panic');
        const box = document.getElementById('safety-status-box');
        box.className = "p-4 rounded-xl border border-rose-500/40 bg-rose-950/30 text-rose-400 flex items-center gap-3 transition-all duration-300 shadow-xl animate-bounce";
        
        document.getElementById('safety-status-icon').className = "text-xl shrink-0 h-10 w-10 flex items-center justify-center bg-rose-500/20 border border-rose-500/40 rounded-lg text-rose-400";
        document.getElementById('safety-status-icon').innerHTML = `<i class="fa-solid fa-triangle-exclamation text-rose-500"></i>`;
        
        document.getElementById('safety-status-title').textContent = "System Status: UNSAFE / DEADLOCK";
        document.getElementById('safety-status-desc').innerHTML = `Processes <span class='font-mono text-white font-bold'>[P${remaining.join(', P')}]</span> are deadlocked. Allocation exceeds working capacities.`;
    }

    triggerSystemSafeComplete(sequence) {
        const box = document.getElementById('safety-status-box');
        box.className = "p-4 rounded-xl border border-emerald-500/40 bg-emerald-950/30 text-emerald-400 flex items-center gap-3 transition-all duration-300 shadow-xl shadow-emerald-950/50";
        
        document.getElementById('safety-status-icon').className = "text-xl shrink-0 h-10 w-10 flex items-center justify-center bg-emerald-500/20 border border-emerald-500/40 rounded-lg text-emerald-400";
        document.getElementById('safety-status-icon').innerHTML = `<i class="fa-solid fa-square-check text-emerald-400"></i>`;
        
        document.getElementById('safety-status-title').textContent = "System Status: SAFE ORDER FOUND";
        document.getElementById('safety-status-desc').innerHTML = `Deadlock successfully bypassed. Verified execution sequence sequence is secure.`;
    }

    resetSafetyStatus() {
        document.getElementById('body-wrapper').classList.remove('system-panic');
        const box = document.getElementById('safety-status-box');
        box.className = "p-4 rounded-xl border border-slate-800 bg-slate-900/40 text-slate-400 flex items-center gap-3 transition-all duration-300 shadow-lg";
        
        document.getElementById('safety-status-icon').className = "text-xl shrink-0 h-10 w-10 flex items-center justify-center bg-slate-800 border border-slate-700 rounded-lg text-slate-500";
        document.getElementById('safety-status-icon').innerHTML = `<i class="fa-solid fa-circle-nodes"></i>`;
        
        document.getElementById('safety-status-title').textContent = "System Status: Neutral/Ready";
        document.getElementById('safety-status-desc').textContent = "Initialize values or click play to compute matrix sequences.";
        
        document.getElementById('timeline-container').innerHTML = `<div class="text-xs italic text-slate-600 px-2 select-none">Timeline Empty</div>`;
        document.getElementById('explanation-card').className = "flex-1 bg-slate-950/80 border border-slate-900 p-4 rounded-xl flex flex-col justify-center items-center text-center text-xs text-slate-400 min-h-[140px]";
        document.getElementById('explanation-card').innerHTML = `<div class="text-slate-600 mb-2"><i class="fa-solid fa-brain text-3xl"></i></div><p class="italic">The reasoning analysis engine will parse structural requirements step-by-step as execution starts.</p>`;
    }
}
// 4. ANIMATION PERFORMANCE MANAGER (GSAP DRIVEN ENGINE INTERACTION)
class AnimationManager {
    animateMatrixArrival() {
        gsap.from("#matrix-tbody tr", {
            duration: 0.4,
            opacity: 0,
            x: -20,
            stagger: 0.05,
            ease: "power2.out"
        });
        gsap.from(".process-card", {
            duration: 0.3,
            scale: 0.8,
            opacity: 0,
            stagger: 0.04,
            ease: "back.out(1.7)"
        });
    }

    animateProcessRejection(pIndex) {
        const card = document.getElementById(`proc-card-${pIndex}`);
        if (!card) return;
        
        // Shake sequence layout using timeline
        const tl = gsap.timeline();
        tl.to(card, { duration: 0.1, x: -8, borderHeight: 2, borderColor: '#f43f5e' })
          .to(card, { duration: 0.1, x: 8 })
          .to(card, { duration: 0.1, x: -6 })
          .to(card, { duration: 0.1, x: 0, ease: "power1.inOut" });
    }

    animateResourceTransfer(pIndex, returningToPool, callback) {
        const card = document.getElementById(`proc-card-${pIndex}`);
        const pool = document.getElementById('token-pool');
        if (!card || !pool) { if(callback) callback(); return; }

        // Spawn flying proxy token nodes onto body wrapper viewports
        const cardRect = card.getBoundingClientRect();
        const poolRect = pool.getBoundingClientRect();

        const spawnX = returningToPool ? cardRect.left + (cardRect.width/2) : poolRect.left + (poolRect.width/2);
        const spawnY = returningToPool ? cardRect.top + (cardRect.height/2) : poolRect.top + (poolRect.height/2);
        const targetX = returningToPool ? poolRect.left + (poolRect.width/2) : cardRect.left + (cardRect.width/2);
        const targetY = returningToPool ? poolRect.top + (poolRect.height/2) : cardRect.top + (cardRect.height/2);

        for (let i = 0; i < 3; i++) {
            const particle = document.createElement('div');
            particle.className = "fixed h-3 w-3 rounded-full bg-indigo-500 shadow-lg z-[100] pointer-events-none";
            particle.style.left = `${spawnX}px`;
            particle.style.top = `${spawnY}px`;
            document.body.appendChild(particle);

            gsap.to(particle, {
                duration: 0.6,
                x: targetX - spawnX + (Math.random() * 40 - 20),
                y: targetY - spawnY + (Math.random() * 40 - 20),
                opacity: 0.2,
                scale: 1.5,
                delay: i * 0.08,
                ease: "power2.out",
                onComplete: () => {
                    particle.remove();
                    if (i === 2 && callback) callback();
                }
            });
        }
        
        // Subtle bounce animation for active tracking components
        gsap.to(card, { duration: 0.2, scale: 1.08, yoyo: true, repeat: 1 });
    }
}

// 5. TERMINAL REAL-TIME STREAM LOGGER
class Logger {
    constructor() {
        this.consoleEl = document.getElementById('terminal-console');
    }

    log(message, type = 'info') {
        const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        let colorClass = "text-indigo-300";
        let prefix = "[INFO]";

        switch(type) {
            case 'success': colorClass = "text-emerald-400"; prefix = "[SAFE]"; break;
            case 'warn': colorClass = "text-amber-400"; prefix = "[WARN]"; break;
            case 'danger': colorClass = "text-rose-400 font-bold animate-pulse"; prefix = "[HALT]"; break;
            case 'calc': colorClass = "text-slate-400"; prefix = "[MATH]"; break;
            case 'system': colorClass = "text-indigo-400 font-semibold"; prefix = "[SYS ]"; break;
        }

        const msgDiv = document.createElement('div');
        msgDiv.className = `font-mono tracking-tight text-[11px] ${colorClass}`;
        msgDiv.innerHTML = `<span class="text-slate-600 mr-1.5">${time}</span><span class="opacity-80 mr-2 font-bold">${prefix}</span>${message}`;
        
        this.consoleEl.appendChild(msgDiv);
        this.consoleEl.scrollTop = this.consoleEl.scrollHeight;
    }

    clear() {
        this.consoleEl.innerHTML = '';
    }
}

// INITIALIZATION ENTRY POINT
document.addEventListener('DOMContentLoaded', () => {
    const engine = new BankersEngine();
    const logger = new Logger();
    const uiManager = new UIManager();
    const animationManager = new AnimationManager();
    
    // Bind all structural blocks together inside core state pipeline controller
    const controller = new StateController(engine, uiManager, animationManager, logger);
    
    // Execute initial seed mock-generation data on structural system page layout arrival
    controller.generateMockData();
});