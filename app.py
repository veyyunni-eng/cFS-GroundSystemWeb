#!/usr/bin/env python3

#
#  NASA Docket No. GSC-18,719-1, and identified as "core Flight System: Bootes"
#
#  Copyright (c) 2020 United States Government as represented by the
#  Administrator of the National Aeronautics and Space Administration.
#  All Rights Reserved.
#
#  Licensed under the Apache License, Version 2.0 (the "License"); you may
#  not use this file except in compliance with the License. You may obtain
#  a copy of the License at http://www.apache.org/licenses/LICENSE-2.0
#
#  Unless required by applicable law or agreed to in writing, software
#  distributed under the License is distributed on an "AS IS" BASIS,
#  WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
#  See the License for the specific language governing permissions and
#  limitations under the License.
#

"""
cFS Ground System Web Application
A web-based ground system for monitoring and controlling cFS applications
"""

import os
import json
import threading
from pathlib import Path
from flask import Flask, render_template, request, jsonify
from flask_socketio import SocketIO, emit
from routing_service import RoutingServiceWeb
from cmd_util import CommandUtil
from definition_loader import DefinitionLoader

# Get the root directory
ROOTDIR = Path(__file__).parent.absolute()

# Initialize Flask app
app = Flask(__name__)
app.config['SECRET_KEY'] = 'cfs-ground-system-secret-key'
socketio = SocketIO(app, cors_allowed_origins="*")

# Initialize Definition Loader
definition_loader = DefinitionLoader()

# Global state
routing_service = None
spacecraft_list = []
offsets = {
    'tlm_offset': 4,
    'cmd_offset_pri': 0,
    'cmd_offset_sec': 0
}

# Header version defaults
TLM_HDR_V1_OFFSET = 4
TLM_HDR_V2_OFFSET = 4
CMD_HDR_PRI_V1_OFFSET = 0
CMD_HDR_SEC_V1_OFFSET = 0
CMD_HDR_PRI_V2_OFFSET = 4
CMD_HDR_SEC_V2_OFFSET = 4


@app.route('/')
def index():
    """Main page"""
    return render_template('index.html')


@app.route('/telemetry')
def telemetry():
    """Telemetry monitoring page"""
    return render_template('telemetry.html')


@app.route('/commands')
def commands():
    """Command interface page"""
    return render_template('commands.html')


@app.route('/api/spacecraft')
def get_spacecraft():
    """Get list of available spacecraft"""
    return jsonify(spacecraft_list)


@app.route('/api/offsets', methods=['GET', 'POST'])
def handle_offsets():
    """Get or set header offsets"""
    global offsets
    
    if request.method == 'POST':
        data = request.json
        offsets['tlm_offset'] = data.get('tlm_offset', offsets['tlm_offset'])
        offsets['cmd_offset_pri'] = data.get('cmd_offset_pri', offsets['cmd_offset_pri'])
        offsets['cmd_offset_sec'] = data.get('cmd_offset_sec', offsets['cmd_offset_sec'])
        
        # Save offsets to file
        save_offsets()
        
        return jsonify({'status': 'success', 'offsets': offsets})
    
    return jsonify(offsets)


@app.route('/api/offsets/preset', methods=['POST'])
def set_preset_offsets():
    """Set offsets based on header version preset"""
    global offsets
    data = request.json
    version = data.get('version')
    header_type = data.get('type')  # 'tlm' or 'cmd'
    
    if header_type == 'tlm':
        if version == '1':
            offsets['tlm_offset'] = TLM_HDR_V1_OFFSET
        elif version == '2':
            offsets['tlm_offset'] = TLM_HDR_V2_OFFSET
    elif header_type == 'cmd':
        if version == '1':
            offsets['cmd_offset_pri'] = CMD_HDR_PRI_V1_OFFSET
            offsets['cmd_offset_sec'] = CMD_HDR_SEC_V1_OFFSET
        elif version == '2':
            offsets['cmd_offset_pri'] = CMD_HDR_PRI_V2_OFFSET
            offsets['cmd_offset_sec'] = CMD_HDR_SEC_V2_OFFSET
    
    save_offsets()
    return jsonify({'status': 'success', 'offsets': offsets})


def save_offsets():
    """Save offsets to temporary file"""
    try:
        offset_bytes = bytes((
            offsets['tlm_offset'],
            offsets['cmd_offset_pri'],
            offsets['cmd_offset_sec']
        ))
        with open("/tmp/OffsetData", "wb") as f:
            f.write(offset_bytes)
    except Exception as e:
        print(f"Error saving offsets: {e}")


