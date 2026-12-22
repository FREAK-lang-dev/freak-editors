const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');

// Probes must finish promptly even when PATH contains an unrelated executable.
const VERSION_PROBE_TIMEOUT_MS = 2000;

function probe(command, args) {
    return new Promise(resolve => {
        const child = execFile(command, args, {
            timeout: VERSION_PROBE_TIMEOUT_MS,
            killSignal: 'SIGKILL',
            windowsHide: true,
            env: { ...process.env, NO_COLOR: '1' },
        }, (error, stdout) => resolve(error?.killed ? null : error ? '' : stdout.trim()));
        // A legacy freak-lsp treats --version as stdio mode. Closing stdin
        // lets it exit immediately, leaving discovery free to try it normally.
        child.stdin?.end();
    });
}

function executable(file) {
    try {
        if (!fs.statSync(file).isFile()) return false;
        if (process.platform !== 'win32') fs.accessSync(file, fs.constants.X_OK);
        return true;
    } catch {
        return false;
    }
}

function namesFor(command) {
    return process.platform === 'win32' && !path.extname(command)
        ? [`${command}.exe`, command]
        : [command];
}

function pathCandidates(command, dirs) {
    return dirs.flatMap(dir => namesFor(command).map(name => path.resolve(dir, name)));
}

function compilerVersion(output) {
    // Source builds append -dev to the same release version used by freak-lsp.
    return /^freak (\d+\.\d+\.\d+)(?:-dev(?:\+[\w.-]+)?)?(?:\s|$)/.exec(output)?.[1];
}

function serverVersion(output) {
    return /^freak-lsp (\d+\.\d+\.\d+)$/.exec(output)?.[1];
}

async function* nativeServers(compiler, log) {
    const dirs = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
    const compilerFiles = path.basename(compiler) === compiler
        ? pathCandidates(compiler, dirs)
        : namesFor(path.resolve(compiler));
    const compilerFile = compilerFiles.find(executable) || compiler;
    const [compilerOutput, bundledOutput] = await Promise.all([
        probe(compilerFile, ['version']),
        probe(compilerFile, ['lsp', '--version']),
    ]);
    const expected = compilerVersion(compilerOutput || '');
    const accepts = (command, version) => {
        if (!expected || expected === version) return true;
        log(`Skipping ${command}: freak-lsp ${version} does not match FREAK ${expected}.`);
        return false;
    };
    const bundled = serverVersion(bundledOutput || '');
    if (bundled && accepts(`${compilerFile} lsp`, bundled)) {
        yield { command: compilerFile, args: ['lsp'] };
    }

    if (path.isAbsolute(compilerFile)) dirs.unshift(path.dirname(compilerFile));
    for (const command of new Set(pathCandidates('freak-lsp', dirs))) {
        if (!executable(command)) continue;
        const output = await probe(command, ['--version']);
        if (output === null) {
            log(`Skipping ${command}: the freak-lsp version probe timed out.`);
            continue;
        }
        const version = serverVersion(output);
        // Older standalone builds identify themselves only during LSP startup.
        // Keep accepting them for users who already installed one separately.
        if (!version) log(`Trying ${command} without a release version. Use the bundled server for version checks.`);
        if (!version || accepts(command, version)) yield { command, args: [] };
    }
}

// hangar is its own command, installed next to freak. Prefer the one beside the
// configured compiler; otherwise let PATH decide. VS Code itself expands
// ${workspaceFolder} and resolves relative paths against the task's directory,
// so the lookup has to do the same to find the compiler it would have run.
function hangarPath(compiler, cwd, workspaceFolder = cwd) {
    if (path.basename(compiler) === compiler) return 'hangar';
    const expanded = compiler.replaceAll('${workspaceFolder}', () => workspaceFolder);
    return pathCandidates('hangar', [path.dirname(path.resolve(cwd, expanded))]).find(executable) || 'hangar';
}

module.exports = { hangarPath, nativeServers };
