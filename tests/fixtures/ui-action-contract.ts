import { readFileSync } from 'node:fs';
import ts from 'typescript';

/** Inventory the actual dispatcher rather than maintaining a second list of commands. */
export function uiActionContract() {
  const source = readFileSync(new URL('../../src/ui/hud.ts', import.meta.url), 'utf8');
  const ast = ts.createSourceFile('hud.ts', source, ts.ScriptTarget.Latest, true);
  const handled = new Set<string>();
  const emitted = new Set<string>();
  const panels = new Set<string>();
  const add = (prefix: string) => {
    const verb = prefix.split(':')[0];
    if (/^[a-z][a-z0-9-]*$/.test(verb)) emitted.add(verb);
  };
  const visit = (node: ts.Node) => {
    if (
      ts.isTypeAliasDeclaration(node) &&
      node.name.text === 'Panel' &&
      ts.isUnionTypeNode(node.type)
    ) {
      for (const member of node.type.types)
        if (ts.isLiteralTypeNode(member) && ts.isStringLiteral(member.literal))
          panels.add(member.literal.text);
    }
    if (ts.isMethodDeclaration(node) && node.name.getText() === 'action') {
      for (const statement of node.body?.statements ?? []) {
        if (!ts.isSwitchStatement(statement)) continue;
        for (const branch of statement.caseBlock.clauses)
          if (ts.isCaseClause(branch) && ts.isStringLiteral(branch.expression))
            handled.add(branch.expression.text);
      }
    }
    if (ts.isCallExpression(node) && ['button', 'armyAction'].includes(node.expression.getText())) {
      const action = node.arguments[0];
      if (action && (ts.isStringLiteral(action) || ts.isNoSubstitutionTemplateLiteral(action)))
        add(action.text);
      else if (action && ts.isTemplateExpression(action)) add(action.head.text);
    }
    if (ts.isTemplateExpression(node) || ts.isNoSubstitutionTemplateLiteral(node)) {
      for (const match of node.getText().matchAll(/data-(?:action|add)="([^"\s]*?)(?:\$\{|"|$)/g))
        add(match[1]);
    }
    ts.forEachChild(node, visit);
  };
  visit(ast);
  // Replay position is a native range input with its own input/change listeners,
  // not a button passed through the delegated action switch.
  return { handled, emitted, panels, inputActions: new Set(['replay-position']) };
}
