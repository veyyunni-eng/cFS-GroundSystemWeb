// Command page JavaScript for cFS Ground System Web

let commandHistory = [];

document.addEventListener('DOMContentLoaded', () => {
    // Get elements
    const spacecraftSelect = document.getElementById('cmd-spacecraft-select');
    const addressInput = document.getElementById('cmd-address');
    const packetIdInput = document.getElementById('cmd-packet-id');
    const functionCodeInput = document.getElementById('cmd-function-code');
    const dataPayloadInput = document.getElementById('cmd-data-payload');
    const btnSend = document.getElementById('btn-send-command');
    const btnClear = document.getElementById('btn-clear-command');
    const btnEnableTlm = document.getElementById('btn-enable-tlm');
    const tlmDestIp = document.getElementById('tlm-dest-ip');

    // Enable Telemetry button handler
    btnEnableTlm.addEventListener('click', () => {
        sendEnableTelemetryCommand();
    });

    // Spacecraft selection handler
    spacecraftSelect.addEventListener('change', () => {
        const selectedOption = spacecraftSelect.options[spacecraftSelect.selectedIndex];
        if (selectedOption.value) {
            addressInput.value = selectedOption.value;
        } else {
            addressInput.value = '';
        }
    });

    // Send command handler
    btnSend.addEventListener('click', () => {
        sendCommand();
    });

    // Clear command handler
    btnClear.addEventListener('click', () => {
        packetIdInput.value = '';
        functionCodeInput.value = '';
        dataPayloadInput.value = '';
        showStatus('Command form cleared', 'info');
    });

    // Load spacecraft list
    loadSpacecraftList();
});

// Send Enable Telemetry command
async function sendEnableTelemetryCommand() {
    const tlmDestIp = document.getElementById('tlm-dest-ip');
    const destIp = tlmDestIp.value.trim();
    
    if (!destIp) {
        showStatus('Please enter a destination IP address', 'error');
        return;
    }
    
    // Validate IP address format (basic check)
    const ipPattern = /^(\d{1,3}\.){3}\d{1,3}$/;
    if (!ipPattern.test(destIp)) {
        showStatus('Invalid IP address format', 'error');
        return;
    }
    
    showStatus('Sending Enable Telemetry command...', 'info');
    
    try {
        // TO_LAB Enable Telemetry command
        // Packet ID: 0x1880, Command Code: 6, Parameter: dest_IP as string (16 bytes)
        const command = {
            host: destIp,
            port: 1234,
            endian: 'LE',
            pkt_id: '0x1880',
            cmd_code: 6,
            parameters: `--string=16:${destIp}`
        };
        
        const response = await fetch('/api/command/send', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(command)
        });
        
        const result = await response.json();
        
        if (result.status === 'success') {
            showStatus(`Enable Telemetry command sent successfully to ${destIp}`, 'success');
            
            // Add to history
            const historyEntry = {
                timestamp: new Date(),
                target_ip: destIp,
                packet_id: 0x1880,
                function_code: 6,
                data: [`dest_IP: ${destIp}`],
                description: 'TO_LAB Enable Telemetry',
                packet_hex: result.packet
            };
            addToHistory(historyEntry);
            
            // Show instruction
            setTimeout(() => {
                showStatus('Telemetry enabled! Spacecraft should now appear in the list when telemetry is received.', 'success');
            }, 2000);
        } else {
            showStatus(`Failed to send command: ${result.message}`, 'error');
        }
        
    } catch (error) {
        showStatus(`Error sending command: ${error.message}`, 'error');
        console.error('Error:', error);
    }
}

// Load available spacecraft
async function loadSpacecraftList() {
    try {
        const spacecraftSelect = document.getElementById('cmd-spacecraft-select');
        
        // Clear existing options except the placeholder
        while (spacecraftSelect.options.length > 1) {
            spacecraftSelect.remove(1);
        }
        
        // Wait for spacecraft list to be populated
        setTimeout(() => {
            cfsCommon.spacecraftList.forEach(spacecraft => {
                if (spacecraft.ip !== 'All') {
                    const option = document.createElement('option');
                    option.value = spacecraft.ip;
                    option.textContent = `${spacecraft.name} (${spacecraft.ip})`;
                    spacecraftSelect.appendChild(option);
                }
            });
        }, 1000);
    } catch (error) {
        console.error('Error loading spacecraft list:', error);
        showStatus('Error loading spacecraft list', 'error');
    }
}

