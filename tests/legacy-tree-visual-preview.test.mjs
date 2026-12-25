import assert from "node:assert/strict";
import fs from "node:fs";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

const source = fs.readFileSync(new URL("../app/legacy-tree/visual-preview/family-example.ts", import.meta.url), "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const exports = {};
vm.runInNewContext(compiled, { exports });
const people = exports.examplePeople;

test("fictional blended household has five children and no invented shared parents", () => {
  const children = people.filter((person) => person.label === "Child");
  assert.equal(children.length, 5);
  assert.equal(children.filter((person) => person.parents.length === 1 && person.parents[0] === "owner").length, 3);
  assert.equal(children.filter((person) => person.parents.length === 1 && person.parents[0] === "partner").length, 2);
  assert.ok(children.every((person) => person.generation === -1 && person.side === "center"));
});

test("fictional relationships refer to existing people and do not overlap cards", () => {
  const ids = new Set(people.map((person) => person.id));
  assert.equal(ids.size, people.length);
  for (const person of people) {
    for (const parent of person.parents ?? []) assert.ok(ids.has(parent));
    for (const other of people) {
      if (person.id !== other.id && person.generation === other.generation) {
        assert.ok(Math.abs(person.x - other.x) * 0.88 >= 160, `${person.name} overlaps ${other.name}`);
      }
    }
  }
  for (const side of ["left", "right"]) {
    assert.ok(people.some((person) => person.side === side && person.generation === 3));
    assert.ok(people.some((person) => person.side === side && person.label === "Cousin"));
  }
});

test("generation shading is symmetric and increases by five percent per generation", () => {
  for (let generation = 0; generation <= 3; generation++) {
    assert.equal(exports.generationShade(generation), generation * 5);
    assert.equal(exports.generationShade(-generation), generation * 5);
  }
});
