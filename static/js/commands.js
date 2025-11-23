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
    const cmdPageSelect = document.getElementById('cmd-page-select');
    const cmdSelect = document.getElementById('cmd-select');
    const btnSendSystem = document.getElementById('btn-send-system-command');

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

    // Command Page selection handler
    if (cmdPageSelect) {
        cmdPageSelect.addEventListener('change', () => {
            const selectedPage = cmdPageSelect.value;
            if (selectedPage) {
                loadCommandsForPage(selectedPage);
            } else {
                cmdSelect.innerHTML = '<option value="">Select command...</option>';
                cmdSelect.disabled = true;
                document.getElementById('cmd-params-container').innerHTML = '';
                btnSendSystem.disabled = true;
            }
        });
    }

    // Command selection handler
    if (cmdSelect) {
        cmdSelect.addEventListener('change', () => {
            const selectedCmdIndex = cmdSelect.value;
            if (selectedCmdIndex !== "") {
                const cmdData = JSON.parse(cmdSelect.options[cmdSelect.selectedIndex].dataset.cmd);
                loadCommandParams(cmdData);
                btnSendSystem.disabled = false;
            } else {
                document.getElementById('cmd-params-container').innerHTML = '';
                btnSendSystem.disabled = true;
            }
        });
    }

    // Send System Command handler
    if (btnSendSystem) {
        btnSendSystem.addEventListener('click', () => {
            sendSystemCommand();
        });
    }

    // Load spacecraft list
    loadSpacecraftList();
    // Load command pages
    loadCommandPages();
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

async function loadCommandPages() {
    try {
        const response = await fetch('/api/commands/pages');
        const pages = await response.json();
        const select = document.getElementById('cmd-page-select');
        
        if (!select) return;

        pages.forEach(page => {
            const option = document.createElement('option');
            option.value = page.def_file;
            option.textContent = page.description;
            option.dataset.pktId = page.pkt_id;
            option.dataset.endian = page.endian;
            option.dataset.port = page.port;
            select.appendChild(option);
        });
    } catch (error) {
        console.error('Error loading command pages:', error);
    }
}

async function loadCommandsForPage(defFile) {
    try {
        const response = await fetch(`/api/commands/page/${defFile}`);
        const commands = await response.json();
        const select = document.getElementById('cmd-select');
        
        select.innerHTML = '<option value="">Select command...</option>';
        commands.forEach((cmd, index) => {
            const option = document.createElement('option');
            option.value = index;
            option.textContent = `${cmd.name} (CC: ${cmd.code})`;
            option.dataset.cmd = JSON.stringify(cmd);
            select.appendChild(option);
        });
        select.disabled = false;
    } catch (error) {
        console.error('Error loading commands:', error);
    }
}

async function loadCommandParams(cmdData) {
    const container = document.getElementById('cmd-params-container');
    container.innerHTML = '';
    
    if (!cmdData.param_key) {
        container.innerHTML = '<p class="text-muted">No parameters required</p>';
        return;
    }

    
    const response = await fetch(`/api/commands/params/${cmdData.param_key}`);
    let params = [];
    if (response.ok) {
        params = await response.json();
    }
    else {
        container.innerHTML = '<p class="text-muted">No parameters required</p>';
        return;
    }

    console.log('Response received for parameters:', response);
    console.log('Loaded parameters:', params);

    
    if (params.length === 0) {
        container.innerHTML = '<p class="text-muted">No parameters required</p>';
        return;
    }

    try {

        params.forEach((param, index) => {
            const div = document.createElement('div');
            div.className = 'form-group';
            
            const label = document.createElement('label');
            label.textContent = `${param.name} (${param.type}):`;
            div.appendChild(label);
            
            const input = document.createElement('input');
            input.type = 'text';
            input.className = 'form-control system-cmd-param';
            input.dataset.type = param.type;
            input.dataset.flag = param.flag;
            input.dataset.stringLen = param.string_len;
            input.placeholder = `Enter ${param.type}`;
            div.appendChild(input);
            
            container.appendChild(div);
        });
    } catch (error) {
        console.error('Error loading parameters:', error);
        container.innerHTML = '<p class="text-danger">Error loading parameters</p>';
    }
}

async function sendSystemCommand() {
    const pageSelect = document.getElementById('cmd-page-select');
    const cmdSelect = document.getElementById('cmd-select');
    const addressInput = document.getElementById('cmd-address');
    
    if (!addressInput.value) {
        showStatus('Please select a target spacecraft', 'error');
        return;
    }

    const pageOption = pageSelect.options[pageSelect.selectedIndex];
    const cmdData = JSON.parse(cmdSelect.options[cmdSelect.selectedIndex].dataset.cmd);
    
    // Collect parameters
    const paramInputs = document.querySelectorAll('.system-cmd-param');
    let parameters = [];
    
    for (const input of paramInputs) {
        const value = input.value.trim();
        if (!value) {
            showStatus(`Missing value for parameter`, 'error');
            return;
        }
        
        // Format parameter string for cmdUtil
        // e.g. --byte=123 or --string=16:Hello
        let paramStr = `${input.dataset.flag}=`;
        if (input.dataset.flag === '--string') {
            paramStr += `${input.dataset.stringLen}:${value}`;
        } else {
            paramStr += value;
        }
        parameters.push(paramStr);
    }

    showStatus('Sending system command...', 'info');

    try {
        const command = {
            host: addressInput.value,
            port: parseInt(pageOption.dataset.port) || 1234,
            endian: pageOption.dataset.endian || 'LE',
            pkt_id: pageOption.dataset.pktId,
            cmd_code: parseInt(cmdData.code),
            parameters: parameters.join(' ')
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
            showStatus(`Command sent successfully: ${result.message}`, 'success');
            addToHistory({
                timestamp: new Date(),
                target_ip: addressInput.value,
                packet_id: command.pkt_id,
                function_code: command.cmd_code,
                data: parameters,
                description: cmdData.name,
                packet_hex: result.packet
            });
        } else {
            showStatus(`Failed to send command: ${result.message}`, 'error');
        }
    } catch (error) {
        showStatus(`Error sending command: ${error.message}`, 'error');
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
