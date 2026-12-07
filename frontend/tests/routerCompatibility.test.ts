import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { readFileSync } from 'node:fs';
import ts from 'typescript';
import { matchRoutes, type RouteObject } from 'react-router-dom';
import { getSafeReturnPath } from '../src/utils/authRedirect';

// Read the actual JSX routes without starting a browser or importing page/API side effects.
const source = ts.createSourceFile('App.tsx', readFileSync(new URL('../src/App.tsx', import.meta.url), 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
let routesElement: ts.JsxElement | undefined;
function findRoutes(node: ts.Node) {
  if (ts.isJsxElement(node) && node.openingElement.tagName.getText(source) === 'Routes') routesElement = node;
  ts.forEachChild(node, findRoutes);
}
findRoutes(source);
assert.ok(routesElement, 'App must retain its declarative Routes tree');

function readRoute(node: ts.JsxChild): RouteObject | undefined {
  const opening = ts.isJsxElement(node) ? node.openingElement : ts.isJsxSelfClosingElement(node) ? node : undefined;
  if (!opening || opening.tagName.getText(source) !== 'Route') return undefined;
  let path: string | undefined;
  let index = false;
  for (const attribute of opening.attributes.properties) {
    if (!ts.isJsxAttribute(attribute)) continue;
    const name = attribute.name.getText(source);
    if (name === 'path' && attribute.initializer && ts.isStringLiteral(attribute.initializer)) path = attribute.initializer.text;
    if (name === 'index') index = true;
  }
  if (index) return { index: true };
  const children = ts.isJsxElement(node) ? node.children.map(readRoute).filter((route): route is RouteObject => Boolean(route)) : undefined;
  return { path, children };
}
const routes = routesElement.children.map(readRoute).filter((route): route is RouteObject => Boolean(route));

test('public, protected, staff and nested chat routes retain their matching after Router 7 upgrade', () => {
  for (const [url, expected] of [
    ['/services/42', 'services/:packageId'], ['/ktv/tech-canh', 'ktv/:alias'],
    ['/booking/invite?token=example', 'booking/invite'], ['/login?redirect=/booking&packageId=42', 'login'],
    ['/orders/42', 'orders/:id'], ['/orders/42/chat', 'orders/:id/chat'],
    ['/technician/orders/42/chat', 'technician/orders/:id/chat'], ['/technician/invite', 'technician/invite'],
    ['/manager/orders', 'manager/orders'], ['/admin/recovery-requests', 'admin/recovery-requests'],
    ['/not-found', '*'], ['/services/42/unknown', '*'],
  ]) {
    const matches = matchRoutes(routes, url);
    assert.equal(matches?.at(-1)?.route.path, expected, url);
  }
  assert.equal(matchRoutes(routes, '/')?.at(-1)?.route.index, true);
});

const originalWindow = globalThis.window;
before(() => { globalThis.window = { location: { origin: 'https://itsupporter.io.vn' } } as Window & typeof globalThis; });
after(() => {
  if (originalWindow) globalThis.window = originalWindow;
  else Reflect.deleteProperty(globalThis, 'window');
});

test('authentication return paths retain booking parameters without accepting external redirects', () => {
  const params = new URLSearchParams('redirect=/booking&packageId=42&date=2026-12-08&time=10%3A00');
  assert.equal(getSafeReturnPath(params.get('redirect'), params), '/booking?packageId=42&date=2026-12-08&time=10%3A00');
  assert.equal(getSafeReturnPath('/booking?packageId=1#details', new URLSearchParams('redirect=/booking&packageId=2&date=2026-12-09')), '/booking?packageId=1&date=2026-12-09#details');
  for (const target of ['https://attacker.test/', '//attacker.test/', '/\\attacker.test', '/login', '/register', '/orders/\u0000']) assert.equal(getSafeReturnPath(target), null, target);
});
