# Philips Hue MCP Server

A Model Context Protocol (MCP) server for controlling Philips Hue lights via the Hue Remote API. This server allows LLMs to list available lights and control their state (on/off, brightness, color) directly through the MCP interface.

## Features

- **get_lights**: List all available Philips Hue lights connected to your account.
- **set_light**: Control light state including:
  - Toggle power (on/off)
  - Adjust brightness (0-100%)
  - Set color via Hue/Saturation or RGB values.

## Prerequisites

- A Philips Hue Bridge and at least one light.
- A Philips Hue Developer Account and a created App to get `HUE_CLIENT_ID` and `HUE_CLIENT_SECRET`.
- [Node.js](https://nodejs.org/) installed on your machine.

## Setup

1. **Clone the repository:**
   ```bash
   git clone <repository-url>
   cd philips-hue-mcp
   ```

2. **Install dependencies:**
   ```bash
   npm install
   ```

3. **Configure environment variables:**
   Create a `.env` file in the root directory (you can use `.env.example` as a template):
   ```env
   HUE_CLIENT_ID=your_client_id
   HUE_CLIENT_SECRET=your_client_secret
   HUE_APP_ID=philips-hue-mcp
   ```

4. **Authenticate and Get Tokens:**
   Run the authentication helper to generate your access and refresh tokens:
   ```bash
   npm run get-tokens
   ```
   Follow the instructions in your terminal:
   - Open the provided URL in your browser.
   - Log in and grant access.
   - Copy the authorization code from the redirect URL.
   - Paste it back into the terminal.
   - Copy the resulting `HUE_ACCESS_TOKEN` and `HUE_REFRESH_TOKEN` into your `.env` file.

## Usage

### Running the Server

To start the MCP server:
```bash
npm start
```

### Example Tool Calls

#### List Lights
```json
{
  "name": "get_lights",
  "arguments": {}
}
```

#### Set Light State
```json
{
  "name": "set_light",
  "arguments": {
    "id": 1,
    "on": true,
    "brightness": 80,
    "rgb": [255, 0, 0]
  }
}
```

## Development

- `npm run build`: Compile TypeScript to JavaScript.
- `npm run get-tokens`: Run the OAuth2 token generation helper.
- `npm start`: Build and start the server.

## License

This project is licensed under the Apache License 2.0. See the [LICENSE](LICENSE) file for details.
