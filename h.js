  const canvas = document.getElementById('radarPlane');
    const glContext = canvas.getContext('2d');
    
    const boxAngle = document.getElementById('boxAngle');
    const sliderAngle = document.getElementById('sliderAngle');
    const cmdCompute = document.getElementById('cmdCompute');
    const cmdStep = document.getElementById('cmdStep');
    const warningBanner = document.getElementById('warningBanner');

    const regX = document.getElementById('regX');
    const regN = document.getElementById('regN');
    const regQ = document.getElementById('regQ');
    const tblRefTrace = document.getElementById('tblRefTrace');
    const tblEqTrace = document.getElementById('tblEqTrace');

    let currentInputAngle = 225;
    let engineOutputState = null;
    let singleStepProgressPointer = -1;

    // Direct mathematical implementation strictly filtering quadrantals out
    function runHAlgorithmCoreEngine(inputVal) {
        // Safe check for absolute quadrantal angles
        let normalizedMod = Math.abs(inputVal) % 90;
        if (normalizedMod === 0) {
            return { error: true };
        }

        let x = inputVal;
        let temp = inputVal;
        
        let loop1Logs = [{ step: 0, mathFormula: "Load Input Trajectory", outVal: x, checkFlag: (x >= 90 || x <= 0) ? "ITERATE" : "CONVERGED" }];
        let loop2Logs = [{ step: 0, mathFormula: "Load Input Trajectory", outVal: temp, checkFlag: (temp >= 90 || temp <= 0) ? "ITERATE" : "CONVERGED" }];

        let n = 0;
        if (x >= 90 || x <= 0) {
            do {
                let pastX = x;
                x = 180 - Math.abs(pastX);
                n++;
                loop1Logs.push({
                    step: n,
                    mathFormula: `180 - |${pastX.toFixed(1)}|`,
                    outVal: x,
                    checkFlag: (x >= 90 || x <= 0) ? "ITERATE" : "CONVERGED"
                });
                if (n > 25) break; 
            } while (x >= 90 || x <= 0);
        }

        let eq = 0;
        while (temp >= 90 || temp <= 0) {
            let pastTemp = temp;
            temp = 90 - Math.abs(pastTemp);
            eq++;
            loop2Logs.push({
                step: eq,
                mathFormula: `90 - |${pastTemp.toFixed(1)}|`,
                outVal: temp,
                checkFlag: (temp >= 90 || temp <= 0) ? "ITERATE" : "CONVERGED"
            });
            if (eq > 25) break; 
        }

        let moduloRemainder = eq % 4;
        let quadAssignment = (moduloRemainder === 0) ? 4 : moduloRemainder;

        return { error: false, loop1Logs, loop2Logs, absoluteRefAngle: x, evaluatedQuadrant: quadAssignment, totalIterations: n };
    }

    function recomputeEngineState() {
        engineOutputState = runHAlgorithmCoreEngine(currentInputAngle);
        
        if (engineOutputState.error) {
            warningBanner.style.display = "block";
            // Set registers to locked status
            regX.innerText = "LOCKED";
            regN.innerText = "-";
            regQ.innerText = "AXIS";
            tblRefTrace.innerHTML = "<tr><td colspan='4' style='text-align:center; color:var(--color-warning);'>Hardware Bypass: Quadrantal angle input restricted.</td></tr>";
            tblEqTrace.innerHTML = "<tr><td colspan='4' style='text-align:center; color:var(--color-warning);'>Hardware Bypass: Quadrantal angle input restricted.</td></tr>";
            drawRadarGridOnly();
        } else {
            warningBanner.style.display = "none";
            renderHardwareLogs();
            drawRadarGraphicsDeck();
        }
    }

    function renderHardwareLogs() {
        tblRefTrace.innerHTML = "";
        engineOutputState.loop1Logs.forEach((row, index) => {
            let tr = document.createElement('tr');
            if (singleStepProgressPointer !== -1 && singleStepProgressPointer === index) tr.className = "row-executing";
            tr.innerHTML = `<td>n=${row.step}</td><td>${row.mathFormula}</td><td>${row.outVal.toFixed(2)}°</td><td style="color: ${row.checkFlag === 'CONVERGED' ? 'var(--color-converged)' : 'var(--text-secondary)'}">${row.checkFlag}</td>`;
            tblRefTrace.appendChild(tr);
        });

        tblEqTrace.innerHTML = "";
        engineOutputState.loop2Logs.forEach((row, index) => {
            let tr = document.createElement('tr');
            if (singleStepProgressPointer !== -1 && singleStepProgressPointer === index) tr.className = "row-executing";
            tr.innerHTML = `<td>eq=${row.step}</td><td>${row.mathFormula}</td><td>${row.outVal.toFixed(2)}°</td><td style="color: ${row.checkFlag === 'CONVERGED' ? 'var(--color-converged)' : 'var(--text-secondary)'}">${row.checkFlag}</td>`;
            tblEqTrace.appendChild(tr);
        });

        if (singleStepProgressPointer === -1 || singleStepProgressPointer >= engineOutputState.loop1Logs.length) {
            regX.innerText = `${engineOutputState.absoluteRefAngle.toFixed(1)}°`;
            regN.innerText = engineOutputState.totalIterations;
            regQ.innerText = `QUAD ${engineOutputState.evaluatedQuadrant}`;
        } else {
            let traceRecord = engineOutputState.loop1Logs[singleStepProgressPointer];
            regX.innerText = `${traceRecord.outVal.toFixed(1)}°`;
            regN.innerText = traceRecord.step;
            regQ.innerText = "CALC...";
        }
    }

    function drawRadarGridOnly() {
        glContext.clearRect(0, 0, canvas.width, canvas.height);
        const midX = canvas.width / 2;
        const midY = canvas.height / 2;
        const outerRadius = 240;

        glContext.strokeStyle = '#101f42';
        glContext.lineWidth = 1;
        for(let r = 60; r <= outerRadius; r += 60) {
            glContext.beginPath();
            glContext.arc(midX, midY, r, 0, 2 * Math.PI);
            glContext.stroke();
        }

        glContext.strokeStyle = 'var(--color-warning)'; // Highlight axis red/amber during an invalid input pass
        glContext.lineWidth = 1.5;
        glContext.beginPath();
        glContext.moveTo(20, midY); glContext.lineTo(canvas.width - 20, midY);
        glContext.moveTo(midX, 20); glContext.lineTo(midX, canvas.height - 20);
        glContext.stroke();

        // Draw targeted line vector directly along the locked target angle layout
        let rad = (currentInputAngle * Math.PI) / 180;
        glContext.strokeStyle = 'var(--color-warning)';
        glContext.lineWidth = 3;
        glContext.beginPath();
        glContext.moveTo(midX, midY);
        glContext.lineTo(midX + outerRadius * Math.cos(rad), midY - outerRadius * Math.sin(rad));
        glContext.stroke();
    }

    function drawRadarGraphicsDeck() {
        glContext.clearRect(0, 0, canvas.width, canvas.height);
        const midX = canvas.width / 2;
        const midY = canvas.height / 2;
        const outerRadius = 240;

        // circular range rings
        glContext.strokeStyle = '#101f42';
        glContext.lineWidth = 1;
        for(let r = 60; r <= outerRadius; r += 60) {
            glContext.beginPath();
            glContext.arc(midX, midY, r, 0, 2 * Math.PI);
            glContext.stroke();
            
            glContext.fillStyle = '#1e293b';
            glContext.font = '8px var(--font-engine)';
            glContext.fillText(`${r}px`, midX + r - 25, midY - 5);
        }

        // axis grids
        glContext.strokeStyle = '#102a54';
        glContext.lineWidth = 1.5;
        glContext.beginPath();
        glContext.moveTo(20, midY); glContext.lineTo(canvas.width - 20, midY);
        glContext.moveTo(midX, 20); glContext.lineTo(midX, canvas.height - 20);
        glContext.stroke();

        // 360 Ticks
        glContext.strokeStyle = '#1e3a8a';
        for (let angleDeg = 0; angleDeg < 360; angleDeg += 15) {
            let rad = (angleDeg * Math.PI) / 180;
            let tickStartX = midX + (outerRadius) * Math.cos(rad);
            let tickStartY = midY - (outerRadius) * Math.sin(rad);
            let tickEndX = midX + (outerRadius + (angleDeg % 90 === 0 ? 12 : 6)) * Math.cos(rad);
            let tickEndY = midY - (outerRadius + (angleDeg % 90 === 0 ? 12 : 6)) * Math.sin(rad);
            
            glContext.beginPath();
            glContext.moveTo(tickStartX, tickStartY);
            glContext.lineTo(tickEndX, tickEndY);
            glContext.stroke();
        }

        // Labels
        glContext.fillStyle = '#3b82f6';
        glContext.font = 'bold 10px var(--font-engine)';
        glContext.fillText("[+Y] 090°", midX + 12, 35);
        glContext.fillText("[-Y] 270°", midX + 12, canvas.height - 30);
        glContext.fillText("[-X] 180°", 30, midY - 12);
        glContext.fillText("[+X] 000°", canvas.width - 95, midY - 12);

        // Highlight Quadrant 1 Target Area
        glContext.fillStyle = 'rgba(16, 185, 129, 0.04)';
        glContext.fillRect(midX, midY - outerRadius, outerRadius, outerRadius);
        glContext.strokeStyle = 'rgba(16, 185, 129, 0.2)';
        glContext.lineWidth = 1;
        glContext.strokeRect(midX, midY - outerRadius, outerRadius, outerRadius);

        // --- RENDER GEOMETRIC TRAJECTORY BEAMS ---
        let renderCapIndex = singleStepProgressPointer === -1 ? engineOutputState.loop1Logs.length : singleStepProgressPointer + 1;

        glContext.lineWidth = 1.5;
        glContext.setLineDash([5, 5]);
        glContext.strokeStyle = 'rgba(168, 85, 247, 0.3)';
        glContext.beginPath();
        for(let i = 0; i < renderCapIndex; i++) {
            let deg = engineOutputState.loop1Logs[i].outVal;
            let rad = (deg * Math.PI) / 180;
            let rDist = outerRadius - (i * 12);
            let vectorX = midX + rDist * Math.cos(rad);
            let vectorY = midY - rDist * Math.sin(rad);
            if(i === 0) glContext.moveTo(vectorX, vectorY); else glContext.lineTo(vectorX, vectorY);
        }
        glContext.stroke();
        glContext.setLineDash([]);

        for(let i = 0; i < renderCapIndex; i++) {
            let deg = engineOutputState.loop1Logs[i].outVal;
            let rad = (deg * Math.PI) / 180;
            let rDist = outerRadius - (i * 12);
            let vectorX = midX + rDist * Math.cos(rad);
            let vectorY = midY - rDist * Math.sin(rad);

            let nodeColor = '#a855f7';
            let beamWidth = 2;

            if (i === 0) {
                nodeColor = '#ef4444'; // Red input ray
                beamWidth = 4;
            } else if (i === engineOutputState.loop1Logs.length - 1) {
                nodeColor = '#10b981'; // Green stable end ray
                beamWidth = 4;
            }

            glContext.shadowColor = nodeColor;
            glContext.shadowBlur = (i === singleStepProgressPointer || (singleStepProgressPointer === -1 && i === engineOutputState.loop1Logs.length - 1)) ? 15 : 0;

            glContext.strokeStyle = nodeColor;
            glContext.lineWidth = beamWidth;
            glContext.beginPath();
            glContext.moveTo(midX, midY);
            glContext.lineTo(vectorX, vectorY);
            glContext.stroke();

            glContext.fillStyle = nodeColor;
            glContext.beginPath();
            glContext.arc(vectorX, vectorY, (i === singleStepProgressPointer) ? 7 : 4.5, 0, 2 * Math.PI);
            glContext.fill();

            glContext.shadowBlur = 0;
            glContext.fillStyle = (i === 0) ? '#ef4444' : ((i === engineOutputState.loop1Logs.length - 1) ? '#10b981' : '#94a3b8');
            glContext.font = '9px var(--font-engine)';
            glContext.fillText(`x[${i}]:${Math.round(deg)}°`, vectorX + 10, vectorY - 4);
        }
    }

    // Wiring input listeners
    sliderAngle.addEventListener('input', (e) => {
        boxAngle.value = e.target.value;
        currentInputAngle = parseFloat(e.target.value) || 0;
        singleStepProgressPointer = -1;
        recomputeEngineState();
    });

    boxAngle.addEventListener('input', (e) => {
        let cleanVal = parseFloat(e.target.value) || 0;
        sliderAngle.value = cleanVal;
        currentInputAngle = cleanVal;
        singleStepProgressPointer = -1;
        recomputeEngineState();
    });

    cmdCompute.addEventListener('click', () => {
        singleStepProgressPointer = -1;
        recomputeEngineState();
    });

    cmdStep.addEventListener('click', () => {
        if(engineOutputState.error) return; // Ignore tracking inputs on an error lock pass
        singleStepProgressPointer++;
        if (singleStepProgressPointer >= engineOutputState.loop1Logs.length) {
            singleStepProgressPointer = 0;
        }
        renderHardwareLogs();
        drawRadarGraphicsDeck();
    });

    recomputeEngineState();