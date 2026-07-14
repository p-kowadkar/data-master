export type NodeType =
  | 'foundation'
  | 'representation'
  | 'mechanism'
  | 'structure'
  | 'architecture';

export interface Artifact {
  id: string;
  title: string;
  authors: string;
  year?: number;
  recent?: boolean;
  kind: 'paper' | 'book' | 'video' | 'interactive';
}

export interface Road {
  to: string;
  direction: 'prerequisite' | 'unlock';
  inSlice: boolean;
}

export interface Spell {
  mode: 'curated' | 'template';
  curatedText?: string;
  templateId?: string;
  version: string;
}

export interface Gate {
  id: string;
  type: 'code-fill' | 'shape-predict' | 'debug';
  runtime: 'pyodide' | 'none';
}

export interface Concept {
  id: string;
  nodeRef: string;
  name: string;
  type: NodeType;
  territory: string;
  parent?: string;
  summary: string;
  source: { file: string; anchor: string };
  depths: string[];
  roads: Road[];
  artifacts: Artifact[];
  oracleScope: string;
  spell: Spell;
  gate?: Gate;
  map: { landmark: NodeType; region: string };
}

export interface ConceptsFile {
  version: string;
  route: string;
  concepts: Concept[];
}
