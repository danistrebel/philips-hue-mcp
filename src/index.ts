import { Server } from "@modelcontextprotocol/sdk/server/index.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import {
  CallToolRequestSchema,
  ListToolsRequestSchema,
} from "@modelcontextprotocol/sdk/types.js";
import { v3 } from "node-hue-api";
import * as dotenv from "dotenv";
import { z } from "zod";

dotenv.config();

const CLIENT_ID = process.env.HUE_CLIENT_ID;
const CLIENT_SECRET = process.env.HUE_CLIENT_SECRET;
const ACCESS_TOKEN = process.env.HUE_ACCESS_TOKEN;
const REFRESH_TOKEN = process.env.HUE_REFRESH_TOKEN;

if (!CLIENT_ID || !CLIENT_SECRET) {
  console.error("Error: HUE_CLIENT_ID and HUE_CLIENT_SECRET are required environment variables.");
  process.exit(1);
}

if (!ACCESS_TOKEN && !REFRESH_TOKEN) {
  console.error("Error: Either HUE_ACCESS_TOKEN or HUE_REFRESH_TOKEN is required.");
  process.exit(1);
}

// Define Zod schemas for tools
const SetLightSchema = z.object({
  id: z.coerce.number().describe("The ID of the light to control"),
  on: z.boolean().optional().describe("Turn the light on (true) or off (false)"),
  brightness: z.number().min(0).max(100).optional().describe("Brightness percentage (0-100)"),
  hue: z.number().min(0).max(65535).optional().describe("Hue value (0-65535)"),
  saturation: z.number().min(0).max(254).optional().describe("Saturation value (0-254)"),
  rgb: z.array(z.number()).length(3).optional().describe("RGB color as [r, g, b]"),
});

const server = new Server(
  {
    name: "philips-hue-mcp",
    version: "1.0.0",
  },
  {
    capabilities: {
      tools: {},
    },
  }
);

let hueApi: any = null;

async function getHueApi() {
  if (hueApi) return hueApi;

  try {
    const remoteBootstrap = v3.api.createRemote(CLIENT_ID!, CLIENT_SECRET!);
    
    // We prioritize using the access token if available, otherwise we might need to refresh
    // Note: In a real persistent app, we'd handle token refresh callbacks and saving new tokens.
    // For this simple CLI/MCP server, we'll try to connect with what we have.
    
    if (ACCESS_TOKEN && REFRESH_TOKEN) {
        hueApi = await remoteBootstrap.connectWithTokens(ACCESS_TOKEN, REFRESH_TOKEN);
    } else if (ACCESS_TOKEN) {
         // If we only have an access token, use it (might fail if expired)
        // The library usually expects both for full flow, but let's try.
        // There isn't a direct "connectWithAccessToken" only in some versions, 
        // but connectWithTokens usually takes both.
        // We will assume the user provides valid ones.
        hueApi = await remoteBootstrap.connectWithTokens(ACCESS_TOKEN, REFRESH_TOKEN || "");
    } else if (REFRESH_TOKEN) {
         // If we only have refresh, we need to refresh first.
         // node-hue-api handling of this varies, but connectWithTokens attempts to use them.
         hueApi = await remoteBootstrap.connectWithTokens("", REFRESH_TOKEN);
    }

    return hueApi;
  } catch (error) {
    console.error("Failed to connect to Hue Remote API:", error);
    throw error;
  }
}

server.setRequestHandler(ListToolsRequestSchema, async () => {
  return {
    tools: [
      {
        name: "get_lights",
        description: "List all available Philips Hue lights on the network.",
        inputSchema: {
          type: "object",
          properties: {},
        },
      },
      {
        name: "set_light",
        description: "Control the state of a Philips Hue light (on/off, brightness, color).",
        inputSchema: {
          type: "object",
          properties: {
            id: {
              type: "number",
              description: "The ID of the light to control",
            },
            on: {
              type: "boolean",
              description: "Turn the light on (true) or off (false)",
            },
            brightness: {
              type: "number",
              description: "Brightness percentage (0-100)",
            },
            hue: {
              type: "number",
              description: "Hue value (0-65535)",
            },
            saturation: {
              type: "number",
              description: "Saturation value (0-254)",
            },
            rgb: {
              type: "array",
              items: { type: "number" },
              description: "RGB color as [r, g, b]",
            }
          },
          required: ["id"],
        },
      },
    ],
  };
});

server.setRequestHandler(CallToolRequestSchema, async (request) => {
  const api = await getHueApi();

  if (request.params.name === "get_lights") {
    try {
      const lights = await api.lights.getAll();
      const simplifiedLights = lights.map((light: any) => ({
        id: light.id,
        name: light.name,
        type: light.type,
        state: {
          on: light.state.on,
          brightness: light.state.bri,
          hue: light.state.hue,
          saturation: light.state.sat,
        },
        productname: light.productname,
      }));

      return {
        content: [
          {
            type: "text",
            text: JSON.stringify(simplifiedLights, null, 2),
          },
        ],
      };
    } catch (error: any) {
      return {
        content: [
          {
            type: "text",
            text: `Error getting lights: ${error.message}`,
          },
        ],
        isError: true,
      };
    }
  }

  if (request.params.name === "set_light") {
    try {
      const args = SetLightSchema.parse(request.params.arguments);
      const lightState = new v3.lightStates.LightState();

      if (args.on !== undefined) {
        args.on ? lightState.on() : lightState.off();
      }
      if (args.brightness !== undefined) {
        lightState.brightness(args.brightness);
      }
      if (args.hue !== undefined) {
        lightState.hue(args.hue);
      }
      if (args.saturation !== undefined) {
        lightState.sat(args.saturation);
      }
      if (args.rgb) {
        lightState.rgb(args.rgb);
      }

      await api.lights.setLightState(args.id, lightState);

      return {
        content: [
          {
            type: "text",
            text: `Successfully set state for light ID ${args.id}`,
          },
        ],
      };
    } catch (error: any) {
      return {
        content: [
          {
            type: "text",
            text: `Error setting light state: ${error.message}`,
          },
        ],
        isError: true,
      };
    }
  }

  throw new Error(`Unknown tool: ${request.params.name}`);
});

async function run() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("Philips Hue MCP Server running on stdio");
}

run().catch((error) => {
  console.error("Fatal error running server:", error);
  process.exit(1);
});
