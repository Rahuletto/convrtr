
<p align="center">
  <img src="images/home.png" alt="convrtr Home Screen" width="800px" />
</p>


# convrtr

`convrtr` is a **local-first, fully client-side file conversion and compression web application**. It allows users to convert and compress images, video, audio, PDFs, and office documents completely on-device. No files are uploaded to any server, ensuring total user privacy, offline capabilities, and instant processing speeds.

---

## Screenshots

### File Conversion Flow
<p align="center">
  <img src="images/input.png" alt="File Upload Interface" width="45%" />
  <img src="images/convrtr.png" alt="File Conversion Interface" width="45%" />
</p>

### File Compression Flow
<p align="center">
  <img src="images/comprsr-home.png" alt="File Compression Dashboard" width="45%" />
  <img src="images/comprsr.png" alt="Compression Progress and Options" width="45%" />
</p>

### Supported Formats & Graph Routing
<p align="center">
  <img src="images/formats.png" alt="Supported Formats Dashboard" width="800px" />
</p>

---

## Key Features

- **100% Client-Side Processing:** All conversions and compressions run directly in the user's browser using WebAssembly (WASM) and Web Workers.
- **Privacy First:** Your files never leave your device. Perfect for sensitive documents and proprietary media files.
- **Advanced Conversion Routing:** Powered by a graph-routed engine that automatically calculates valid conversion paths between formats.
- **Modern UI/UX:** Responsive interface built with React 19 and Tailwind v4.

---

## Architecture

- **Runtime & Build Tool:** [Bun](https://bun.sh/)
- **Framework:** [ManicJS](https://github.com/manicjs/manic)
- **Multi-threading:** Web Workers to keep heavy calculations off the main browser thread.

---

## Getting Started

### Prerequisites

You need [Bun](https://bun.sh/) installed on your machine.

### Installation

Clone the repository and install the dependencies:

```bash
bun install
```

This will automatically execute the postinstall script to copy necessary WebAssembly static assets into the `assets/` directory.

### Running the Development Server

Start the development server on port `6070`:

```bash
bun run dev
```

Open [http://localhost:6070](http://localhost:6070) in your browser.

### Building for Production

Compile and bundle the application:

```bash
bun run build
```

To preview the production build locally:

```bash
bun run start
```

### Code Formatting & Quality

We enforce strict rules for code quality:

```bash
# Run the linter
bun run lint

# Format the codebase
bun run fmt

# Check TypeScript types
bun run typecheck
```

---

## Contribution Guidelines

Please read our [Code of Conduct](CODE_OF_CONDUCT.md) before submitting code.

1. **Keep it local:** Never introduce server-side file uploads or external network processing for file operations.
2. **Workers & WASM:** Heavy operations (decoding, encoding, transcoding) must run in typed Web Workers. Lazy-load heavy WASM engines in-worker instead of eagerly on app startup.
3. **No `any`:** Strict TypeScript mode is enabled. Use accurate, strong interfaces, discriminated unions, or `unknown` where applicable.
4. **Clean Code & Licensing:** Respect GPL and open-source licenses for any library or vendored code.

For details on making Pull Requests or reporting issues, refer to our template guidelines in the `.github` directory.