def update_spacecraft_list(ip_address, spacecraft_name):
    """Callback when routing service detects a new spacecraft"""
    global spacecraft_list
    
    # Add to list if not already present
    if ip_address not in [s['ip'] for s in spacecraft_list]:
        spacecraft_info = {
            'ip': ip_address,
            'name': spacecraft_name
        }
        spacecraft_list.append(spacecraft_info)
        
        # Notify connected clients
        socketio.emit('spacecraft_update', spacecraft_info, broadcast=True)
        print(f"Detected {spacecraft_name} at {ip_address}")


@socketio.on('connect')
def handle_connect():
    """Handle client connection"""
    print('Client connected')
    # Send current spacecraft list to newly connected client
    emit('spacecraft_list', spacecraft_list)


@socketio.on('disconnect')
def handle_disconnect():
    """Handle client disconnection"""
    print('Client disconnected')


@socketio.on('subscribe_telemetry')
def handle_telemetry_subscription(data):
    """Handle telemetry subscription from client"""
    spacecraft = data.get('spacecraft', 'All')
    print(f"Client subscribed to telemetry for: {spacecraft}")
    # The routing service will forward telemetry packets via socketio


@app.route('/api/command/send', methods=['POST'])
def send_command():
    """Send a command to spacecraft"""
    try:
        data = request.json
        
        # Extract command parameters
        host = data.get('host', '127.0.0.1')
        port = data.get('port', 1234)
        endian = data.get('endian', 'LE')
        pkt_id = data.get('pkt_id', '0x1880')
        cmd_code = data.get('cmd_code', 0)
        parameters = data.get('parameters', '')
        
        # Create command utility instance
        cmd_util = CommandUtil(
            host=host,
            port=port,
            endian=endian,
            pkt_id=pkt_id,
            cmd_code=cmd_code,
            parameters=parameters
        )
        
        # Send the command
        success, message, packet_hex = cmd_util.send_packet()
        cmd_util.close()
        
        # Return result
        return jsonify({
            'status': 'success' if success else 'error',
            'message': message,
            'packet': packet_hex
        })
        
    except Exception as e:
        return jsonify({
            'status': 'error',
            'message': str(e),
            'packet': ''
        }), 400


@app.route('/api/commands/pages')
def get_command_pages():
    """Get list of command pages"""
    return jsonify(definition_loader.get_command_pages())


@app.route('/api/commands/page/<def_file>')
def get_command_page_definition(def_file):
    """Get commands for a specific page"""
    commands = definition_loader.get_command_definition(def_file)
    if commands is None:
        return jsonify({'error': 'Definition not found'}), 404
    return jsonify(commands)


@app.route('/api/commands/params/<param_key>')
def get_command_parameters(param_key):
    """Get parameters for a specific command"""
    params = definition_loader.get_parameter_definition(param_key)
    if params is None:
        return jsonify({'error': 'Parameters not found'}), 404
    return jsonify(params)


@app.route('/api/telemetry/pages')
def get_telemetry_pages():
    """Get list of telemetry pages"""
    return jsonify(definition_loader.get_telemetry_pages())


@app.route('/api/telemetry/page/<def_file>')
def get_telemetry_page_definition(def_file):
    """Get definition for a specific telemetry page"""
    fields = definition_loader.get_telemetry_definition(def_file)
    if fields is None:
        return jsonify({'error': 'Definition not found'}), 404
    return jsonify(fields)


def start_routing_service():
    """Initialize and start the routing service"""
    global routing_service

    print("Initializing routing service...")
    if routing_service is not None:
        print("Routing service already running")
    routing_service = RoutingServiceWeb(
        socketio=socketio,
        update_callback=update_spacecraft_list
    )
    routing_service.start()


def main():
    """Main entry point"""
    print("=" * 50)
    print("cFS Ground System Web Application")
    print("Version: 2.1.0-dev")
    print("=" * 50)
    
    # Initialize offsets
    save_offsets()
    
    # Start routing service in background thread
    routing_thread = threading.Thread(target=start_routing_service, daemon=True)
    routing_thread.start()
    
    # Start the web server
    print("\nStarting web server on http://localhost:8080")
    print("Press Ctrl+C to stop\n")
    
    try:
        socketio.run(app, host='0.0.0.0', port=8080, debug=True, allow_unsafe_werkzeug=True, use_reloader=False)
    except KeyboardInterrupt:
        print("\nShutting down...")
        if routing_service:
            routing_service.stop()


if __name__ == '__main__':
    main()
