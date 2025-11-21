const fs = require('fs');
const path = require('path');

function copyRecursiveSync(src, dest) {
    const exists = fs.existsSync(src);
    const stats = exists && fs.statSync(src);
    const isDirectory = exists && stats.isDirectory();
    if (isDirectory) {
        if (!fs.existsSync(dest)) {
            fs.mkdirSync(dest, { recursive: true });
        }
        fs.readdirSync(src).forEach(function (childItemName) {
            copyRecursiveSync(path.join(src, childItemName),
                path.join(dest, childItemName));
        });
    } else {
        fs.copyFileSync(src, dest);
    }
}

function findNodeFile(dir, depth = 0) {
    if (depth > 5) return null; // Prevent infinite recursion
    try {
        const files = fs.readdirSync(dir);
        for (const file of files) {
            const fullPath = path.join(dir, file);
            try {
                const stat = fs.statSync(fullPath);
                if (stat.isDirectory()) {
                    if (file === 'node_modules') continue; // Don't go into nested node_modules
                    const result = findNodeFile(fullPath, depth + 1);
                    if (result) return result;
                } else if (file.endsWith('.node')) {
                    console.log(`Found binary: ${fullPath}`);
                    return fullPath;
                }
            } catch (e) {
                // Ignore stat errors (permissions etc)
            }
        }
    } catch (e) {
        console.warn(`Warning: Could not read dir ${dir}: ${e.message}`);
    }
    return null;
}

const rootDir = path.resolve(__dirname, '..');
const srcSqlite = path.join(rootDir, 'node_modules', 'sqlite3');
const distDir = path.join(rootDir, 'dist', 'node_modules');
const distSqlite = path.join(distDir, 'sqlite3');

// 1. Ensure dist/node_modules exists
if (!fs.existsSync(distDir)) {
    fs.mkdirSync(distDir, { recursive: true });
}

// 2. Copy sqlite3 folder
console.log(`Copying sqlite3 from ${srcSqlite} to ${distSqlite}...`);
// Use cp -r logic or simple copy. Since node_modules might be symlinked, we need to be careful.
// Simplest is to use fs.cpSync if Node version supports it (v16.7+), else manual.
// We'll use a robust copy that follows symlinks (dereference).
try {
    fs.cpSync(srcSqlite, distSqlite, { recursive: true, dereference: true });
} catch (e) {
    console.error(`Error copying sqlite3: ${e.message}`);
    process.exit(1);
}

// 3. Find and copy the .node binary to the expected location
// Search in the DESTINATION first (since we dereferenced symlinks)
console.log(`Searching for .node binary in ${distSqlite}...`);
let nodeFile = findNodeFile(distSqlite);

if (!nodeFile) {
    console.log(`Binary not found in dist, checking source ${srcSqlite}...`);
    nodeFile = findNodeFile(srcSqlite);
}

if (nodeFile) {
    const destBuildDir = path.join(distSqlite, 'build', 'Release');
    if (!fs.existsSync(destBuildDir)) {
        fs.mkdirSync(destBuildDir, { recursive: true });
    }
    const destNodeFile = path.join(destBuildDir, 'node_sqlite3.node');
    console.log(`Copying binary from ${nodeFile} to ${destNodeFile}...`);
    fs.copyFileSync(nodeFile, destNodeFile);
} else {
    console.error('ERROR: Could not find .node binary in node_modules/sqlite3');
    console.error('Please ensure sqlite3 is installed correctly. You may need to run "pnpm rebuild sqlite3"');
    // List contents of distSqlite to help debug
    console.log('Contents of dist/node_modules/sqlite3:');
    try {
        console.log(fs.readdirSync(distSqlite));
    } catch (e) { }

    console.log('--- Debug Info ---');
    console.log(`Source dir: ${srcSqlite}`);
    try {
        const srcFiles = fs.readdirSync(srcSqlite);
        console.log(`Source files (${srcFiles.length}):`, srcFiles.slice(0, 20)); // List first 20
        if (srcFiles.includes('lib')) {
            const libFiles = fs.readdirSync(path.join(srcSqlite, 'lib'));
            console.log(`Source lib files:`, libFiles);
        }
        if (srcFiles.includes('build')) {
            // Check build dir
            const buildPath = path.join(srcSqlite, 'build');
            console.log(`Source build dir exists. Contents:`, fs.readdirSync(buildPath));
        } else {
            console.log('Source build dir DOES NOT exist.');
        }
    } catch (e) {
        console.log(`Could not list source dir: ${e.message}`);
    }

    console.log(`Dist dir: ${distSqlite}`);
    try {
        console.log(`Dist contents:`, fs.readdirSync(distSqlite));
    } catch (e) { }
    console.log('------------------');

    process.exit(1);
}

// 4. Patch sqlite3-binding.js
const bindingFile = path.join(distSqlite, 'lib', 'sqlite3-binding.js');
if (fs.existsSync(bindingFile)) {
    console.log(`Patching ${bindingFile}...`);
    fs.writeFileSync(bindingFile, "module.exports = require('../build/Release/node_sqlite3.node');");
} else {
    console.error('ERROR: Could not find sqlite3-binding.js');
    process.exit(1);
}

console.log('SQLite3 copy and patch complete.');
