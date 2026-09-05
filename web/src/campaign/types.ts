export type GateKind = 'code' | 'choice' | 'build' | 'reflection';

export type CampaignGate = {
  kind: GateKind;
  prompt: string;
  answer: string;
  hint: string;
  options?: string[];
};

export type CampaignNode = {
  id: string;
  title: string;
  number: string;
  summary: string;
  depths: Record<string, string>;
  gate: CampaignGate;
  source: string;
  position: number;
};

export type CampaignChapter = {
  id: string;
  name: string;
  source: string;
  npc: { name: string; role: string; voice: string };
  nodes: CampaignNode[];
  tone: string;
};

export type CampaignData = {
  version: string;
  title: string;
  chapters: CampaignChapter[];
  nodeCount: number;
};

export type CampaignProgress = {
  clearedNodes: string[];
  clearedChapters: string[];
  selectedChapter: string | null;
  selectedNode: string | null;
  capstoneComplete: boolean;
};

export const DEFAULT_CAMPAIGN_PROGRESS: CampaignProgress = {
  clearedNodes: [],
  clearedChapters: [],
  selectedChapter: null,
  selectedNode: null,
  capstoneComplete: false,
};
