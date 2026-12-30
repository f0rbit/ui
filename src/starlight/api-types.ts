export type ApiKind = "function" | "type" | "constant" | "component" | "factory" | "namespace" | "schema";

export type ApiEntry = { name: string; kind: ApiKind; signature?: string; description: string };
