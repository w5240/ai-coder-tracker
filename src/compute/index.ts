import * as fs from "fs";
import * as path from "path";
import * as http from "http";
import * as https from "https";
import * as vscode from "vscode";
import { store, FileInfo, ChangedFileInfo } from "../store";
import {
  calculateEditDistance,
  calculateDiffSimilarity,
  calculateJaccardSimilarity,
  calculateCosineSimilarity,
} from "./utils/similarity";
// import {
//   calculateSimHashSimilarity,
//   calculateMinHashSimilarity,
//   calculateHybridSimilarity,
//   compareEditedText,
//   compareAIGeneratedCode,
//   batchCalculateSimilarity,
// } from "./utils/large-text-similarity";


export interface SimilarityResult {
  editDistance?: number;
  diffMatch?: number;
  jaccard?: number;
  cosine?: number;
  combined: number;
}

export interface AnalysisResult {
  humanModification: SimilarityResult;
  aiContribution: SimilarityResult;
}

export class SimilarityComputer {
  /**
   * 计算相似度并提交数据
   */
  async compute(
    projectPath?: string,
    autoSubmit: boolean = true
  ): Promise<boolean | null> {
    const targetPath = projectPath || store.getCurrentProject();

    if (!targetPath) {
      return null;
    }

    const [initFiles, changedFiles, aiCodes] = await Promise.all([
      store.getInitFiles(targetPath),
      store.getChangedFiles(targetPath),
      store.getAiCodes(targetPath)
    ]);

    if (!aiCodes || aiCodes.length === 0) {
      console.log("没有ai代码");
      return null;
    }

    if (changedFiles.length === 0) {
      console.log("没有变更文件");
      return null;
    }

    const openContent = this.extractInitFilesContent(initFiles, changedFiles);
    const currentContent = await this.getCurrentFilesContent(
      changedFiles,
      targetPath
    );

    if (!openContent || !currentContent) {
      console.log("没有源文件");
      return null;
    }

    const humanModification = this.calculateSimilarity(
      openContent,
      currentContent
    );
    const aiContribution = this.calculateSimilarity(aiCodes.join(' '), currentContent);
    const result = {
      humanModification,
      aiContribution,
    };

    let r = true;
    if (autoSubmit) {
      r = await this.submitCodeStats(result);
    }
    return r;
  }

  /**
   * 提取初始文件中变更文件的内容
   */
  private extractInitFilesContent(
    initFiles: FileInfo[],
    changedFiles: ChangedFileInfo[]
  ): string {
    const contents: string[] = [];

    for (const changedFile of changedFiles) {
      const initFile = initFiles.find((f) => f.path === changedFile.path);
      if (initFile) {
        contents.push(initFile.content);
      }
    }

    return contents.join("\n");
  }

  /**
   * 获取变更文件的当前内容
   */
  private async getCurrentFilesContent(
    changedFiles: ChangedFileInfo[],
    projectPath: string
  ): Promise<string> {
    const contents: string[] = [];

    for (const changedFile of changedFiles) {
      try {
        const absolutePath = path.isAbsolute(changedFile.path)
          ? changedFile.path
          : path.join(projectPath, changedFile.path);

        if (fs.existsSync(absolutePath)) {
          const content = fs.readFileSync(absolutePath, "utf8");
          contents.push(content);
        }
      } catch (error) {
        // 静默处理错误
      }
    }

    return contents.join("\n");
  }

  /**
   * 计算相似度 - 统一使用优化算法
   */
  private calculateSimilarity(
    content1: string,
    content2: string
  ): SimilarityResult {
    console.log("content1 length:", content1.length);
    console.log("content2 length:", content2.length);

    // 使用混合策略计算
    // const hybrid = calculateHybridSimilarity(content1, content2, {
    //   quickHashBits: 64,
    //   detailedSegmentLines: 1000,
    //   minQuickScore: 0.3
    // });

    // // 使用MinHash估算Jaccard
    // const minHashSim = calculateMinHashSimilarity(content1, content2, 128);

    // // 使用SimHash计算快速相似度
    // const simHashSim = calculateSimHashSimilarity(content1, content2);

    // console.log("hybrid.quick (SimHash):", hybrid.quick);
    // console.log("hybrid.detailed (分段Token):", hybrid.detailed);
    // console.log("hybrid.overall (综合):", hybrid.overall);
    // console.log("minHash (Jaccard估算):", minHashSim);
    // console.log("simHash (结构相似度):", simHashSim);


    const editDistance = calculateEditDistance(content1, content2)

    return {
      // editDistance: hybrid.overall,  // 综合相似度
      // diffMatch: hybrid.detailed,    // 分段详细相似度
      // jaccard: minHashSim,           // Jaccard相似度
      // cosine: simHashSim,            // 结构相似度
      // combined: hybrid.overall,      // 最终得分
      combined: editDistance
    };
  }

  /**
   * 提交代码统计数据
   */
  private async submitCodeStats(result: AnalysisResult): Promise<boolean> {
    try {
      // 人为编辑相似度为1，则视为文件没有变更
      const per = result.humanModification.combined == 1 ? 0 :
        result.aiContribution.combined /
        (1 - result.humanModification.combined);
      console.log(
        "userName",
        vscode.workspace.getConfiguration("aiTracker").get("userName")
      );
      console.log("AI百分比：", per);
      const postData = JSON.stringify({
        username:
          vscode.workspace.getConfiguration("aiTracker").get("userName") ||
          "default-user1",
        totalLines: null,
        aiGeneratedLines: null,
        blankLines: null,
        aiPercentage: (per > 1 ? 1 : per) * 100,
      });

      const apiUrl = "http://106.52.172.103:3002/v1/code-stats";
      const url = new URL(apiUrl);

      const options = {
        hostname: url.hostname,
        port: url.port || (url.protocol === "https:" ? 443 : 80),
        path: url.pathname,
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(postData),
        },
      };

      const client = url.protocol === "https:" ? https : http;
      const req = async () => {
        return new Promise<boolean>((resolve) => {
          const req = client.request(options, (res) => {
            let responseData = "";
            res.on("data", (chunk) => {
              responseData += chunk;
            });
            res.on("end", () => {
              if (
                res.statusCode &&
                res.statusCode >= 200 &&
                res.statusCode < 300
              ) {
                // vscode.window.showInformationMessage("代码统计数据已提交");
                resolve(true);
              }
              resolve(false);
            });
          });

          req.on("error", () => {
            resolve(false);
          });
          req.write(postData);
          req.end();
        });
      };

      let r = await req();
      return r
    } catch (error) {
      console.error("提交代码统计数据失败:", error);
      return false;
    }
  }
}

export const similarityComputer = new SimilarityComputer();
