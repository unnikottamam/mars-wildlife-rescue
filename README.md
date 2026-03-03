# Wildlife Data Visualization

This project visualizes native wildlife patient data using a 3D force-directed graph. 
It has recently been migrated to use **Webpack** as a bundler and **Tailwind CSS** for styling.

## Getting Started

Because this project relies on a bundler and requires loading a local JSON file, you must run it through a local development server.

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) installed on your machine.

### Installation
1. Clone the repository and navigate to the project directory:
   ```bash
   cd Wildlife-Data-Visualization
   ```
2. Install the necessary dependencies (Webpack, Tailwind CSS, loaders, etc.):
   ```bash
   npm install
   ```

### Running the Project Locally
To run the project with hot-reloading (the server will automatically update when you save files):

```bash
npm run dev
```
*(You can also use `npm start`)*
This will start `webpack-dev-server`, typically accessible at `http://localhost:9000/`. The graph, data, and layout will load correctly here.

### Building for Production
If you want to compile the project to deploy it:
```bash
npm run build
```
This will generate minified and optimized assets inside the `dist/` folder, which can then be served by any static web host.
