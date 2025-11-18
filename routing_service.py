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
Routing Service for Web-based Ground System
Receives UDP telemetry packets and forwards them via WebSocket
"""

import socket
import threading
from struct import unpack
from time import sleep

# Receive port where the CFS TO_Lab app sends the telemetry packets
UDP_RECV_PORT = 1235


class RoutingServiceWeb:
    """
    Receives telemetry packets via UDP and forwards them to web clients via WebSocket
    """
    
    def __init__(self, socketio, update_callback):
        """
        Initialize the routing service
        
        Args:
            socketio: Flask-SocketIO instance for broadcasting messages
            update_callback: Callback function to update spacecraft list
        """
        self.socketio = socketio
        self.update_callback = update_callback
        
        # Track detected spacecraft
        self.ip_addresses_list = ["All"]
        self.spacecraft_names = ["All"]
        
        # UDP socket
        self.sock = None
        self.running = False
        self.thread = None
    
    def start(self):
        """Start the routing service in a background thread"""
        if not self.running:
            self.running = True
            self.thread = threading.Thread(target=self.run, daemon=True)
            self.thread.start()
    
    def stop(self):
        """Stop the routing service"""
        self.running = False
        if self.sock:
            self.sock.close()
    
    def run(self):
        """Main routing service loop"""
        # Initialize UDP socket
        print("Starting routing service...")
        # sleep for 1 minute to allow other services to start
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        self.sock.bind(('', UDP_RECV_PORT))
        self.sock.settimeout(1.0)  # Set timeout for clean shutdown
        
        print(f'Routing service listening on UDP port {UDP_RECV_PORT}')
        
        socket_error_count = 0
        max_errors = 5
        
        while self.running and socket_error_count < max_errors:
            try:
                # Receive UDP datagram
                datagram, host = self.sock.recvfrom(4096)
                
                # Ignore datagram if too short
                if len(datagram) < 6:
                    continue
                
                # Extract host IP address
                host_ip_address = host[0]
                
                # Add new spacecraft to list
                if host_ip_address not in self.ip_addresses_list:
                    spacecraft_name = f'Spacecraft{len(self.spacecraft_names)}'
                    print(f"Detected {spacecraft_name} at {host_ip_address}")
                    
                    self.ip_addresses_list.append(host_ip_address)
                    self.spacecraft_names.append(spacecraft_name)
                    
                    # Notify the application
                    if self.update_callback:
                        self.update_callback(host_ip_address, spacecraft_name)
                
                # Get spacecraft name
                spacecraft_idx = self.ip_addresses_list.index(host_ip_address)
                spacecraft_name = self.spacecraft_names[spacecraft_idx]
                
                # Forward the telemetry packet
                self.forward_telemetry(datagram, spacecraft_name)
                
                # Reset error count on successful receive
                socket_error_count = 0
                
            except socket.timeout:
                # Timeout is expected for clean shutdown
                continue
                
            except socket.error as e:
                print(f'Socket error: {e}')
                socket_error_count += 1
                sleep(1)
                
            except Exception as e:
                print(f'Unexpected error in routing service: {e}')
                socket_error_count += 1
                sleep(1)
        
        if socket_error_count >= max_errors:
            print("Too many socket errors, stopping routing service")
        
        print("Routing service stopped")
    
    def forward_telemetry(self, datagram, spacecraft_name):
        """
        Forward telemetry packet to web clients via WebSocket
        
        Args:
            datagram: Raw telemetry packet bytes
            spacecraft_name: Name of the spacecraft
        """
        try:
            # Extract packet ID
            pkt_id = self.get_pkt_id(datagram)
            
            # Convert datagram to hex string for transmission
            hex_data = datagram.hex()
            
            # Prepare telemetry message
            telemetry_msg = {
                'spacecraft': spacecraft_name,
                'packet_id': pkt_id,
                'data': hex_data,
                'length': len(datagram)
            }
            
            # Broadcast to all connected web clients
            self.socketio.emit('telemetry_packet', telemetry_msg)
            
        except Exception as e:
            print(f'Error forwarding telemetry: {e}')
    
    @staticmethod
    def get_pkt_id(datagram):
        """
        Extract packet ID from telemetry packet
        
        Args:
            datagram: Raw telemetry packet bytes
            
        Returns:
            Packet ID as hex string
        """
        if len(datagram) >= 2:
            stream_id = unpack(">H", datagram[:2])
            return hex(stream_id[0])
        return "0x0000"
