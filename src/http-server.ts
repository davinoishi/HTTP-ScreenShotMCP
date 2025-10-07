#!/usr/bin/env node

import express, { Request, Response } from 'express';
import cors from 'cors';
import { Server } from '@modelcontextprotocol/sdk/server/index.js';
import { SSEServerTransport } from '@modelcontextprotocol/sdk/server/sse.js';
import { CallToolRequestSchema, ListToolsRequestSchema } from '@modelcontextprotocol/sdk/types.js';
import { ScreenshotCapture } from './screenshot.js';
import { DEVICE_PRESETS } from './utils.js';

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// Initialize screenshot capture
const screenshotCapture = new ScreenshotCapture({
  headless: process.env.BROWSER_HEADLESS !== 'false',
  timeout: parseInt(process.env.BROWSER_TIMEOUT || '30000'),
  maxConcurrent: parseInt(process.env.MAX_CONCURRENT_SCREENSHOTS || '5')
});

// Define available tools
const tools = [
  {
    name: 'capture_screenshot',
    description: 'Capture a full-page screenshot of a webpage with advanced options',
    inputSchema: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'The URL of the webpage to screenshot'
        },
        viewport: {
          type: 'object',
          properties: {
            preset: {
              type: 'string',
              enum: Object.keys(DEVICE_PRESETS),
              description: 'Device preset (mobile, tablet, desktop)'
            },
            width: {
              type: 'number',
              minimum: 100,
              maximum: 5000,
              description: 'Viewport width in pixels'
            },
            height: {
              type: 'number',
              minimum: 100,
              maximum: 5000,
              description: 'Viewport height in pixels'
            },
            deviceScaleFactor: {
              type: 'number',
              minimum: 0.1,
              maximum: 3,
              description: 'Device scale factor'
            },
            isMobile: {
              type: 'boolean',
              description: 'Whether to emulate mobile device'
            },
            hasTouch: {
              type: 'boolean',
              description: 'Whether device has touch support'
            }
          },
          description: 'Viewport configuration'
        },
        waitFor: {
          type: 'object',
          properties: {
            type: {
              type: 'string',
              enum: ['selector', 'function', 'timeout', 'networkidle'],
              description: 'Type of wait condition'
            },
            value: {
              type: 'string',
              description: 'Value for wait condition (selector, function, timeout in ms, or idle time for networkidle)'
            },
            timeout: {
              type: 'number',
              default: 10000,
              description: 'Timeout for wait condition in milliseconds'
            },
            idleTime: {
              type: 'number',
              default: 2000,
              description: 'Network idle time in milliseconds (for networkidle type)'
            }
          },
          description: 'Wait condition before taking screenshot'
        },
        standardDelay: {
          type: 'boolean',
          default: true,
          description: 'Whether to apply standard 2.5s delay after networkidle2 for better stability'
        },
        delay: {
          type: 'number',
          description: 'Additional delay in milliseconds before taking screenshot'
        },
        waitUntil: {
          type: 'string',
          enum: ['load', 'domcontentloaded', 'networkidle0', 'networkidle2'],
          default: 'networkidle2',
          description: 'When to consider navigation complete'
        }
      },
      required: ['url']
    }
  },
  {
    name: 'capture_element',
    description: 'Capture a screenshot of a specific element on a webpage',
    inputSchema: {
      type: 'object',
      properties: {
        url: {
          type: 'string',
          description: 'The URL of the webpage'
        },
        selector: {
          type: 'string',
          description: 'CSS selector for the element to capture'
        },
        viewport: {
          type: 'object',
          properties: {
            preset: {
              type: 'string',
              enum: Object.keys(DEVICE_PRESETS),
              description: 'Device preset (mobile, tablet, desktop)'
            },
            width: {
              type: 'number',
              minimum: 100,
              maximum: 5000,
              description: 'Viewport width in pixels'
            },
            height: {
              type: 'number',
              minimum: 100,
              maximum: 5000,
              description: 'Viewport height in pixels'
            }
          },
          description: 'Viewport configuration'
        },
        standardDelay: {
          type: 'boolean',
          default: true,
          description: 'Whether to apply standard 2.5s delay after networkidle2 for better stability'
        }
      },
      required: ['url', 'selector']
    }
  },
  {
    name: 'list_device_presets',
    description: 'List available device presets with their configurations',
    inputSchema: {
      type: 'object',
      properties: {},
      additionalProperties: false
    }
  }
];

