/**
 * Flow -> strict TypeScript converter based on Hermes AST (the same parser
 * facebook/react uses). Unlike type-stripping codemods, this converts Flow
 * type annotations into equivalent TypeScript type nodes, so the output keeps
 * full type information and contains no `any`.
 */

import { parse } from "hermes-parser";
import generatorPkg from "@babel/generator";
const generate = generatorPkg.default ?? generatorPkg;
import * as t from "@babel/types";

const IGNORE_KEYS = new Set(["loc", "range", "start", "end", "tokens", "extra", "leadingComments", "trailingComments", "innerComments", "comments"]);

function kw(name) {
  return { type: name };
}

function tsUnknown() {
  return kw("TSUnknownKeyword");
}

function wrapType(node) {
  if (!node) return null;
  if (node.type === "TSTypeAnnotation") return node;
  return { type: "TSTypeAnnotation", typeAnnotation: node };
}

function flowTypeToTs(node) {
  if (!node) return tsUnknown();
  switch (node.type) {
    case "TypeAnnotation":
      return flowTypeToTs(node.typeAnnotation);
    case "AnyTypeAnnotation":
    case "MixedTypeAnnotation":
    case "ExistsTypeAnnotation":
      return tsUnknown();
    case "EmptyTypeAnnotation":
      return kw("TSNeverKeyword");
    case "VoidTypeAnnotation":
      return kw("TSVoidKeyword");
    case "NullLiteralTypeAnnotation":
      return kw("TSNullKeyword");
    case "UndefinedTypeAnnotation":
      return kw("TSUndefinedKeyword");
    case "NumberTypeAnnotation":
      return kw("TSNumberKeyword");
    case "StringTypeAnnotation":
      return kw("TSStringKeyword");
    case "BooleanTypeAnnotation":
      return kw("TSBooleanKeyword");
    case "SymbolTypeAnnotation":
      return kw("TSSymbolKeyword");
    case "BigIntTypeAnnotation":
      return kw("TSBigIntKeyword");
    case "ThisTypeAnnotation":
      return kw("TSThisType");
    case "StringLiteralTypeAnnotation":
    case "NumberLiteralTypeAnnotation":
    case "BooleanLiteralTypeAnnotation":
    case "BigIntLiteralTypeAnnotation": {
      const literalType = node.type === "StringLiteralTypeAnnotation" ? "StringLiteral"
        : node.type === "NumberLiteralTypeAnnotation" ? "NumericLiteral"
        : node.type === "BooleanLiteralTypeAnnotation" ? "BooleanLiteral"
        : "BigIntLiteral";
      return { type: "TSLiteralType", literal: { type: literalType, value: node.value, raw: node.raw } };
    }
    case "GenericTypeAnnotation": {
      const name = qualifiedName(node.id);
      if (name === "$FlowFixMe" || name === "$ExpectError" || name === "Object" || name === "Function") {
        return tsUnknown();
      }
      const typeArgs = node.typeParameters?.params ?? [];
      const tsRef = (typeName, params) => ({
        type: "TSTypeReference",
        typeName: { type: "Identifier", name: typeName },
        typeParameters: params.length ? { type: "TSTypeParameterInstantiation", params } : null,
      });
      if (name === "$ReadOnly" && typeArgs[0]) return tsRef("Readonly", [flowTypeToTs(typeArgs[0])]);
      if (name === "$Exact" && typeArgs[0]) return flowTypeToTs(typeArgs[0]);
      if (name === "$Shape" && typeArgs[0]) return tsRef("Partial", [flowTypeToTs(typeArgs[0])]);
      if (name === "$NonMaybeType" && typeArgs[0]) return tsRef("NonNullable", [flowTypeToTs(typeArgs[0])]);
      if (name === "$Keys" && typeArgs[0]) {
        return { type: "TSTypeOperator", operator: "keyof", typeAnnotation: flowTypeToTs(typeArgs[0]) };
      }
      if (name === "$Values" && typeArgs[0]) {
        const inner = flowTypeToTs(typeArgs[0]);
        return { type: "TSIndexedAccessType", objectType: inner, indexType: { type: "TSTypeOperator", operator: "keyof", typeAnnotation: inner } };
      }
      if (name === "$PropertyType" && typeArgs[0] && typeArgs[1]) {
        return { type: "TSIndexedAccessType", objectType: flowTypeToTs(typeArgs[0]), indexType: flowTypeToTs(typeArgs[1]) };
      }
      if (name === "$ElementType" && typeArgs[0] && typeArgs[1]) {
        return { type: "TSIndexedAccessType", objectType: flowTypeToTs(typeArgs[0]), indexType: flowTypeToTs(typeArgs[1]) };
      }
      if (name === "$ReadOnlyArray") {
        return tsRef("ReadonlyArray", typeArgs.map(flowTypeToTs));
      }
      if (name === "Iterable") {
        const inner = typeArgs[0] ? flowTypeToTs(typeArgs[0]) : tsUnknown();
        return { type: "TSArrayType", elementType: inner };
      }
      const typeName = convertNode(node.id);
      const typeParameters = node.typeParameters ? convertNode(node.typeParameters) : null;
      return { type: "TSTypeReference", typeName, typeParameters };
    }
    case "QualifiedTypeIdentifier":
      return { type: "TSQualifiedName", left: convertNode(node.qualification), right: convertNode(node.id) };
    case "NullableTypeAnnotation": {
      const inner = flowTypeToTs(node.typeAnnotation);
      return { type: "TSUnionType", types: [inner, kw("TSNullKeyword"), kw("TSUndefinedKeyword")] };
    }
    case "UnionTypeAnnotation":
      return { type: "TSUnionType", types: node.types.map(flowTypeToTs) };
    case "IntersectionTypeAnnotation":
      return { type: "TSIntersectionType", types: node.types.map(flowTypeToTs) };
    case "ArrayTypeAnnotation":
      return { type: "TSArrayType", elementType: flowTypeToTs(node.elementType) };
    case "TupleTypeAnnotation":
      return { type: "TSTupleType", elementTypes: node.types.map(flowTypeToTs) };
    case "ObjectTypeAnnotation": {
      const spreads = [];
      const members = [];
      for (const prop of node.properties ?? []) {
        // Flow `{...A, ...B, x: T}` is an intersection `A & B & {x: T}`.
        // Dropping spreads emptied types like `FiberRoot` to `{}`.
        if (prop.type === "ObjectTypeSpreadProperty") {
          spreads.push(flowTypeToTs(prop.argument));
          continue;
        }
        members.push(flowTypeToTs(prop));
      }
      for (const indexer of node.indexers ?? []) {
        members.push(flowTypeToTs(indexer));
      }
      for (const call of node.callProperties ?? []) {
        const fn = flowTypeToTs(call.value);
        members.push({ type: "TSCallSignatureDeclaration", parameters: fn.parameters, typeAnnotation: wrapType(fn.typeAnnotation), typeParameters: fn.typeParameters });
      }
      const literal = { type: "TSTypeLiteral", members };
      if (spreads.length === 0) return literal;
      return { type: "TSIntersectionType", types: members.length ? [...spreads, literal] : spreads };
    }
    case "ObjectTypeProperty": {
      const key = convertNode(node.key);
      const method = Boolean(node.method);
      const readonly = node.variance?.kind === "plus";
      const value = flowTypeToTs(node.value);
      if (method && value.type === "TSFunctionType") {
        return {
          type: "TSMethodSignature",
          key,
          computed: Boolean(node.computed),
          optional: Boolean(node.optional),
          typeParameters: value.typeParameters,
          parameters: value.parameters,
          typeAnnotation: value.typeAnnotation,
        };
      }
      return {
        type: "TSPropertySignature",
        key,
        computed: Boolean(node.computed),
        optional: Boolean(node.optional),
        readonly,
        typeAnnotation: wrapType(value),
      };
    }
    case "ObjectTypeIndexer": {
      const param = convertNode(node.id ?? { type: "Identifier", name: "key" });
      param.typeAnnotation = wrapType(flowTypeToTs(node.key ?? { type: "StringTypeAnnotation" }));
      return { type: "TSIndexSignature", parameters: [param], typeAnnotation: wrapType(flowTypeToTs(node.value)) };
    }
    case "FunctionTypeAnnotation": {
      const parameters = (node.params ?? []).map((p, idx) => {
        const name = p.name ? convertNode(p.name) : { type: "Identifier", name: `arg${idx}` };
        name.optional = Boolean(p.optional);
        name.typeAnnotation = wrapType(flowTypeToTs(p.typeAnnotation));
        return name;
      });
      if (node.rest) {
        const name = node.rest.name ? convertNode(node.rest.name) : { type: "Identifier", name: "args" };
        name.typeAnnotation = wrapType({ type: "TSArrayType", elementType: flowTypeToTs(node.rest.typeAnnotation) });
        parameters.push({ type: "RestElement", argument: name });
      }
      return {
        type: "TSFunctionType",
        parameters,
        typeAnnotation: wrapType(flowTypeToTs(node.returnType)),
        typeParameters: node.typeParameters ? convertNode(node.typeParameters) : null,
      };
    }
    case "TypeofTypeAnnotation":
      return { type: "TSTypeQuery", exprName: convertNode(node.argument.id ?? node.argument) };
    case "TypeParameterDeclaration":
      return { type: "TSTypeParameterDeclaration", params: (node.params ?? []).map(flowTypeToTs) };
    case "TypeParameterInstantiation":
      return { type: "TSTypeParameterInstantiation", params: (node.params ?? []).map(flowTypeToTs) };
    case "TypeParameter": {
      const out = { type: "TSTypeParameter", name: node.name };
      if (node.bound) out.constraint = flowTypeToTs(node.bound);
      if (node.default) out.default = flowTypeToTs(node.default);
      return out;
    }
    case "TypeCastExpression":
      return { type: "TSAsExpression", expression: convertNode(node.expression), typeAnnotation: flowTypeToTs(node.typeAnnotation) };
    case "InterfaceDeclaration": {
      const body = flowTypeToTs(node.body);
      return {
        type: "TSInterfaceDeclaration",
        id: convertNode(node.id),
        typeParameters: node.typeParameters ? flowTypeToTs(node.typeParameters) : null,
        extends: (node.extends ?? []).map((e) => ({
          type: "TSExpressionWithTypeArguments",
          expression: convertNode(e.id),
          typeParameters: e.typeParameters ? flowTypeToTs(e.typeParameters) : null,
        })),
        body: { type: "TSInterfaceBody", body: body.members },
      };
    }
    case "DeclareFunction": {
      // Hermes keeps the signature in `id.typeAnnotation`, not on the node.
      const fn = node.id?.typeAnnotation?.typeAnnotation;
      const params = (fn?.params ?? node.params ?? []).map((p, idx) => {
        const name = p.name ? convertNode(p.name) : { type: "Identifier", name: `arg${idx}` };
        name.optional = Boolean(p.optional);
        name.typeAnnotation = wrapType(flowTypeToTs(p.typeAnnotation));
        return name;
      });
      if (fn?.rest) {
        const name = fn.rest.name ? convertNode(fn.rest.name) : { type: "Identifier", name: "args" };
        name.typeAnnotation = wrapType({ type: "TSArrayType", elementType: flowTypeToTs(fn.rest.typeAnnotation) });
        params.push({ type: "RestElement", argument: name });
      }
      const returnType = fn?.returnType ?? node.returnType;
      const typeParams = fn?.typeParameters ?? node.typeParameters;
      return {
        type: "TSDeclareFunction",
        declare: true,
        id: { type: "Identifier", name: node.id.name },
        params,
        returnType: returnType ? wrapType(flowTypeToTs(returnType)) : null,
        typeParameters: typeParams ? flowTypeToTs(typeParams) : null,
      };
    }
    case "DeclareVariable":
      return {
        type: "VariableDeclaration",
        declare: true,
        kind: "var",
        declarations: [{ type: "VariableDeclarator", id: convertNode(node.id), init: null }],
      };
    case "DeclareClass": {
      return {
        type: "TSInterfaceDeclaration",
        declare: true,
        id: convertNode(node.id),
        typeParameters: node.typeParameters ? flowTypeToTs(node.typeParameters) : null,
        extends: [],
        body: { type: "TSInterfaceBody", body: (node.body?.properties ?? []).map(flowTypeToTs) },
      };
    }
    case "DeclareModule":
      return {
        type: "TSModuleDeclaration",
        declare: true,
        id: convertNode(node.id),
        body: { type: "TSModuleBlock", body: (node.body?.body ?? []).map(convertNode).filter(Boolean) },
      };
    case "DeclareExportDeclaration":
      return convertNode(node.declaration);
    case "Variance":
      return null;
    case "TypeAlias":
    case "OpaqueType": {
      const right = node.right ? flowTypeToTs(node.right) : node.impltype ? flowTypeToTs(node.impltype) : tsUnknown();
      return {
        type: "TSTypeAliasDeclaration",
        id: convertNode(node.id),
        typeParameters: node.typeParameters ? flowTypeToTs(node.typeParameters) : null,
        typeAnnotation: right,
      };
    }
    default:
      return tsUnknown();
  }
}

