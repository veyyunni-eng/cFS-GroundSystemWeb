# cFS Ground System Web

A modern web-based ground system for monitoring and controlling NASA's core Flight System (cFS) applications. This is a complete rewrite of the original PyQt5-based Ground System, converted into a monolithic web application using Flask, WebSockets, and modern web technologies.

## Features

- **Web-Based Interface**: Access from any modern web browser, no desktop application installation required
- **Real-Time Telemetry Monitoring**: Live display of telemetry packets via WebSocket connections
- **Command Interface**: Send commands to spacecraft with packet builder
- **Multi-Spacecraft Support**: Automatically detect and manage multiple spacecraft connections
- **Header Version Configuration**: Support for cFS header versions 1, 2, and custom configurations
- **Responsive Design**: Clean, modern UI that works on desktop and mobile devices

## Architecture

### Backend (Python/Flask)
- **app.py**: Main Flask application with REST API endpoints
- **routing_service.py**: UDP telemetry receiver that forwards packets via WebSocket

### Frontend (HTML/CSS/JavaScript)
- **templates/**: Jinja2 templates for all pages
  - `base.html`: Base template with navigation
  - `index.html`: Main configuration page
  - `telemetry.html`: Telemetry monitoring interface
  - `commands.html`: Command interface
- **static/css/**: Styling
  - `style.css`: Complete application styling
- **static/js/**: Client-side logic
  - `common.js`: Shared utilities and WebSocket connection
  - `main.js`: Main page functionality
  - `telemetry.js`: Telemetry display and processing
  - `commands.js`: Command building and transmission

## Installation

### Prerequisites
- Python 3.7 or higher
- pip (Python package manager)

### Setup

1. Navigate to the application directory:
```bash
cd workspaces/cFS-GroundSystemWeb
```

2. Install Python dependencies:
```bash
pip3 install -r requirements.txt
```

## Usage

### Starting the Application

Run the Flask application:
```bash
python3 app.py
```

The application will:
- Start the web server on `http://localhost:8080`
- Initialize the routing service to listen for UDP telemetry on port 1235
- Display status messages in the console

### Accessing the Interface

Open a web browser and navigate to:
```
http://localhost:8080
```

### Main Page

The main page provides:
- **Spacecraft Selection**: Choose target spacecraft from detected systems
- **Header Configuration**: Configure telemetry and command header versions
- **System Controls**: Launch telemetry and command interfaces
- **Status Display**: View routing service and spacecraft detection status

### Telemetry Monitoring

Click "Start Telemetry System" to open the telemetry monitoring page in a new tab:
- View real-time telemetry packets as they arrive
- Filter by spacecraft
- Click packets to view detailed hex dumps
- Monitor packet count and connection status

### Command Interface

Click "Start Command System" to open the command interface:
- Select target spacecraft
- Build commands with packet ID, function code, and data payload
- View command history
- Monitor command transmission status

## Configuration

### Header Offsets

The application supports configuring header offsets for different cFS versions:

- **Telemetry Header**: Version 1, 2, or custom offset
- **Command Header**: Version 1, 2, or custom primary/secondary offsets

Offsets are automatically saved to `/tmp/OffsetData` for compatibility with other ground system tools.

### Network Configuration

By default, the routing service listens for UDP telemetry on port 1235. To change this:

1. Edit `routing_service.py`
2. Modify the `UDP_RECV_PORT` constant
3. Restart the application

### Web Server Port

To change the web server port:

1. Edit `app.py`
2. Modify the `port` parameter in `socketio.run()`
3. Restart the application

## Comparison with Original Qt Application

| Feature | Qt Application | Web Application |
|---------|---------------|-----------------|
| **Platform** | Desktop only | Any browser |
| **Installation** | PyQt5 + dependencies | Flask + pip packages |
| **UI Framework** | PyQt5 | HTML/CSS/JavaScript |
| **Communication** | ZeroMQ + PyQt signals | WebSocket |
| **Telemetry Display** | Separate windows | Tabbed browser interface |
| **Command System** | Subprocess launches | Integrated web interface |
| **Accessibility** | Local machine only | Network accessible |
| **Updates** | Manual refresh | Real-time push via WebSocket |

## Development

### Project Structure

```
cFS-GroundSystemWeb/
├── app.py                      # Flask application
├── routing_service.py          # UDP receiver and WebSocket forwarder
├── requirements.txt            # Python dependencies
├── README.md                   # This file
├── static/
│   ├── css/
│   │   └── style.css          # Application styling
│   └── js/
│       ├── common.js          # Shared utilities
│       ├── main.js            # Main page logic
│       ├── telemetry.js       # Telemetry display
│       └── commands.js        # Command interface
└── templates/
    ├── base.html              # Base template
    ├── index.html             # Main page
    ├── telemetry.html         # Telemetry page
    └── commands.html          # Command page
```

### Adding Features

To add new features:

1. **Backend**: Add routes and logic to `app.py`
2. **Frontend**: Create new templates and JavaScript modules
3. **Styling**: Extend `style.css` with new styles
4. **WebSocket Events**: Add handlers in `routing_service.py` and JavaScript

## Troubleshooting

### Port Already in Use

If port 8080 is already in use:
```bash
# Find process using port 8080
lsof -i :8080

# Kill the process or change the port in app.py
```

### No Telemetry Received

1. Verify cFS is running and sending telemetry to UDP port 1235
2. Check firewall settings allow UDP traffic
3. Verify the TO_Lab app is configured correctly
4. Check console output for routing service status

### WebSocket Connection Failed

1. Ensure JavaScript is enabled in your browser
2. Check browser console for error messages
3. Verify the Flask-SocketIO installation
4. Try accessing from `localhost` instead of IP address

## License

Licensed under the Apache License, Version 2.0. See the original cFS Ground System for full license text.

## Credits

This web application is a conversion of the original cFS Ground System developed by NASA. The original Qt-based application can be found in `tools/cFS-GroundSystem/`.

