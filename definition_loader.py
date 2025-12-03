import os
import csv
import pickle
import re

# Paths to the original Ground System files
GROUND_SYSTEM_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '../cFS/tools/cFS-GroundSystem'))
CMD_GUI_ROOT = os.path.join(GROUND_SYSTEM_ROOT, 'Subsystems/cmdGui')
GROUND_SYSTEM_ROOT1 = os.path.abspath(os.path.join(os.path.dirname(__file__), ''))

TLM_GUI_ROOT = os.path.join(GROUND_SYSTEM_ROOT1, 'tlmGUI')

class DefinitionLoader:
    def __init__(self):
        self.command_pages = []
        self.telemetry_pages = []
        self.load_command_pages()
        self.load_telemetry_pages()

    def load_command_pages(self):
        page_file = os.path.join(CMD_GUI_ROOT, 'command-pages.txt')
        if not os.path.exists(page_file):
            print(f"Warning: {page_file} not found")
            return

        with open(page_file, 'r') as f:
            reader = csv.reader(f)
            for row in reader:
                if not row or row[0].strip().startswith('#'):
                    continue
                # Format: Description, DefFile, PktID, Endian, Class, IP, Port
                if len(row) >= 7:
                    self.command_pages.append({
                        'description': row[0].strip(),
                        'def_file': row[1].strip(),
                        'pkt_id': row[2].strip(),
                        'endian': row[3].strip(),
                        'class': row[4].strip(),
                        'ip': row[5].strip(),
                        'port': row[6].strip()
                    })

    def load_telemetry_pages(self):
        page_file = os.path.join(TLM_GUI_ROOT, 'telemetry-pages.txt')
        if not os.path.exists(page_file):
            print(f"Warning: {page_file} not found")
            return

        with open(page_file, 'r') as f:
            reader = csv.reader(f)
            for row in reader:
                if not row or row[0].strip().startswith('#'):
                    continue
                # Format: Description, Class, PktID, DefFile
                if len(row) >= 4:
                    self.telemetry_pages.append({
                        'description': row[0].strip(),
                        'class': row[1].strip(),
                        'pkt_id': row[2].strip(),
                        'def_file': row[3].strip()
                    })

    def get_command_pages(self):
        return self.command_pages

    def get_telemetry_pages(self):
        return self.telemetry_pages

    def get_command_definition(self, def_file):
        # Load the pickle file for the command definition
        pickle_path = os.path.join(CMD_GUI_ROOT, 'CommandFiles', def_file)
        if not os.path.exists(pickle_path):
            return None

        try:
            with open(pickle_path, 'rb') as f:
                data = pickle.load(f)
                # data is [names, codes, param_keys]
                commands = []
                if len(data) >= 3:
                    names = data[0]
                    codes = data[1]
                    param_keys = data[2]
                    for i in range(len(names)):
                        commands.append({
                            'name': names[i],
                            'code': codes[i],
                            'param_key': param_keys[i]
                        })
                return commands
        except Exception as e:
            print(f"Error loading command pickle {def_file}: {e}")
            return None

    def get_parameter_definition(self, param_key):
        # Load the pickle file for the parameter definition
        pickle_path = os.path.join(CMD_GUI_ROOT, 'ParameterFiles', param_key)
        if not os.path.exists(pickle_path):
            return None

        try:
            with open(pickle_path, 'rb') as f:
                data = pickle.load(f)
                # data is [types, names, lens, ?, flags, string_lens]
                params = []
                if len(data) >= 6:
                    types = data[0]
                    names = data[1]
                    # lengths = data[2] # Not strictly needed for UI
                    flags = data[4]
                    string_lens = data[5]
                    
                    for i in range(len(names)):
                        params.append({
                            'type': types[i],
                            'name': names[i],
                            'flag': flags[i],
                            'string_len': string_lens[i]
                        })
                return params
        except Exception as e:
            print(f"Error loading parameter pickle {param_key}: {e}")
            return None

    def get_telemetry_definition(self, def_file):
        if def_file == 'null':
            return []
            
        file_path = os.path.join(TLM_GUI_ROOT, def_file)
        if not os.path.exists(file_path):
            return None

        fields = []
        with open(file_path, 'r') as f:
            reader = csv.reader(f)
            for row in reader:
                if not row or row[0].strip().startswith('#'):
                    continue
                # Format: Desc, Offset, Len, Type, Display, Enum0, Enum1, Enum2, Enum3
                if len(row) >= 5:
                    field = {
                        'description': row[0].strip(),
                        'offset': int(row[1].strip()),
                        'length': int(row[2].strip()),
                        'type': row[3].strip(),
                        'display_type': row[4].strip()
                    }
                    if len(row) >= 9 and field['display_type'] == 'Enm':
                        field['enums'] = [
                            row[5].strip(),
                            row[6].strip(),
                            row[7].strip(),
                            row[8].strip()
                        ]
                    fields.append(field)
        return fields
