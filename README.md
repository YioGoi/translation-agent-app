# Translation Agent App

## Overview
The Translation Agent App is a desktop application built with React and Electron that provides translation services using an open-source language model. The application aims to enhance user experience by remembering user preferences and interactions, allowing for a seamless translation workflow.

## Features
- **Local Translation**: Utilizes an open-source LLM for translation tasks, eliminating the need for API calls and reducing latency.
- **User Interaction Tracking**: Monitors user actions such as copying text to remember preferred translations and frequently used phrases.
- **Quick Access**: Opens the application with a double Ctrl+C shortcut for easy access to translation features.
- **Customizable Interface**: Provides a user-friendly interface for inputting text and viewing translations.

## Getting Started

### Prerequisites
- Node.js (version 14 or higher)
- npm (Node package manager)

### Installation
1. Clone the repository:
   ```
   git clone https://github.com/yourusername/translation-agent-app.git
   ```
2. Navigate to the project directory:
   ```
   cd translation-agent-app
   ```
3. Install the dependencies:
   ```
   npm install
   ```

### Running the Application
To start the application, run:
```
npm start
```
This command will launch the Electron application and open the main window.

## Development
- The main entry point for the Electron application is located in `src/main/electron.ts`.
- The React components can be found in the `src/renderer` directory.
- TypeScript types and interfaces are defined in `src/types/index.ts`.

## Contributing
Contributions are welcome! Please open an issue or submit a pull request for any enhancements or bug fixes.

## License
This project is licensed under the MIT License. See the LICENSE file for more details.