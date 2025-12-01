// Telemetry page JavaScript for cFS Ground System Web

let packetCount = 0;
let telemetryPackets = [];
let telemetrySummary = {};
let packetDefinitions = {};
let selectedSpacecraft = 'All';
let currentTlmDef = null;
let currentTlmPage = null;
let tlmOffset = 4; // Default

document.addEventListener('DOMContentLoaded', () => {
    // Get elements
    const spacecraftSelect = document.getElementById('tlm-spacecraft-select');
    const tlmPageSelect = document.getElementById('tlm-page-select');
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

    // Telemetry Page selection handler
    if (tlmPageSelect) {
        tlmPageSelect.addEventListener('change', () => {
            const selectedDefFile = tlmPageSelect.value;
            if (selectedDefFile) {
                const option = tlmPageSelect.options[tlmPageSelect.selectedIndex];
                currentTlmPage = {
                    defFile: selectedDefFile,
                    pktId: parseInt(option.dataset.pktId, 16)
                };
                loadTelemetryDefinition(selectedDefFile);
                document.getElementById('parsed-telemetry-container').style.display = 'block';
            } else {
                currentTlmPage = null;
                currentTlmDef = null;
                document.getElementById('parsed-telemetry-container').style.display = 'none';
            }
        });
    }

    // Clear button handler
    btnClear.addEventListener('click', () => {
        packetCount = 0;
        telemetryPackets = [];
        telemetrySummary = {};
        packetCountElem.textContent = '0';
        lastPacketIdElem.textContent = '-';
        updateTelemetryDisplay();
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

    // Load telemetry pages
    loadTelemetryPages();
    // Load offsets
    loadOffsets();
});

async function loadOffsets() {
    try {
        const response = await fetch('/api/offsets');
        const data = await response.json();
        tlmOffset = data.tlm_offset;
    } catch (error) {
        console.error('Error loading offsets:', error);
    }
}

async function loadTelemetryPages() {
    try {
        const response = await fetch('/api/telemetry/pages');
        const pages = await response.json();
        const select = document.getElementById('tlm-page-select');
        
        packetDefinitions = {};

        if (!select) return;

        pages.forEach(page => {
            const option = document.createElement('option');
            option.value = page.def_file;
            option.textContent = `${page.description} (${page.pkt_id})`;
            option.dataset.pktId = page.pkt_id;
            select.appendChild(option);

            const pktIdInt = parseInt(page.pkt_id, 16);
            if (!isNaN(pktIdInt)) {
                packetDefinitions[pktIdInt] = page.description;
            }
        });
    } catch (error) {
        console.error('Error loading telemetry pages:', error);
    }
}

async function loadTelemetryDefinition(defFile) {
    try {
        const response = await fetch(`/api/telemetry/page/${defFile}`);
        currentTlmDef = await response.json();
    } catch (error) {
        console.error('Error loading telemetry definition:', error);
    }
}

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

    // Update summary
    if (!telemetrySummary[packet.spacecraft]) {
        telemetrySummary[packet.spacecraft] = {};
    }
    
    const pktIdInt = parseInt(packet.packet_id, 16);
    
    if (!telemetrySummary[packet.spacecraft][pktIdInt]) {
        telemetrySummary[packet.spacecraft][pktIdInt] = {
            count: 0,
            lastPacket: null
        };
    }
    
    telemetrySummary[packet.spacecraft][pktIdInt].count++;
    telemetrySummary[packet.spacecraft][pktIdInt].lastPacket = packet;

    // If a page is selected and matches this packet, parse it
    if (currentTlmPage && pktIdInt === currentTlmPage.pktId) {
        if (currentTlmDef && currentTlmDef.length > 0) {
            parseTelemetryPacket(packet, currentTlmDef);
        } else if (currentTlmPage.defFile === 'null') {
            parseEventMessage(packet);
        }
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
    
    const spacecrafts = Object.keys(telemetrySummary).sort();
    
    if (spacecrafts.length === 0) {
        telemetryList.innerHTML = '<div class="no-data">Waiting for telemetry data...</div>';
        return;
    }
    
    telemetryList.innerHTML = '';

    spacecrafts.forEach(sc => {
        const scContainer = document.createElement('div');
        scContainer.className = 'spacecraft-section mb-4';
        
        const header = document.createElement('div');
        header.className = 'spacecraft-header';
        header.textContent = sc;
        scContainer.appendChild(header);
        
        const tableContainer = document.createElement('div');
        tableContainer.className = 'telemetry-table-container';

        const table = document.createElement('table');
        table.className = 'telemetry-table';
        table.innerHTML = `
            <thead>
                <tr>
                    <th>Packet ID</th>
                    <th>Description</th>
                    <th>Count</th>
                </tr>
            </thead>
            <tbody></tbody>
        `;
        
        const tbody = table.querySelector('tbody');
        const packets = telemetrySummary[sc];
        
        Object.keys(packets).map(Number).sort((a,b) => a - b).forEach(pktId => {
            const info = packets[pktId];
            const row = document.createElement('tr');
            row.onclick = () => showPacketDetails(info.lastPacket);
            
            const pktIdHex = '0x' + pktId.toString(16).toUpperCase().padStart(4, '0');
            const desc = packetDefinitions[pktId] || 'Unknown Packet';
            
            row.innerHTML = `
                <td>${pktIdHex}</td>
                <td>${desc}</td>
                <td>${info.count}</td>
            `;
            tbody.appendChild(row);
        });
        
        tableContainer.appendChild(table);
        scContainer.appendChild(tableContainer);
        telemetryList.appendChild(scContainer);
    });
}

// Show detailed packet information
function showPacketDetails(packet) {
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

function parseTelemetryPacket(packet, definition) {
    const hexData = packet.data.replace(/\s+/g, '');
    const bytes = new Uint8Array(hexData.match(/.{1,2}/g).map(byte => parseInt(byte, 16)));
    
    const tbody = document.querySelector('#parsed-telemetry-table tbody');
    if (!tbody) return;
    
    tbody.innerHTML = '';
    
    definition.forEach(field => {
        const row = document.createElement('tr');
        
        // Description
        const descCell = document.createElement('td');
        descCell.textContent = field.description;
        row.appendChild(descCell);
        
        // Value extraction
        let value = 'N/A';
        let rawValue = '';
        
        try {
            const offset = field.offset;
            const length = field.length;
            
            if (offset + length <= bytes.length) {
                const fieldBytes = bytes.slice(offset, offset + length);
                rawValue = Array.from(fieldBytes).map(b => b.toString(16).padStart(2, '0')).join(' ');
                
                const view = new DataView(fieldBytes.buffer);
                
                // Assuming Little Endian for now as per command-pages.txt default
                const isLE = true; 
                
                if (field.type === 's') {
                    // String
                    value = new TextDecoder().decode(fieldBytes).replace(/\0/g, '');
                } else if (field.type === 'B') {
                    value = view.getUint8(0);
                } else if (field.type === 'H') {
                    value = view.getUint16(0, isLE);
                } else if (field.type === 'I') {
                    value = view.getUint32(0, isLE);
                }
                
                // Display Type handling
                if (field.display_type === 'Hex') {
                    value = '0x' + value.toString(16).toUpperCase();
                } else if (field.display_type === 'Enm' && field.enums) {
                    if (value < field.enums.length) {
                        value = `${field.enums[value]} (${value})`;
                    }
                }
            }
        } catch (e) {
            console.error('Error parsing field:', field, e);
            value = 'Error';
        }
        
        const valueCell = document.createElement('td');
        valueCell.textContent = value;
        row.appendChild(valueCell);
        
        const rawCell = document.createElement('td');
        rawCell.textContent = rawValue;
        rawCell.style.fontFamily = 'monospace';
        row.appendChild(rawCell);
        
        tbody.appendChild(row);
    });
}

function parseEventMessage(packet) {
    const hexData = packet.data.replace(/\s+/g, '');
    const bytes = new Uint8Array(hexData.match(/.{1,2}/g).map(byte => parseInt(byte, 16)));
    
    const tbody = document.querySelector('#parsed-telemetry-table tbody');
    if (!tbody) return;
    tbody.innerHTML = '';
    
    // Event Message Structure (from EventMessage.py)
    // Header is 12 bytes (primary + secondary)
    // start_byte = 12 + tlm_offset
    
    const startByte = 12 + tlmOffset;
    
    if (bytes.length < startByte + 32) { // Minimum length check
        tbody.innerHTML = '<tr><td colspan="3">Invalid Event Message Length</td></tr>';
        return;
    }
    
    const view = new DataView(bytes.buffer);
    const isLE = true; // Assume LE
    
    try {
        // App Name (20 chars)
        const appNameBytes = bytes.slice(startByte, startByte + 20);
        const appName = new TextDecoder().decode(appNameBytes).replace(/\0/g, '');
        
        // Event ID (2 bytes)
        const eventId = view.getUint16(startByte + 20, isLE);
        
        // Event Type (2 bytes)
        const eventType = view.getUint16(startByte + 22, isLE);
        const eventTypes = { 1: "DEBUG", 2: "INFORMATION", 3: "ERROR", 4: "CRITICAL" };
        const eventTypeStr = eventTypes[eventType] || "INVALID";
        
        // Spacecraft ID (4 bytes)
        const spacecraftId = view.getUint32(startByte + 24, isLE);
        
        // Processor ID (4 bytes)
        const processorId = view.getUint32(startByte + 28, isLE);
        
        // Message (122 chars)
        const msgBytes = bytes.slice(startByte + 32);
        const message = new TextDecoder().decode(msgBytes).replace(/\0/g, '');
        
        const fields = [
            { name: "App Name", value: appName },
            { name: "Event ID", value: eventId },
            { name: "Event Type", value: `${eventTypeStr} (${eventType})` },
            { name: "Spacecraft ID", value: spacecraftId },
            { name: "Processor ID", value: processorId },
            { name: "Message", value: message }
        ];
        
        fields.forEach(f => {
            const row = document.createElement('tr');
            row.innerHTML = `<td>${f.name}</td><td>${f.value}</td><td>-</td>`;
            tbody.appendChild(row);
        });
    } catch (e) {
        console.error("Error parsing event message", e);
        tbody.innerHTML = '<tr><td colspan="3">Error parsing Event Message</td></tr>';
    }
}

// Export for inline event handlers
window.showPacketDetails = showPacketDetails;
