const assert = require('node:assert/strict');
const childProcess = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

test('discovers the matching bundled server and preserves standalone fallback', async t => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'freak toolchain '));
    const previousPath = process.env.PATH;
    t.after(() => {
        process.env.PATH = previousPath;
        fs.rmSync(root, { recursive: true, force: true });
    });
    const bin = path.join(root, 'bin');
    const fallbackBin = path.join(root, 'fallback');
    fs.mkdirSync(bin);
    fs.mkdirSync(fallbackBin);
    const suffix = process.platform === 'win32' ? '.exe' : '';
    const compiler = path.join(bin, `freak${suffix}`);
    const obsolete = path.join(bin, `freak-lsp${suffix}`);
    const standalone = path.join(fallbackBin, `freak-lsp${suffix}`);
    for (const file of [compiler, obsolete, standalone]) fs.writeFileSync(file, '', { mode: 0o700 });
    process.env.PATH = [bin, fallbackBin].join(path.delimiter);

    let bundledOutput = 'freak-lsp 0.16.0\n';
    let standaloneOutput = '';
    let standaloneTimeout = false;
    const logs = [];
    t.mock.method(childProcess, 'execFile', (command, args, options, reply) => {
        let output = '';
        if (command === compiler && args[0] === 'version') output = 'freak 0.16.0-dev+abc123 (Afterburner)\n';
        if (command === compiler && args[0] === 'lsp') output = bundledOutput;
        if (command === obsolete) output = 'freak-lsp 0.15.2\n';
        if (command === standalone) output = standaloneOutput;
        const error = command === standalone && standaloneTimeout ? { killed: true } : null;
        return { stdin: { end: () => queueMicrotask(() => reply(error, output)) } };
    });
    const { nativeServers } = require('../vscode/freak-lang/toolchain');
    const collect = () => Array.fromAsync(nativeServers('freak', line => logs.push(line)));

    assert.deepEqual(await collect(), [
        { command: compiler, args: ['lsp'] },
        { command: standalone, args: [] },
    ]);
    assert(logs.some(line => line.includes('does not match FREAK 0.16.0')));
    assert(logs.some(line => line.includes('without a release version')));

    bundledOutput = 'Unknown command lsp\n';
    assert.deepEqual(await collect(), [{ command: standalone, args: [] }]);

    bundledOutput = 'freak-lsp 0.17.0\n';
    standaloneOutput = 'freak-lsp 0.15.2\n';
    assert.deepEqual(await collect(), []);

    standaloneTimeout = true;
    assert.deepEqual(await collect(), []);
    assert(logs.some(line => line.includes('version probe timed out')));
});

test('runs the hangar installed next to the configured compiler', t => {
    const { hangarPath } = require('../vscode/freak-lang/toolchain');
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'freak hangar '));
    t.after(() => fs.rmSync(root, { recursive: true, force: true }));
    const suffix = process.platform === 'win32' ? '.exe' : '';
    const compiler = path.join(root, `freak${suffix}`);
    assert.equal(hangarPath('freak', root), 'hangar');
    assert.equal(hangarPath(compiler, os.tmpdir()), 'hangar');
    const hangar = path.join(root, `hangar${suffix}`);
    fs.writeFileSync(hangar, '', { mode: 0o700 });
    assert.equal(hangarPath(compiler, os.tmpdir()), hangar);
    // Relative paths start at the task's directory, not the extension host's.
    assert.equal(hangarPath(`./freak${suffix}`, root), hangar);
    const project = path.join(root, 'project');
    assert.equal(hangarPath(`../freak${suffix}`, project), hangar);
    assert.equal(hangarPath('${workspaceFolder}/freak', project, root), hangar);
});