function qualifiedName(node) {
  if (!node) return "";
  if (node.type === "Identifier") return node.name;
  if (node.type === "QualifiedTypeIdentifier") return `${qualifiedName(node.qualification)}.${node.id.name}`;
  return "";
}

/** Transform a Hermes/Flow AST node into a Babel TypeScript AST node. */
function convertNode(node) {
  if (node === null || node === undefined) return null;
  if (Array.isArray(node)) return node.map(convertNode).filter((n) => n !== null && n !== undefined);
  if (typeof node !== "object" || !node.type) return node;

  switch (node.type) {
    case "TypeAnnotation":
    case "GenericTypeAnnotation":
    case "QualifiedTypeIdentifier":
    case "NullableTypeAnnotation":
    case "UnionTypeAnnotation":
    case "IntersectionTypeAnnotation":
    case "ArrayTypeAnnotation":
    case "TupleTypeAnnotation":
    case "ObjectTypeAnnotation":
    case "ObjectTypeProperty":
    case "ObjectTypeIndexer":
    case "ObjectTypeCallProperty":
    case "ObjectTypeSpreadProperty":
    case "FunctionTypeAnnotation":
    case "FunctionTypeParam":
    case "TypeofTypeAnnotation":
    case "TypeParameterDeclaration":
    case "TypeParameterInstantiation":
    case "TypeParameter":
    case "TypeCastExpression":
      return flowTypeToTs(node);
    case "Variance":
      return null;
    case "InterfaceDeclaration":
    case "DeclareFunction":
    case "DeclareVariable":
    case "DeclareClass":
    case "DeclareModule":
    case "DeclareExportDeclaration":
    case "TypeAlias":
    case "OpaqueType":
      return flowTypeToTs(node);
    case "File":
      return { type: "File", program: convertNode(node.program), comments: node.comments ?? [] };
    case "Program": {
      const out = { type: "Program", sourceType: "module", body: [], directives: [] };
      for (const stmt of node.body ?? []) {
        const converted = convertNode(stmt);
        if (!converted) continue;
        if (converted.type === "ExpressionStatement" && converted.directive) {
          out.directives.push({ type: "Directive", value: converted.expression });
        } else {
          out.body.push(converted);
        }
      }
      return out;
    }
    case "Directive":
      return node;
    case "FunctionDeclaration":
    case "FunctionExpression":
    case "ArrowFunctionExpression":
    case "ClassMethod":
    case "ObjectMethod": {
      const out = { ...node };
      if (node.returnType) out.returnType = wrapType(flowTypeToTs(node.returnType));
      if (node.typeParameters) out.typeParameters = flowTypeToTs(node.typeParameters);
      if (node.params) out.params = convertNode(node.params);
      out.body = convertNode(node.body);
      return out;
    }
    case "ClassDeclaration":
    case "ClassExpression": {
      const out = { ...node };
      if (node.typeParameters) out.typeParameters = flowTypeToTs(node.typeParameters);
      if (node.superTypeParameters) out.superTypeParameters = flowTypeToTs(node.superTypeParameters);
      if (node.implements) out.implements = node.implements.map((i) => ({
        type: "TSClassImplements", expression: convertNode(i.id), typeParameters: i.typeParameters ? flowTypeToTs(i.typeParameters) : null,
      }));
      out.body = convertNode(node.body);
      return out;
    }
    case "Identifier":
    case "ObjectPattern":
    case "ArrayPattern":
    case "AssignmentPattern":
    case "RestElement": {
      const out = { ...node };
      if (node.typeAnnotation) out.typeAnnotation = wrapType(flowTypeToTs(node.typeAnnotation));
      if (node.argument) out.argument = convertNode(node.argument);
      if (node.left) out.left = convertNode(node.left);
      if (node.right) out.right = convertNode(node.right);
      if (node.properties) out.properties = convertNode(node.properties);
      if (node.elements) out.elements = convertNode(node.elements);
      return out;
    }
    case "ExportNamedDeclaration": {
      const out = { ...node };
      out.declaration = convertNode(node.declaration);
      out.specifiers = convertNode(node.specifiers);
      out.source = convertNode(node.source);
      return out;
    }
    case "ExportDefaultDeclaration":
      return { ...node, declaration: convertNode(node.declaration) };
    case "ExportAllDeclaration":
      return { ...node, source: convertNode(node.source), exportKind: "value" };
    case "ImportDeclaration":
      return { ...node, specifiers: convertNode(node.specifiers), source: convertNode(node.source), importKind: "value" };
    case "ImportSpecifier":
      return { ...node, imported: convertNode(node.imported), local: convertNode(node.local), importKind: "value" };
    case "TSTypeAnnotation":
      return { ...node, typeAnnotation: flowTypeToTs(node.typeAnnotation) };
    default: {
      const out = { ...node };
      for (const key of Object.keys(node)) {
        if (IGNORE_KEYS.has(key)) continue;
        out[key] = convertNode(node[key]);
      }
      return out;
    }
  }
}