// Health check endpoint
app.get('/health', (req: Request, res: Response) => {
  res.json({ status: 'ok', service: 'screenshot-mcp' });
});

// SSE endpoint for MCP communication
app.get('/sse', async (req: Request, res: Response) => {
  console.error('New SSE connection established');

  // Set up SSE headers
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive'
  });

  // Create MCP server instance for this connection
  const server = new Server(
    {
      name: 'screenshot-mcp',
      version: '1.0.0',
    },
    {
      capabilities: {
        tools: {},
      },
    }
  );

  // Handle tool listing
  server.setRequestHandler(ListToolsRequestSchema, async () => {
    return {
      tools: tools
    };
  });

  // Handle tool calls
  server.setRequestHandler(CallToolRequestSchema, async (request) => {
    const { name, arguments: args } = request.params;

    try {
      switch (name) {
        case 'capture_screenshot':
          const result = await screenshotCapture.captureScreenshot((args as any).url, {
            viewport: (args as any).viewport,
            waitFor: (args as any).waitFor,
            delay: (args as any).delay,
            waitUntil: (args as any).waitUntil,
            standardDelay: (args as any).standardDelay
          });

          return {
            content: [
              {
                type: 'text',
                text: `Screenshot captured successfully from ${(args as any).url}`
              },
              {
                type: 'image',
                data: result.data,
                mimeType: 'image/png'
              },
              {
                type: 'text',
                text: `Metadata: ${JSON.stringify(result.metadata, null, 2)}`
              }
            ]
          };

        case 'capture_element':
          const elementResult = await screenshotCapture.captureElement((args as any).url, (args as any).selector, {
            viewport: (args as any).viewport,
            standardDelay: (args as any).standardDelay
          });

          return {
            content: [
              {
                type: 'text',
                text: `Element screenshot captured from ${(args as any).url} (selector: ${(args as any).selector})`
              },
              {
                type: 'image',
                data: elementResult.data,
                mimeType: 'image/png'
              },
              {
                type: 'text',
                text: `Metadata: ${JSON.stringify(elementResult.metadata, null, 2)}`
              }
            ]
          };

        case 'list_device_presets':
          const presetsList = Object.entries(DEVICE_PRESETS).map(([name, config]) => ({
            name,
            ...config
          }));

          return {
            content: [
              {
                type: 'text',
                text: 'Available device presets:\n\n' +
                  presetsList.map(preset =>
                    `**${preset.name}**\n` +
                    `- Dimensions: ${preset.width}x${preset.height}\n` +
                    `- Scale: ${preset.deviceScaleFactor}x\n` +
                    `- Mobile: ${preset.isMobile}\n` +
                    `- Touch: ${preset.hasTouch}\n`
                  ).join('\n')
              }
            ]
          };

        default:
          throw new Error(`Unknown tool: ${name}`);
      }
    } catch (error) {
      return {
        content: [
          {
            type: 'text',
            text: `Error: ${(error as Error).message}`
          }
        ],
        isError: true
      };
    }
  });

  // Create SSE transport
  const transport = new SSEServerTransport('/messages', res);
  await server.connect(transport);

  // Handle client disconnect
  req.on('close', () => {
    console.error('SSE connection closed');
  });
});

// POST endpoint for MCP messages
app.post('/messages', async (req: Request, res: Response) => {
  // This endpoint receives messages from the client
  // The SSE transport handles the actual message processing
  res.status(202).json({ status: 'accepted' });
});

// Handle cleanup on exit
process.on('SIGINT', async () => {
  console.error('Shutting down server...');
  await screenshotCapture.close();
  process.exit(0);
});

process.on('SIGTERM', async () => {
  console.error('Shutting down server...');
  await screenshotCapture.close();
  process.exit(0);
});

// Start the server
app.listen(PORT, () => {
  console.error(`Screenshot MCP Server running on http://localhost:${PORT}`);
  console.error(`SSE endpoint: http://localhost:${PORT}/sse`);
  console.error(`Health check: http://localhost:${PORT}/health`);
});
