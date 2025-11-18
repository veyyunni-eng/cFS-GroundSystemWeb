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
Command Utility for Web-based Ground System
Assembles and sends cFS commands via UDP
"""

import socket
import mmap
from collections import namedtuple


class CommandUtil:
    """Utility class for assembling and sending cFS commands"""
    
    # Type signature for data types
    type_signature = namedtuple("TypeSignature", 'byteLen, signed, endian')
    dataTypes = {
        ("b", "int8", "byte"): type_signature(1, True, None),
        ("m", "uint8"): type_signature(1, False, None),
        ("h", "int16", "half"): type_signature(2, True, None),
        ("n", "uint16"): type_signature(2, False, None),
        ("l", "int32", "long", "word"): type_signature(4, True, None),
        ("o", "uint32"): type_signature(4, False, None),
        ("q", "int64"): type_signature(8, True, None),
        ("p", "uint64"): type_signature(8, False, None),
        ("i", "int16b"): type_signature(2, True, "big"),
        ("j", "int32b"): type_signature(4, True, "big"),
        ("k", "int64b"): type_signature(8, True, "big"),
        ("w", "uint16b"): type_signature(2, False, "big"),
        ("x", "uint32b"): type_signature(4, False, "big"),
        ("y", "uint64b"): type_signature(8, False, "big")
    }
    
    def __init__(self, host="127.0.0.1", port=1234, endian="LE", pkt_id=0, cmd_code=0, parameters=None):
        """
        Initialize command utility
        
        Args:
            host: Target IP address
            port: Target UDP port
            endian: Endianness ("LE" or "BE")
            pkt_id: Packet ID (hex string or int)
            cmd_code: Command code
            parameters: Parameter string (space-separated)
        """
        self.host = host
        self.port = int(port)
        self.endian = "big" if endian == "BE" else "little"
        
        # Handle packet ID as hex string or int
        if isinstance(pkt_id, str):
            self.pkt_id = int(pkt_id, 16) if pkt_id.startswith('0x') else int(pkt_id, 16)
        else:
            self.pkt_id = pkt_id
            
        self.cmd_code = int(cmd_code)
        self.parameters = parameters
        
        # Initialize packet components
        self.payload = bytearray()
        self.packet = bytearray()
        self.checksum = 0xFF
        self.cfs_cmd_sec_hdr = bytearray(2)
        
        # Load offsets from file
        self.cmd_offset_pri = 0
        self.cmd_offset_sec = 0
        self._load_offsets()
        
        # Create UDP socket
        self.sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    
    def _load_offsets(self):
        """Load header offsets from /tmp/OffsetData"""
        try:
            with open("/tmp/OffsetData", "rb") as f:
                data = f.read()
                if len(data) >= 3:
                    self.cmd_offset_pri = data[1]
                    self.cmd_offset_sec = data[2]
        except (FileNotFoundError, IOError) as e:
            print(f"Warning: Could not load offsets: {e}")
            # Use defaults (already set to 0)
    
    def assemble_pri_header(self):
        """Assemble CCSDS primary header"""
        ccsds_pri = bytearray(6)
        # Stream ID (packet ID)
        ccsds_pri[:2] = self.pkt_id.to_bytes(2, byteorder='big')
        # Sequence flags and count
        ccsds_pri[2:4] = (0xC000).to_bytes(2, byteorder='big')
        # Calculate total packet length
        total_packet_len = len(ccsds_pri) + len(self.cfs_cmd_sec_hdr)
        self.assemble_payload()
        total_packet_len += len(self.payload)
        total_packet_len += self.cmd_offset_pri + self.cmd_offset_sec
        # Packet length (total - 7)
        ccsds_pri[4:] = (total_packet_len - 7).to_bytes(2, byteorder="big")
        return ccsds_pri
    
    def assemble_payload(self):
        """Assemble command payload from parameters"""
        if not self.parameters:
            return
        
        param_list = self.parameters.split(" ")
        for param in param_list:
            if "=" not in param:
                continue
                
            items = param.split("=", 1)  # Split on first = only
            
            if "--string" in param:
                # String parameter: --string=16:192.168.1.1
                string_params = items[1].strip("\"").split(":", 1)
                string_len = int(string_params[0])
                string_val = string_params[1] if len(string_params) > 1 else ""
                
                # Create fixed-length string buffer
                fixed_len_str = bytearray(string_len)
                string_b = string_val.encode()
                # Copy string into buffer
                fixed_len_str[:len(string_b)] = string_b
                self.payload.extend(fixed_len_str)
            else:
                # Numeric parameter: --uint16=2
                data_type = items[0].strip("-")
                data_val = int(items[1])
                
                # Find type signature
                type_sig = None
                for key in self.dataTypes:
                    if data_type in key:
                        type_sig = self.dataTypes[key]
                        break
                
                if type_sig:
                    # Use type-specific or default endian
                    endian = type_sig.endian or self.endian
                    # Convert to bytes
                    data_val_b = data_val.to_bytes(
                        type_sig.byteLen,
                        byteorder=endian,
                        signed=type_sig.signed
                    )
                    self.payload.extend(data_val_b)
    
    def assemble_packet(self):
        """Assemble complete command packet"""
        # Assemble primary header
        pri_header = self.assemble_pri_header()
        self.packet.extend(pri_header)
        
        # Add primary header offset
        pri_offset = bytearray(self.cmd_offset_pri)
        self.packet.extend(pri_offset)
        
        # Set command code in secondary header
        self.cfs_cmd_sec_hdr[0] = self.cmd_code
        
        # Calculate checksum over entire packet
        sec_offset = bytearray(self.cmd_offset_sec)
        for b in b''.join((pri_header, pri_offset, self.cfs_cmd_sec_hdr, sec_offset, self.payload)):
            self.checksum ^= b
        
        # Set checksum in secondary header
        self.cfs_cmd_sec_hdr[1] = self.checksum
        
        # Add remaining packet components
        self.packet.extend(self.cfs_cmd_sec_hdr)
        self.packet.extend(sec_offset)
        self.packet.extend(self.payload)
        
        # Reset checksum for next packet
        self.checksum = 0xFF
    
    def send_packet(self):
        """
        Assemble and send the command packet
        
        Returns:
            tuple: (success, message, packet_hex)
        """
        try:
            # Assemble the packet
            self.assemble_packet()
            
            # Convert to hex string for logging
            packet_hex = ' '.join(f'{b:02X}' for b in self.packet)
            
            # Send via UDP
            bytes_sent = self.sock.sendto(self.packet, (self.host, self.port))
            
            success = bytes_sent > 0
            message = f"Sent {bytes_sent} bytes to {self.host}:{self.port}" if success else "Failed to send"
            
            return success, message, packet_hex
            
        except Exception as e:
            return False, f"Error: {str(e)}", ""
    
    def close(self):
        """Close the UDP socket"""
        if self.sock:
            self.sock.close()
