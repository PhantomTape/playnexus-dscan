export interface DScanResult {
  id: string;
  target: string;
  startTime: Date;
  endTime?: Date;
  duration?: number;
  hosts: DScanHost[];
  workers: DScanWorker[];
  status: 'running' | 'completed' | 'stopped' | 'error';
  progress: number;
  error?: string;
}

export interface DScanHost {
  ip: string;
  hostname?: string;
  ports: DScanPort[];
  os?: string;
  timestamp: Date;
}

export interface DScanPort {
  port: number;
  state: 'open' | 'closed' | 'filtered';
  service?: string;
  version?: string;
}

export interface DScanWorker {
  id: string;
  address: string;
  status: 'active' | 'idle' | 'offline';
  tasksCompleted: number;
  lastSeen: Date;
}

export interface DScanOptions {
  target: string;
  ports?: string;
  workers?: string[];
  threads?: number;
  timeout?: number;
  verbose?: boolean;
}

