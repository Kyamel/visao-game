import fs from 'node:fs/promises';
import path from 'node:path';
import process from 'node:process';
import readline from 'node:readline/promises';

const projectRoot = process.cwd();
const registryPath = path.join(projectRoot, 'packages/visao-engine/src/registry.ts');
const currentPath = path.join(projectRoot, 'packages/visao-engine/src/current.ts');
const currentConstantsPath = path.join(
	projectRoot,
	'packages/visao-engine/src/current-constants.ts'
);

function parseRegisteredVersions(registrySource) {
	const importMatches = [
		...registrySource.matchAll(/import\s+\{\s*(\w+)\s*\}\s+from\s+'\.\/(v-[^']+)';/g)
	];
	const importMap = new Map(importMatches.map((match) => [match[1], match[2].slice(2)]));

	const registeredMatch = registrySource.match(
		/const\s+registeredEngines\s*=\s*\[([^[\]]*)\]\s+as\s+const;/
	);
	if (!registeredMatch) {
		throw new Error('Could not find `registeredEngines` in packages/visao-engine/src/registry.ts');
	}

	return registeredMatch[1]
		.split(',')
		.map((entry) => entry.trim())
		.filter(Boolean)
		.map((entry) => {
			const definitionName = entry.match(/^eraseEngineCheckpointType\((\w+)\)$/)?.[1] ?? entry;
			const version = importMap.get(definitionName);
			if (!version) {
				throw new Error(`Registered engine "${definitionName}" is missing an import mapping`);
			}

			return version;
		});
}

function parseCurrentVersion(currentSource) {
	const match = currentSource.match(/CURRENT_ENGINE_VERSION\s*=\s*'([^']+)'/);
	if (!match) {
		throw new Error(
			'Could not find `CURRENT_ENGINE_VERSION` in packages/visao-engine/src/current.ts'
		);
	}

	return match[1];
}

function updateCurrentVersion(currentSource, nextVersion) {
	return currentSource.replace(/(CURRENT_ENGINE_VERSION\s*=\s*')([^']+)(')/, `$1${nextVersion}$3`);
}

function updateCurrentConstants(nextVersion) {
	return `// Deploy-time constants surface for the currently shipped engine version.\n// This file is updated by \`pnpm run engine:use -- <version>\`.\n\nexport * from './v-${nextVersion}/constants';\n`;
}

function printVersions(versions, currentVersion) {
	console.log('Registered engine versions:\n');

	for (const [index, version] of versions.entries()) {
		const marker = version === currentVersion ? ' (current)' : '';
		console.log(`${index + 1}. ${version}${marker}`);
	}
}

async function promptForVersion(versions, currentVersion) {
	const rl = readline.createInterface({
		input: process.stdin,
		output: process.stdout
	});

	try {
		printVersions(versions, currentVersion);
		const answer = await rl.question('\nSelect the engine version number to ship: ');
		const selectedIndex = Number.parseInt(answer, 10);

		if (!Number.isInteger(selectedIndex) || selectedIndex < 1 || selectedIndex > versions.length) {
			throw new Error(`Invalid selection "${answer}"`);
		}

		return versions[selectedIndex - 1];
	} finally {
		rl.close();
	}
}

async function main() {
	const [arg] = process.argv.slice(2);
	const [registrySource, currentSource] = await Promise.all([
		fs.readFile(registryPath, 'utf8'),
		fs.readFile(currentPath, 'utf8')
	]);

	const versions = parseRegisteredVersions(registrySource);
	const currentVersion = parseCurrentVersion(currentSource);

	if (arg === '--list') {
		printVersions(versions, currentVersion);
		return;
	}

	let nextVersion = arg;

	if (!nextVersion) {
		if (!process.stdin.isTTY) {
			throw new Error('Missing version argument. Use `pnpm run engine:list` or pass a version.');
		}

		nextVersion = await promptForVersion(versions, currentVersion);
	}

	if (!versions.includes(nextVersion)) {
		throw new Error(
			`Engine version "${nextVersion}" is not registered. Available: ${versions.join(', ')}`
		);
	}

	if (nextVersion === currentVersion) {
		console.log(`Engine version already set to ${currentVersion}`);
		return;
	}

	const nextSource = updateCurrentVersion(currentSource, nextVersion);
	const nextConstantsSource = updateCurrentConstants(nextVersion);
	await Promise.all([
		fs.writeFile(currentPath, nextSource, 'utf8'),
		fs.writeFile(currentConstantsPath, nextConstantsSource, 'utf8')
	]);

	console.log(`Updated CURRENT_ENGINE_VERSION: ${currentVersion} -> ${nextVersion}`);
	console.log(`Updated current engine constants surface to v-${nextVersion}`);
}

main().catch((error) => {
	console.error(error instanceof Error ? error.message : String(error));
	process.exitCode = 1;
});
