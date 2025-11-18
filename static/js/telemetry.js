// Telemetry page JavaScript for cFS Ground System Web

let packetCount = 0;
let telemetryPackets = [];
let selectedSpacecraft = 'All';

document.addEventListener('DOMContentLoaded', () => {
    // Get elements
    const spacecraftSelect = document.getElementById('tlm-spacecraft-select');
    const btnClear = document.getElementById('btn-clear-tlm');
    const packetCountElem = document.getElementById('packet-count');
    const lastPacketIdElem = document.getElementById('last-packet-id');
    const connectionStatus = document.getElementById('tlm-connection-status');
    const telemetryList = document.getElementById('telemetry-list');

    // Subscribe to telemetry on load
    subscribeTelemetry();

    // Spacecraft selection handler
    spacecraftSelect.addEventListener('change', () => {
        selectedSpacecraft = spacecraftSelect.options[spacecraftSelect.selectedIndex].text.split(' ')[0];
        subscribeTelemetry();
    });

    // Clear button handler
    btnClear.addEventListener('click', () => {
        packetCount = 0;
        telemetryPackets = [];
        packetCountElem.textContent = '0';
        lastPacketIdElem.textContent = '-';
        telemetryList.innerHTML = '<div class="no-data">Waiting for telemetry data...</div>';
        document.getElementById('packet-details').innerHTML = '<div class="no-data">Select a packet to view details</div>';
    });

    // Socket event handlers
    socket.on('telemetry_packet', (data) => {
        handleTelemetryPacket(data);
    });

    socket.on('connect', () => {
        connectionStatus.textContent = 'Connected';
        connectionStatus.className = 'stat-value status-connected';
        subscribeTelemetry();
    });

    socket.on('disconnect', () => {
        connectionStatus.textContent = 'Disconnected';
        connectionStatus.className = 'stat-value status-disconnected';
    });
});

// Subscribe to telemetry data
function subscribeTelemetry() {
    socket.emit('subscribe_telemetry', {
        spacecraft: selectedSpacecraft
    });
    console.log('Subscribed to telemetry for:', selectedSpacecraft);
}

// Handle incoming telemetry packet
function handleTelemetryPacket(packet) {
    // Filter by selected spacecraft
    if (selectedSpacecraft !== 'All' && packet.spacecraft !== selectedSpacecraft) {
        return;
    }

    // Update count
    packetCount++;
    document.getElementById('packet-count').textContent = packetCount;
    document.getElementById('last-packet-id').textContent = packet.packet_id;

    // Add timestamp
    packet.timestamp = new Date();

    // Add to packet list
    telemetryPackets.unshift(packet);

    // Keep only last 100 packets
    if (telemetryPackets.length > 100) {
        telemetryPackets.pop();
    }

    // Update display
    updateTelemetryDisplay();
}

// Update telemetry display
function updateTelemetryDisplay() {
    const telemetryList = document.getElementById('telemetry-list');
    
    if (telemetryPackets.length === 0) {
        telemetryList.innerHTML = '<div class="no-data">Waiting for telemetry data...</div>';
        return;
    }

    telemetryList.innerHTML = telemetryPackets.map((packet, index) => `
        <div class="packet-item" onclick="showPacketDetails(${index})">
            <div class="packet-header">
                <span><strong>ID:</strong> ${packet.packet_id}</span>
                <span><strong>Spacecraft:</strong> ${packet.spacecraft}</span>
                <span><strong>Time:</strong> ${cfsCommon.formatTimestamp(packet.timestamp)}</span>
            </div>
            <div class="packet-data">
                ${packet.data.substring(0, 48)}${packet.data.length > 48 ? '...' : ''}
            </div>
        </div>
    `).join('');
}

// Show detailed packet information
function showPacketDetails(index) {
    const packet = telemetryPackets[index];
    const detailsPanel = document.getElementById('packet-details');
    
    const formattedData = cfsCommon.formatHexString(packet.data);
    
    detailsPanel.innerHTML = `
        <div style="margin-bottom: 1rem;">
            <strong>Packet ID:</strong> ${packet.packet_id}<br>
            <strong>Spacecraft:</strong> ${packet.spacecraft}<br>
            <strong>Timestamp:</strong> ${packet.timestamp.toLocaleString()}<br>
            <strong>Length:</strong> ${packet.length} bytes
        </div>
        <div style="background: white; padding: 1rem; border-radius: 4px; overflow-x: auto;">
            <strong>Hex Data:</strong><br>
            <pre style="margin: 0.5rem 0;">${formattedData}</pre>
        </div>
    `;
}

// Export for inline event handlers
window.showPacketDetails = showPacketDetails;