function isDevIdentifier(node) {
  return node && node.type === "Identifier" && node.name === "__DEV__";
}

/** True when a condition is known to hold only in development builds. */
function isDevOnly(node) {
  if (!node) return false;
  if (isDevIdentifier(node)) return true;
  if (node.type === "UnaryExpression" && node.operator === "!") return isProdOnly(node.argument);
  if (node.type === "LogicalExpression" && node.operator === "&&") {
    return isDevOnly(node.left) || isDevOnly(node.right);
  }
  if (node.type === "LogicalExpression" && node.operator === "||") {
    return isDevOnly(node.left) && isDevOnly(node.right);
  }
  return false;
}

/** True when a condition is known to hold only in production builds. */
function isProdOnly(node) {
  if (!node) return false;
  if (node.type === "UnaryExpression" && node.operator === "!") return isDevOnly(node.argument);
  if (node.type === "LogicalExpression" && node.operator === "||") {
    return isProdOnly(node.left) || isProdOnly(node.right);
  }
  return false;
}

/**
 * Remove all `__DEV__` guarded statements and expressions. Production builds
 * of React eliminate these branches at bundle time; doing it during conversion
 * removes dev-only diagnostics and their dynamic types from scriptc's input.
 */
function stripDev(node) {
  if (!node || typeof node !== "object") return node;
  if (Array.isArray(node)) {
    const out = [];
    for (const item of node) {
      if (item && item.type === "IfStatement" && isDevOnly(item.test)) {
        if (item.alternate) out.push(stripDev(item.alternate));
        continue;
      }
      if (item && item.type === "IfStatement" && isProdOnly(item.test)) {
        out.push(stripDev(item.consequent));
        continue;
      }
      if (item && item.type === "ExpressionStatement" && item.expression?.type === "LogicalExpression" && isDevOnly(item.expression.left)) {
        continue;
      }
      const cleaned = stripDev(item);
      if (cleaned) out.push(cleaned);
    }
    return out;
  }
  if (node.type === "IfStatement") {
    if (isDevOnly(node.test)) return node.alternate ? stripDev(node.alternate) : null;
    if (isProdOnly(node.test)) return stripDev(node.consequent);
    node.test = stripDev(node.test);
    node.consequent = stripDev(node.consequent);
    node.alternate = stripDev(node.alternate);
    return node;
  }
  if (node.type === "ConditionalExpression") {
    if (isDevOnly(node.test)) return stripDev(node.alternate);
    if (isProdOnly(node.test)) return stripDev(node.consequent);
  }
  if (node.type === "LogicalExpression" && isDevOnly(node.left)) {
    // `__DEV__ && expr` is always false in production.
    return { type: "BooleanLiteral", value: false };
  }
  if (isDevIdentifier(node)) return { type: "BooleanLiteral", value: false };
  for (const key of Object.keys(node)) {
    if (IGNORE_KEYS.has(key)) continue;
    node[key] = stripDev(node[key]);
  }
  return node;
}

/** Convert Flow source text into strict TypeScript source text. */
export function convertFlowToTs(source, filename = "<input>") {
  const ast = parse(source, { flow: "all", babel: true });
  const tsAst = stripDev(convertNode(ast));
  const output = generate(tsAst, {
    comments: true,
    compact: false,
    retainLines: false,
    jsescOption: { minimal: true },
  }, source).code;
  // Strip Flow pragmas and type-suppression comments; they are TS errors/noise.
  return output
    .replace(/^\s*\/\*\s*@flow.*?\*\/\s*$/gm, "")
    .replace(/^\s*\/\/\s*@flow.*$/gm, "")
    .replace(/^\s*\/\*\s*\$FlowFixMe.*?\*\/\s*$/gm, "")
    .replace(/^\s*\/\/\s*\$FlowFixMe.*$/gm, "")
    .trimStart();
}
