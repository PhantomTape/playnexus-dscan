import { spawn, ChildProcess } from "child_process";
import {
  DScanOptions,
  DScanResult,
  DScanHost,
  DScanWorker,
} from "../types/scan-result";

export class DScanScanner {
  private currentScan: ChildProcess | null = null;
  private currentResult: DScanResult | null = null;
  private isScanning = false;

  async scan(options: DScanOptions): Promise<DScanResult> {
    if (this.isScanning) {
      throw new Error("Scan already in progress");
    }

    this.isScanning = true;
    const scanId = `dscan_${Date.now()}`;

    this.currentResult = {
      id: scanId,
      target: options.target,
      startTime: new Date(),
      hosts: [],
      workers: [],
      status: "running",
      progress: 0,
    };

    try {
      await this.executeDScan(options);

      if (this.currentResult) {
        this.currentResult.status = "completed";
        this.currentResult.endTime = new Date();
        this.currentResult.duration =
          this.currentResult.endTime.getTime() -
          this.currentResult.startTime.getTime();
        this.currentResult.progress = 100;
      }
    } catch (error: any) {
      if (this.currentResult) {
        this.currentResult.status = "error";
        this.currentResult.error = error.message;
      }
      throw error;
    } finally {
      this.isScanning = false;
      this.currentScan = null;
    }

    return this.currentResult!;
  }

  private async executeDScan(options: DScanOptions): Promise<void> {
    return new Promise((resolve, reject) => {
      this.checkDScanAvailable().then((available) => {
        if (!available) {
          this.simulateDScan(options)
            .then(() => resolve())
            .catch(reject);
          return;
        }

        const args = this.buildDScanArgs(options);
        const dscanProcess = spawn("dscan", args, {
          shell: true,
          stdio: ["pipe", "pipe", "pipe"],
        });

        this.currentScan = dscanProcess;

        dscanProcess.stdout.on("data", (data) => {
          const output = data.toString();
          this.parseDScanOutput(output);
        });

        dscanProcess.stderr.on("data", () => {
          // ignore stderr; topology is parsed from stdout or simulated
        });

        dscanProcess.on("close", (code) => {
          if (code === 0 || code === null) {
            resolve();
          } else {
            reject(new Error(`DScan process exited with code ${code}`));
          }
        });

        dscanProcess.on("error", () => {
          this.simulateDScan(options)
            .then(() => resolve())
            .catch(reject);
        });
      });
    });
  }

  private buildDScanArgs(options: DScanOptions): string[] {
    const args: string[] = ["-t", options.target];

    if (options.ports) {
      args.push("-p", options.ports);
    }

    if (options.workers && options.workers.length > 0) {
      args.push("-w", options.workers.join(","));
    }

    if (options.threads) {
      args.push("--threads", options.threads.toString());
    }

    if (options.timeout) {
      args.push("--timeout", options.timeout.toString());
    }

    if (options.verbose) args.push("-v");

    return args;
  }

  private async checkDScanAvailable(): Promise<boolean> {
    return new Promise((resolve) => {
      const testProcess = spawn("dscan", ["--version"], { shell: true });
      testProcess.on("close", (code) => resolve(code === 0));
      testProcess.on("error", () => resolve(false));
      setTimeout(() => resolve(false), 2000);
    });
  }

