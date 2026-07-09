const { execSync } = require('child_process');
try {
  console.log("Running Vite build to catch errors...");
  const buildOut = execSync('npx vite build', { encoding: 'utf-8', cwd: __dirname });
  console.log("BUILD OUTPUT:");
  console.log(buildOut);
} catch(e) {
  console.log("BUILD ERRORS:");
  console.log(e.stdout || e.message);
}

try {
  console.log("\\nRunning ESLint...");
  const lintOut = execSync('npx eslint .', { encoding: 'utf-8', cwd: __dirname });
  console.log("ESLINT OUTPUT:");
  console.log(lintOut);
} catch(e) {
  console.log("ESLINT ERRORS:");
  console.log(e.stdout || e.message);
}
