// Exercise the actual package scripts without putting invalid TypeScript in the project or requiring Bun for npm test.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const cwd = mkdtempSync(join(tmpdir(), "lint-policy-"));

function run(script: "lint" | "lint:fix", expectedStatus: number): string {
	const result = spawnSync(process.execPath, ["run", script], { cwd, encoding: "utf8" });
	if (result.error) {
		throw result.error;
	}
	const output = result.stdout + result.stderr;
	assert.equal(result.status, expectedStatus, output);
	return output;
}

try {
	for (const file of ["package.json", ".oxlintrc.json", ".oxfmtrc.json"]) {
		copyFileSync(file, join(cwd, file));
	}
	for (const dir of ["src/nested", "src/dist", "test/node_modules"]) {
		mkdirSync(join(cwd, dir), { recursive: true });
	}
	writeFileSync(join(cwd, "tsconfig.json"), '{"compilerOptions":{"strict":true,"target":"ES2022"}}');
	for (const file of ["src/dist/out.ts", "test/node_modules/out.ts", "src/out.js"]) {
		writeFileSync(join(cwd, file), "debugger");
	}

	// All four explicit exceptions from the old policy should still pass.
	const source = join(cwd, "src/nested/input.ts");
	const test = join(cwd, "test/input.test.ts");
	const config = join(cwd, "vitest.config.ts");
	writeFileSync(
		source,
		String.raw`import { join } from "path";

export interface Empty {}
export const pattern = /\x01/;
export const path = (part?: string) => join("dir", part!);
`,
	);
	writeFileSync(test, "export const empty = (value: unknown) => value == null;\n");
	writeFileSync(config, "export const enabled = true;\n");
	run("lint", 0);

	const violations = {
		"no-unused-vars": 'import { unused } from "unused";',
		"consistent-type-imports": 'import { Shape } from "shape";\nexport type Copy = Shape;',
		"prefer-const": "export let value = 1;",
		"no-explicit-any": "export type Unsafe = any;",
		"no-var": "export var mutable = 1;",
		eqeqeq: "export const loose = value == 1;",
		"no-self-compare": "export const same = value === value;",
		"no-restricted-syntax": "export const assigned = (mutable = 2) + 3;",
		"no-fallthrough": "switch (value) { case 1: mutable++; default: mutable--; }",
		"no-floating-promises": "Promise.resolve(1);",
		"ban-ts-comment": '// @ts-expect-error: described\nexport const n: number = "bad";',
	};
	writeFileSync(source, Object.values(violations).join("\n"));
	writeFileSync(test, `import { it } from "vitest";\nit.only("focused", () => {});\nit.skip("skipped", () => {});\n`);
	writeFileSync(config, "debugger;\n");
	const output = run("lint", 1);
	for (const rule of [...Object.keys(violations), "no-focused-tests", "no-disabled-tests", "no-debugger"]) {
		assert.ok(output.includes(`(${rule})`), `Missing ${rule}:\n${output}`);
	}

	const body = `export function read(name: string) {
  return readFileSync(join("some-directory", "another-directory", "a-long-subdirectory", name), "utf8");
}
`;
	writeFileSync(source, `import { join } from "path";\nimport { readFileSync } from "fs";\n\n${body}`);
	writeFileSync(test, "export const test = true;\n");
	writeFileSync(config, "export const enabled = true;\n");
	assert.match(run("lint", 1), /src\/nested\/input\.ts/);
	writeFileSync(config, "export let enabled = true;\n");
	run("lint:fix", 0);
	assert.equal(
		readFileSync(source, "utf8"),
		`import { readFileSync } from "fs";\nimport { join } from "path";\n\n${body.replace("  return", "\treturn")}`,
	);
	assert.equal(readFileSync(config, "utf8"), "export const enabled = true;\n");
	run("lint", 0);

	const malformed = "export const broken = ;\n";
	writeFileSync(source, malformed);
	run("lint:fix", 1);
	assert.equal(readFileSync(source, "utf8"), malformed);
} finally {
	rmSync(cwd, { recursive: true, force: true });
}