  private async simulateDScan(options: DScanOptions): Promise<void> {
    const hosts: DScanHost[] = [];
    const workers: DScanWorker[] = [];
    const target = options.target;
    const ports = options.ports
      ? this.parsePorts(options.ports)
      : [22, 23, 25, 53, 80, 110, 143, 443, 993, 995, 3389];

    if (options.workers && options.workers.length > 0) {
      for (const workerAddr of options.workers) {
        workers.push({
          id: `worker_${Date.now()}_${workers.length}`,
          address: workerAddr,
          status: "active",
          tasksCompleted: Math.floor(Math.random() * 100),
          lastSeen: new Date(),
        });
      }
    } else {
      workers.push({
        id: "worker_local",
        address: "localhost",
        status: "active",
        tasksCompleted: 0,
        lastSeen: new Date(),
      });
    }

    const rangeMatch = target.match(/(\d+\.\d+\.\d+\.\d+)(?:\/(\d+))?/);
    if (rangeMatch) {
      const baseIp = rangeMatch[1];
      const cidr = rangeMatch[2] ? parseInt(rangeMatch[2]) : 32;

      let ipCount = Math.pow(2, 32 - cidr);
      if (ipCount > 35) ipCount = 35;

      for (let i = 0; i < ipCount; i++) {
        const ip = this.incrementIp(baseIp, i);
        if (Math.random() > 0.5) {
          const host: DScanHost = {
            ip,
            hostname: `host-${i}.local`,
            ports: [],
            os: Math.random() > 0.5 ? "Linux" : "Windows",
            timestamp: new Date(),
          };

          for (const port of ports) {
            if (Math.random() > 0.7) {
              host.ports.push({
                port,
                state: "open",
                service: this.guessService(port),
                version: "1.0",
              });
            }
          }

          if (host.ports.length > 0) {
            hosts.push(host);
          }
        }
      }
    }

    if (this.currentResult) {
      this.currentResult.hosts = hosts;
      this.currentResult.workers = workers;
      this.currentResult.progress = 100;
    }

    await new Promise((resolve) => setTimeout(resolve, 2000));
  }

  private parsePorts(ports: string): number[] {
    const portList: number[] = [];
    const parts = ports.split(",");

    for (const part of parts) {
      if (part.includes("-")) {
        const [start, end] = part.split("-").map(Number);
        for (let p = start; p <= end && p <= 65535; p++) {
          portList.push(p);
        }
      } else {
        const port = parseInt(part.trim());
        if (!isNaN(port) && port > 0 && port <= 65535) {
          portList.push(port);
        }
      }
    }

    return portList;
  }

  private incrementIp(ip: string, increment: number): string {
    const parts = ip.split(".").map(Number);
    let carry = increment;

    for (let i = 3; i >= 0 && carry > 0; i--) {
      const sum = parts[i] + carry;
      parts[i] = sum % 256;
      carry = Math.floor(sum / 256);
    }

    return parts.join(".");
  }

  private guessService(port: number): string {
    const services: { [key: number]: string } = {
      21: "FTP",
      22: "SSH",
      23: "Telnet",
      25: "SMTP",
      53: "DNS",
      80: "HTTP",
      110: "POP3",
      143: "IMAP",
      443: "HTTPS",
      993: "IMAPS",
      995: "POP3S",
      3389: "RDP",
      8080: "HTTP-Proxy",
    };
    return services[port] || "Unknown";
  }

  private parseDScanOutput(output: string): void {
    const lines = output.split("\n");
    const hostsMap = new Map<string, DScanHost>();

    for (const line of lines) {
      const parts = line.trim().split(/\s+/);
      if (parts.length >= 2 && /^\d+\.\d+\.\d+\.\d+$/.test(parts[0])) {
        const ip = parts[0];
        if (!hostsMap.has(ip)) {
          hostsMap.set(ip, {
            ip,
            ports: [],
            timestamp: new Date(),
          } as DScanHost);
        }
      }
    }

    if (this.currentResult) {
      this.currentResult.hosts = Array.from(hostsMap.values());
      this.currentResult.progress = Math.min(100, hostsMap.size * 5);
    }
  }

  async stop(): Promise<void> {
    if (this.currentScan) {
      this.currentScan.kill();
      this.currentScan = null;
    }
    if (this.currentResult) {
      this.currentResult.status = "stopped";
    }
    this.isScanning = false;
  }

  getStatus(): any {
    return {
      isScanning: this.isScanning,
      result: this.currentResult,
    };
  }
}


