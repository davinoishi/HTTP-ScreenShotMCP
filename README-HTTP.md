# Screenshot MCP Server - HTTP Transport

This MCP server now supports both **stdio** (standard input/output) and **HTTP with SSE** (Server-Sent Events) transports.

## Features

- ✅ Full-page screenshot capture
- ✅ Element-specific screenshots
- ✅ Device viewport presets (mobile, tablet, desktop)
- ✅ Custom viewport configurations
- ✅ Advanced wait conditions
- ✅ Streamable HTTP transport using SSE
- ✅ CORS support for cross-origin requests

## Running the Server

### Stdio Transport (Default)

```bash
npm run start
```

This runs the MCP server using standard input/output, suitable for direct integration with MCP clients.

### HTTP Transport with SSE

```bash
npm run start:http
```

This starts an HTTP server with SSE support on port 3000 (or the port specified by the `PORT` environment variable).

**Default endpoint**: `http://localhost:3000/sse`

### Development Mode

```bash
# Stdio with auto-reload
npm run dev

# HTTP with auto-reload
npm run dev:http
```

## HTTP API Endpoints

### SSE Endpoint
- **URL**: `GET /sse`
- **Description**: Establishes a Server-Sent Events connection for MCP protocol communication
- **Headers**:
  - `Content-Type: text/event-stream`
  - `Cache-Control: no-cache`
  - `Connection: keep-alive`

### Message Endpoint
- **URL**: `POST /messages`
- **Description**: Receives messages from the client (handled by SSE transport)
- **Content-Type**: `application/json`

### Health Check
- **URL**: `GET /health`
- **Description**: Returns server health status
- **Response**: `{ "status": "ok", "service": "screenshot-mcp" }`

## Environment Variables

- `PORT`: HTTP server port (default: 3000)
- `BROWSER_HEADLESS`: Run browser in headless mode (default: true)
- `BROWSER_TIMEOUT`: Browser timeout in milliseconds (default: 30000)
- `MAX_CONCURRENT_SCREENSHOTS`: Maximum concurrent screenshot requests (default: 5)

## Example Usage with HTTP Transport

### Using cURL to test health endpoint

```bash
curl http://localhost:3000/health
```

### Connecting with SSE

The SSE endpoint follows the MCP protocol specification. Clients can connect to the `/sse` endpoint to establish a bidirectional communication channel:

1. Client connects to `GET /sse` to receive server messages via SSE
2. Client sends messages to `POST /messages` to communicate with the server
3. The SSE transport handles JSON-RPC message routing

## Available Tools

### 1. capture_screenshot
Capture a full-page screenshot with advanced options:
- URL (required)
- Viewport configuration (preset or custom)
- Wait conditions (selector, function, timeout, networkidle)
- Delays and timing controls

### 2. capture_element
Capture a specific element on a webpage:
- URL (required)
- CSS selector (required)
- Viewport configuration
- Standard delay option

### 3. list_device_presets
List available device presets with their configurations:
- Mobile (375x667, 2x scale)
- Tablet (768x1024, 2x scale)
- Desktop (1920x1080, 1x scale)

## Building from Source

```bash
# Install dependencies
npm install

# Build TypeScript to JavaScript
npm run build

# Clean build artifacts
npm run clean
```

## Architecture

The HTTP transport implementation uses:
- **Express.js**: Web server framework
- **CORS**: Cross-origin resource sharing support
- **SSE (Server-Sent Events)**: Streamable, unidirectional server-to-client communication
- **MCP SDK**: `@modelcontextprotocol/sdk` with `SSEServerTransport`

The server maintains persistent SSE connections and handles MCP protocol messages through the streamable transport layer.

## CORS Configuration

The HTTP server is configured with CORS enabled by default, allowing cross-origin requests. This can be customized in `src/http-server.ts` if needed.

## Security Considerations

When running in HTTP mode:
- The server is exposed on the network (localhost by default)
- Consider implementing authentication for production use
- Use environment variables for sensitive configuration
- Be cautious with URL inputs and implement rate limiting as needed

## Switching Between Transports

- **Stdio**: Best for local development and direct MCP client integration
- **HTTP/SSE**: Best for remote access, web-based clients, and distributed architectures