// Send command to spacecraft
async function sendCommand() {
    const spacecraftSelect = document.getElementById('cmd-spacecraft-select');
    const addressInput = document.getElementById('cmd-address');
    const packetIdInput = document.getElementById('cmd-packet-id');
    const functionCodeInput = document.getElementById('cmd-function-code');
    const dataPayloadInput = document.getElementById('cmd-data-payload');

    // Validate inputs
    if (!addressInput.value) {
        showStatus('Please select a target spacecraft', 'error');
        return;
    }

    if (!packetIdInput.value) {
        showStatus('Please enter a packet ID', 'error');
        return;
    }

    if (!functionCodeInput.value && functionCodeInput.value !== '0') {
        showStatus('Please enter a function code', 'error');
        return;
    }

    // Parse function code
    const functionCode = parseInt(functionCodeInput.value);
    if (isNaN(functionCode) || functionCode < 0 || functionCode > 255) {
        showStatus('Function code must be between 0 and 255', 'error');
        return;
    }

    // Parse data payload (convert hex to parameter format)
    let parameters = '';
    if (dataPayloadInput.value.trim()) {
        try {
            const hexString = dataPayloadInput.value.trim().replace(/\s+/g, '');
            if (hexString.length % 2 !== 0) {
                throw new Error('Hex string must have even length');
            }
            // For now, treat as raw hex bytes - would need more sophisticated parsing
            // for proper parameter handling
            parameters = hexString;
        } catch (error) {
            showStatus('Invalid data payload format (use hex bytes, e.g., 01 02 03)', 'error');
            return;
        }
    }

    showStatus('Sending command...', 'info');

    try {
        // Build command object
        const command = {
            host: addressInput.value,
            port: 1234,
            endian: 'LE',
            pkt_id: packetIdInput.value,
            cmd_code: functionCode,
            parameters: parameters
        };

        // Send command via API
        const response = await fetch('/api/command/send', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(command)
        });

        const result = await response.json();

        if (result.status === 'success') {
            showStatus(`Command sent successfully: ${result.message}`, 'success');
            
            // Add to history
            const historyEntry = {
                timestamp: new Date(),
                target_ip: addressInput.value,
                packet_id: packetIdInput.value,
                function_code: functionCode,
                data: parameters ? [parameters] : [],
                packet_hex: result.packet
            };
            addToHistory(historyEntry);
        } else {
            showStatus(`Failed to send command: ${result.message}`, 'error');
        }

    } catch (error) {
        showStatus(`Error sending command: ${error.message}`, 'error');
        console.error('Error:', error);
    }
}

// Add command to history
function addToHistory(command) {
    commandHistory.unshift(command);
    
    // Keep only last 50 commands
    if (commandHistory.length > 50) {
        commandHistory.pop();
    }

    updateHistoryDisplay();
}

// Update command history display
function updateHistoryDisplay() {
    const historyList = document.getElementById('command-history-list');
    
    if (commandHistory.length === 0) {
        historyList.innerHTML = '<div class="no-data">No commands sent yet</div>';
        return;
    }

    historyList.innerHTML = commandHistory.map(cmd => {
        const dataStr = cmd.data && cmd.data.length > 0 
            ? (Array.isArray(cmd.data) ? cmd.data.join(', ') : cmd.data)
            : 'none';
        
        const pktIdStr = typeof cmd.packet_id === 'number' 
            ? '0x' + cmd.packet_id.toString(16).toUpperCase()
            : cmd.packet_id;
        
        const description = cmd.description || 'Custom Command';
        
        return `
            <div class="history-item">
                <div class="timestamp">${cfsCommon.formatTimestamp(cmd.timestamp)}</div>
                <div><strong>${description}</strong></div>
                <div>Target: ${cmd.target_ip}</div>
                <div>Packet ID: ${pktIdStr}</div>
                <div>Function Code: ${cmd.function_code}</div>
                <div>Data: ${dataStr}</div>
                ${cmd.packet_hex ? `<div style="font-size: 0.85em; color: #6c757d; margin-top: 0.5rem;">Packet: ${cmd.packet_hex.substring(0, 60)}${cmd.packet_hex.length > 60 ? '...' : ''}</div>` : ''}
            </div>
        `;
    }).join('');
}

// Show status message
function showStatus(message, type = 'info') {
    const statusDisplay = document.getElementById('command-status-display');
    
    const statusClass = type === 'success' ? 'success' : type === 'error' ? 'error' : '';
    
    const statusHTML = `
        <div class="status-message ${statusClass}">
            ${message}
        </div>
    `;
    
    statusDisplay.innerHTML = statusHTML;

    // Auto-clear after 5 seconds for success messages
    if (type === 'success') {
        setTimeout(() => {
            statusDisplay.innerHTML = '<div class="status-message">Ready to send commands</div>';
        }, 5000);
    }
}
