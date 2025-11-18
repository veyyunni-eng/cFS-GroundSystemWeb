// Common JavaScript functionality for cFS Ground System Web

// Initialize Socket.IO connection
const socket = io();

// Global state
let spacecraftList = [];
let isConnected = false;

// Socket.IO event handlers
socket.on('connect', () => {
    console.log('Connected to server');
    isConnected = true;
    updateConnectionStatus(true);
});

socket.on('disconnect', () => {
    console.log('Disconnected from server');
    isConnected = false;
    updateConnectionStatus(false);
});

socket.on('spacecraft_list', (data) => {
    console.log('Received spacecraft list:', data);
    spacecraftList = data;
    updateSpacecraftSelectors();
});

socket.on('spacecraft_update', (data) => {
    console.log('New spacecraft detected:', data);
    spacecraftList.push(data);
    updateSpacecraftSelectors();
});

// Update connection status indicator
function updateConnectionStatus(connected) {
    const statusElements = document.querySelectorAll('[id*="status"]');
    statusElements.forEach(elem => {
        if (elem.textContent.includes('Connecting') || 
            elem.textContent.includes('Connected') || 
            elem.textContent.includes('Disconnected')) {
            if (connected) {
                elem.textContent = 'Connected';
                elem.className = 'status-value status-connected';
            } else {
                elem.textContent = 'Disconnected';
                elem.className = 'status-value status-disconnected';
            }
        }
    });
}

// Update all spacecraft selector dropdowns
function updateSpacecraftSelectors() {
    const selectors = document.querySelectorAll('[id*="spacecraft-select"]');
    
    selectors.forEach(selector => {
        // Save current selection
        const currentValue = selector.value;
        
        // Clear existing options except "All"
        while (selector.options.length > 1) {
            selector.remove(1);
        }
        
        // Add spacecraft to dropdown
        spacecraftList.forEach(spacecraft => {
            if (spacecraft.ip !== 'All') {
                const option = document.createElement('option');
                option.value = spacecraft.ip;
                option.textContent = `${spacecraft.name} (${spacecraft.ip})`;
                selector.appendChild(option);
            }
        });
        
        // Restore selection if still valid
        if (currentValue) {
            selector.value = currentValue;
        }
    });
    
    // Update spacecraft count
    const countElem = document.getElementById('spacecraft-count');
    if (countElem) {
        countElem.textContent = spacecraftList.length - 1; // Subtract "All"
    }
}

// API helper functions
async function fetchJSON(url, options = {}) {
    try {
        const response = await fetch(url, {
            headers: {
                'Content-Type': 'application/json',
                ...options.headers
            },
            ...options
        });
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        return await response.json();
    } catch (error) {
        console.error('Fetch error:', error);
        throw error;
    }
}

// Format hex string for display
function formatHexString(hexStr, bytesPerLine = 16) {
    const bytes = hexStr.match(/.{1,2}/g) || [];
    let result = '';
    
    for (let i = 0; i < bytes.length; i += bytesPerLine) {
        const line = bytes.slice(i, i + bytesPerLine).join(' ');
        result += `${i.toString(16).padStart(4, '0')}: ${line}\n`;
    }
    
    return result;
}

// Format timestamp
function formatTimestamp(date = new Date()) {
    return date.toLocaleTimeString('en-US', { 
        hour12: false,
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        fractionalSecondDigits: 3
    });
}

// Export for use in other scripts
window.cfsCommon = {
    socket,
    spacecraftList,
    isConnected,
    fetchJSON,
    formatHexString,
    formatTimestamp
};
