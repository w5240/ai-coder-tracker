"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateEditDistance1 = calculateEditDistance1;
const promises_1 = __importDefault(require("node:fs/promises"));
/**
 * 编辑距离相似度计算
 */
function calculateEditDistance(str1, str2) {
    const len1 = str1.length;
    const len2 = str2.length;
    if (len1 === 0)
        return len2 === 0 ? 1 : 0;
    if (len2 === 0)
        return 0;
    const dp = Array(len1 + 1)
        .fill(null)
        .map(() => Array(len2 + 1).fill(0));
    for (let i = 0; i <= len1; i++)
        dp[i][0] = i;
    for (let j = 0; j <= len2; j++)
        dp[0][j] = j;
    for (let i = 1; i <= len1; i++) {
        for (let j = 1; j <= len2; j++) {
            if (str1[i - 1] === str2[j - 1]) {
                dp[i][j] = dp[i - 1][j - 1];
            }
            else {
                dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + 1);
            }
        }
    }
    const distance = dp[len1][len2];
    const maxLen = Math.max(len1, len2);
    return 1 - distance / maxLen;
}
/**
 * Diff匹配相似度计算
 */
function calculateDiffSimilarity(str1, str2) {
    if (!str1 || !str2)
        return str1 === str2 ? 1 : 0;
    let matches = 0;
    let total = 0;
    const lines1 = str1.split('\n');
    const lines2 = str2.split('\n');
    const maxLines = Math.max(lines1.length, lines2.length);
    for (let i = 0; i < maxLines; i++) {
        const line1 = lines1[i] || '';
        const line2 = lines2[i] || '';
        if (line1 === line2) {
            matches += line1.length;
        }
        total += Math.max(line1.length, line2.length);
    }
    return total > 0 ? matches / total : 1;
}
/**
 * Jaccard相似度计算
 */
function calculateJaccardSimilarity(str1, str2) {
    if (!str1 || !str2)
        return str1 === str2 ? 1 : 0;
    const set1 = new Set(str1);
    const set2 = new Set(str2);
    const intersection = new Set([...set1].filter(x => set2.has(x)));
    const union = new Set([...set1, ...set2]);
    return union.size > 0 ? intersection.size / union.size : 1;
}
/**
 * 余弦相似度计算
 */
function calculateCosineSimilarity(str1, str2) {
    if (!str1 || !str2)
        return str1 === str2 ? 1 : 0;
    const freq1 = new Map();
    const freq2 = new Map();
    for (const char of str1) {
        freq1.set(char, (freq1.get(char) || 0) + 1);
    }
    for (const char of str2) {
        freq2.set(char, (freq2.get(char) || 0) + 1);
    }
    let dotProduct = 0;
    let norm1 = 0;
    let norm2 = 0;
    const allChars = new Set([...freq1.keys(), ...freq2.keys()]);
    for (const char of allChars) {
        const f1 = freq1.get(char) || 0;
        const f2 = freq2.get(char) || 0;
        dotProduct += f1 * f2;
        norm1 += f1 * f1;
        norm2 += f2 * f2;
    }
    const denominator = Math.sqrt(norm1) * Math.sqrt(norm2);
    return denominator > 0 ? dotProduct / denominator : 1;
}
function calculateEditDistance1(str1, str2) {
    const len1 = str1.length;
    const len2 = str2.length;
    if (len1 === 0)
        return len2 === 0 ? 1 : 0;
    if (len2 === 0)
        return 0;
    // Ensure we use the smaller length for the columns to minimize memory usage
    if (len1 < len2) {
        return calculateEditDistance(str2, str1);
    }
    let prev = Array(len2 + 1).fill(0);
    let curr = Array(len2 + 1).fill(0);
    for (let j = 0; j <= len2; j++) {
        prev[j] = j;
    }
    for (let i = 1; i <= len1; i++) {
        curr[0] = i;
        for (let j = 1; j <= len2; j++) {
            if (str1[i - 1] === str2[j - 1]) {
                curr[j] = prev[j - 1];
            }
            else {
                curr[j] = Math.min(prev[j] + 1, // deletion
                curr[j - 1] + 1, // insertion
                prev[j - 1] + 1 // substitution
                );
            }
        }
        // Swap arrays for next iteration
        [prev, curr] = [curr, prev];
    }
    const distance = prev[len2];
    const maxLen = Math.max(len1, len2);
    return 1 - distance / maxLen;
}
promises_1.default.readFile('./file/file1.js').then(res => {
    const content1 = res.toString();
    promises_1.default.readFile('./file/file2.js').then(res => {
        const content2 = res.toString();
        console.log(calculateEditDistance(content1, content2), calculateEditDistance1(content1, content2));
    });
});
//# sourceMappingURL=similarity.js.map