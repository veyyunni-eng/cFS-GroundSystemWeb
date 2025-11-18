// Main page JavaScript for cFS Ground System Web

document.addEventListener('DOMContentLoaded', () => {
    // Get elements
    const spacecraftSelect = document.getElementById('spacecraft-select');
    const tlmHeaderVer = document.getElementById('tlm-header-ver');
    const cmdHeaderVer = document.getElementById('cmd-header-ver');
    const tlmOffset = document.getElementById('tlm-offset');
    const cmdOffsetPri = document.getElementById('cmd-offset-pri');
    const cmdOffsetSec = document.getElementById('cmd-offset-sec');
    const btnStartTlm = document.getElementById('btn-start-tlm');
    const btnStartCmd = document.getElementById('btn-start-cmd');
    const routingStatus = document.getElementById('routing-status');

    // Load initial offsets
    loadOffsets();

    // Header version change handlers
    tlmHeaderVer.addEventListener('change', () => {
        const version = tlmHeaderVer.value;
        if (version === 'custom') {
            tlmOffset.disabled = false;
        } else {
            tlmOffset.disabled = true;
            setPresetOffsets('tlm', version);
        }
    });

    cmdHeaderVer.addEventListener('change', () => {
        const version = cmdHeaderVer.value;
        if (version === 'custom') {
            cmdOffsetPri.disabled = false;
            cmdOffsetSec.disabled = false;
        } else {
            cmdOffsetPri.disabled = true;
            cmdOffsetSec.disabled = true;
            setPresetOffsets('cmd', version);
        }
    });

    // Offset change handlers
    tlmOffset.addEventListener('change', saveOffsets);
    cmdOffsetPri.addEventListener('change', saveOffsets);
    cmdOffsetSec.addEventListener('change', saveOffsets);

    // Button handlers
    btnStartTlm.addEventListener('click', () => {
        window.open('/telemetry', '_blank');
    });

    btnStartCmd.addEventListener('click', () => {
        window.open('/commands', '_blank');
    });

    // Socket event for routing service status
    socket.on('connect', () => {
        routingStatus.textContent = 'Connected';
        routingStatus.className = 'status-value status-connected';
    });

    socket.on('disconnect', () => {
        routingStatus.textContent = 'Disconnected';
        routingStatus.className = 'status-value status-disconnected';
    });
});

// Load current offsets from server
async function loadOffsets() {
    try {
        const data = await cfsCommon.fetchJSON('/api/offsets');
        document.getElementById('tlm-offset').value = data.tlm_offset;
        document.getElementById('cmd-offset-pri').value = data.cmd_offset_pri;
        document.getElementById('cmd-offset-sec').value = data.cmd_offset_sec;
    } catch (error) {
        console.error('Error loading offsets:', error);
    }
}

// Save offsets to server
async function saveOffsets() {
    try {
        const offsets = {
            tlm_offset: parseInt(document.getElementById('tlm-offset').value),
            cmd_offset_pri: parseInt(document.getElementById('cmd-offset-pri').value),
            cmd_offset_sec: parseInt(document.getElementById('cmd-offset-sec').value)
        };

        await cfsCommon.fetchJSON('/api/offsets', {
            method: 'POST',
            body: JSON.stringify(offsets)
        });
        
        console.log('Offsets saved:', offsets);
    } catch (error) {
        console.error('Error saving offsets:', error);
    }
}

// Set preset offsets based on header version
async function setPresetOffsets(type, version) {
    try {
        const data = await cfsCommon.fetchJSON('/api/offsets/preset', {
            method: 'POST',
            body: JSON.stringify({ type, version })
        });

        document.getElementById('tlm-offset').value = data.offsets.tlm_offset;
        document.getElementById('cmd-offset-pri').value = data.offsets.cmd_offset_pri;
        document.getElementById('cmd-offset-sec').value = data.offsets.cmd_offset_sec;
        
        console.log('Preset offsets applied:', data.offsets);
    } catch (error) {
        console.error('Error setting preset offsets:', error);
    }
}
