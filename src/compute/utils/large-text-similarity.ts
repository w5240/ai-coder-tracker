/**
 * 大文本相似度计算工具
 * 提供高性能的文本相似度算法,适用于MB级以上的文本对比
 */

/**
 * Token提取函数
 */
function tokenize(text: string): string[] {
    // 提取标识符、关键字、数字等有意义的token
    return text.match(/\b[a-zA-Z_$][a-zA-Z0-9_$]*\b|\b\d+\b/g) || [];
}

/**
 * 简单字符串哈希函数
 */
function hashString(str: string, seed: number = 0): number {
    let hash = seed;
    for (let i = 0; i < str.length; i++) {
        hash = ((hash << 5) - hash) + str.charCodeAt(i);
        hash = hash & hash; // Convert to 32bit integer
    }
    return Math.abs(hash);
}

/**
 * 计算两个数字的汉明距离
 */
function hammingDistance(hash1: bigint, hash2: bigint): number {
    let xor = hash1 ^ hash2;
    let distance = 0;

    while (xor > 0n) {
        distance += Number(xor & 1n);
        xor >>= 1n;
    }

    return distance;
}

/**
 * SimHash算法实现
 * 时间复杂度: O(n), 空间复杂度: O(1)
 * 适合快速判断大文本的整体相似度
 */
function simHash(text: string, bits: number = 64): bigint {
    const tokens = tokenize(text);
    const vector = new Array(bits).fill(0);

    for (const token of tokens) {
        const hash = hashString(token);

        for (let i = 0; i < bits; i++) {
            const bit = (hash >> i) & 1;
            if (bit) {
                vector[i]++;
            } else {
                vector[i]--;
            }
        }
    }

    let fingerprint = 0n;
    for (let i = 0; i < bits; i++) {
        if (vector[i] > 0) {
            fingerprint |= (1n << BigInt(i));
        }
    }

    return fingerprint;
}

/**
 * 生成文本的n-gram shingles
 */
function generateShingles(text: string, n: number = 3): Set<string> {
    const shingles = new Set<string>();
    const normalized = text.replace(/\s+/g, ' ').trim();

    if (normalized.length < n) {
        shingles.add(normalized);
        return shingles;
    }

    for (let i = 0; i <= normalized.length - n; i++) {
        shingles.add(normalized.substring(i, i + n));
    }

    return shingles;
}

/**
 * MinHash签名生成
 */
function minHashSignature(shingles: Set<string>, numHashes: number): number[] {
    const signature = new Array(numHashes).fill(Infinity);

    for (const shingle of shingles) {
        for (let i = 0; i < numHashes; i++) {
            const hash = hashString(shingle, i);
            signature[i] = Math.min(signature[i], hash);
        }
    }

    return signature;
}

/**
 * Token级Jaccard相似度
 */
function calculateTokenJaccard(text1: string, text2: string): number {
    if (!text1 || !text2) return text1 === text2 ? 1 : 0;

    const tokens1 = tokenize(text1);
    const tokens2 = tokenize(text2);

    if (tokens1.length === 0 && tokens2.length === 0) return 1;
    if (tokens1.length === 0 || tokens2.length === 0) return 0;

    const set1 = new Set(tokens1);
    const set2 = new Set(tokens2);

    let intersection = 0;
    for (const token of set1) {
        if (set2.has(token)) {
            intersection++;
        }
    }

    const union = set1.size + set2.size - intersection;
    return union > 0 ? intersection / union : 0;
}

/**
 * 快速行级diff
 */
function diffLines(lines1: string[], lines2: string[]): {
    added: number;
    removed: number;
    unchanged: number;
} {
    const set1 = new Map<string, number>();
    const set2 = new Map<string, number>();

    // 统计每行的出现次数
    for (const line of lines1) {
        const trimmed = line.trim();
        if (trimmed) {
            set1.set(trimmed, (set1.get(trimmed) || 0) + 1);
        }
    }

    for (const line of lines2) {
        const trimmed = line.trim();
        if (trimmed) {
            set2.set(trimmed, (set2.get(trimmed) || 0) + 1);
        }
    }

    let unchanged = 0;
    let removed = 0;
    let added = 0;

    // 计算相同的行
    for (const [line, count1] of set1) {
        const count2 = set2.get(line) || 0;
        unchanged += Math.min(count1, count2);
        if (count1 > count2) {
            removed += count1 - count2;
        }
    }

    // 计算新增的行
    for (const [line, count2] of set2) {
        const count1 = set1.get(line) || 0;
        if (count2 > count1) {
            added += count2 - count1;
        }
    }

    return { added, removed, unchanged };
}

/**
 * 分段处理文本
 */
function splitIntoSegments(text: string, linesPerSegment: number): string[] {
    const lines = text.split('\n');
    const segments: string[] = [];

    for (let i = 0; i < lines.length; i += linesPerSegment) {
        const segment = lines.slice(i, i + linesPerSegment).join('\n');
        if (segment.trim()) {
            segments.push(segment);
        }
    }

    return segments.length > 0 ? segments : [''];
}

// ============= 对外导出的API =============

/**
 * 使用SimHash快速计算大文本相似度
 * 适用场景: 快速预筛选、整体相似度判断
 * 性能: O(n), 可处理10MB+文本
 * 
 * @param text1 第一个文本
 * @param text2 第二个文本
 * @param bits 哈希位数,默认64位
 * @returns 相似度分数 0-1
 */
export function calculateSimHashSimilarity(
    text1: string,
    text2: string,
    bits: number = 64
): number {
    if (!text1 || !text2) return text1 === text2 ? 1 : 0;

    const hash1 = simHash(text1, bits);
    const hash2 = simHash(text2, bits);

    const hammingDist = hammingDistance(hash1, hash2);
    return 1 - (hammingDist / bits);
}

/**
 * 使用MinHash估算Jaccard相似度
 * 适用场景: 检测内容重叠度、代码复用检测
 * 性能: O(n×k), k为哈希数量(常量)
 * 精度: 误差在5%以内
 * 
 * @param text1 第一个文本
 * @param text2 第二个文本
 * @param numHashes 哈希函数数量,越大越精确但越慢
 * @param shingleSize n-gram大小,默认3
 * @returns 相似度分数 0-1
 */
export function calculateMinHashSimilarity(
    text1: string,
    text2: string,
    numHashes: number = 128,
    shingleSize: number = 3
): number {
    if (!text1 || !text2) return text1 === text2 ? 1 : 0;

    const shingles1 = generateShingles(text1, shingleSize);
    const shingles2 = generateShingles(text2, shingleSize);

    if (shingles1.size === 0 && shingles2.size === 0) return 1;
    if (shingles1.size === 0 || shingles2.size === 0) return 0;

    const sig1 = minHashSignature(shingles1, numHashes);
    const sig2 = minHashSignature(shingles2, numHashes);

    let matches = 0;
    for (let i = 0; i < numHashes; i++) {
        if (sig1[i] === sig2[i]) {
            matches++;
        }
    }

    return matches / numHashes;
}

/**
 * 混合策略计算大文本相似度
 * 结合快速预筛选和分段精确计算
 * 适用场景: 需要平衡性能和精度的场景
 * 
 * @param text1 第一个文本
 * @param text2 第二个文本
 * @param options 配置选项
 * @returns 包含多个维度的相似度结果
 */
export function calculateHybridSimilarity(
    text1: string,
    text2: string,
    options: {
        quickHashBits?: number;      // 快速哈希位数,默认64
        detailedSegmentLines?: number; // 分段行数,默认1000
        minQuickScore?: number;      // 快速筛选阈值,默认0.3
    } = {}
): {
    quick: number;      // 快速估算相似度
    detailed: number;   // 分段详细相似度
    overall: number;    // 综合得分
    stats?: {
        segments: number;
        avgSegmentSimilarity: number;
    };
} {
    const {
        quickHashBits = 64,
        detailedSegmentLines = 1000,
        minQuickScore = 0.3
    } = options;

    if (!text1 || !text2) {
        const score = text1 === text2 ? 1 : 0;
        return { quick: score, detailed: score, overall: score };
    }

    // 1. 快速预筛选
    const quick = calculateSimHashSimilarity(text1, text2, quickHashBits);

    // 2. 如果快速估算显示差异很大,直接返回
    if (quick < minQuickScore) {
        return {
            quick,
            detailed: quick,
            overall: quick
        };
    }

    // 3. 分段精确计算
    const segments1 = splitIntoSegments(text1, detailedSegmentLines);
    const segments2 = splitIntoSegments(text2, detailedSegmentLines);

    let totalSim = 0;
    const numSegments = Math.min(segments1.length, segments2.length);

    if (numSegments === 0) {
        return { quick, detailed: 0, overall: quick * 0.5 };
    }

    for (let i = 0; i < numSegments; i++) {
        totalSim += calculateTokenJaccard(segments1[i], segments2[i]);
    }

    const detailed = totalSim / numSegments;
    const overall = quick * 0.4 + detailed * 0.6;

    return {
        quick,
        detailed,
        overall,
        stats: {
            segments: numSegments,
            avgSegmentSimilarity: detailed
        }
    };
}

/**
 * 编辑前后文本对比(专用于代码编辑场景)
 * 适用场景: 对比同一代码库编辑前后的变化
 * 
 * @param beforeEdit 编辑前的文本
 * @param afterEdit 编辑后的文本
 * @returns 详细的对比结果
 */
export function compareEditedText(
    beforeEdit: string,
    afterEdit: string
): {
    similarity: number;           // 整体相似度
    changeLevel: 'minor' | 'moderate' | 'major'; // 变更级别
    stats: {
        linesAdded: number;       // 新增行数
        linesRemoved: number;     // 删除行数
        linesUnchanged: number;   // 未变更行数
        totalLinesBefore: number; // 编辑前总行数
        totalLinesAfter: number;  // 编辑后总行数
    };
    quickHash: number;            // 快速哈希相似度
} {
    if (!beforeEdit || !afterEdit) {
        const isSame = beforeEdit === afterEdit;
        return {
            similarity: isSame ? 1 : 0,
            changeLevel: isSame ? 'minor' : 'major',
            stats: {
                linesAdded: 0,
                linesRemoved: 0,
                linesUnchanged: 0,
                totalLinesBefore: 0,
                totalLinesAfter: 0
            },
            quickHash: isSame ? 1 : 0
        };
    }

    // 1. 快速判断整体相似度
    const quickHash = calculateMinHashSimilarity(beforeEdit, afterEdit, 64);

    // 2. 详细行级分析
    const lines1 = beforeEdit.split('\n');
    const lines2 = afterEdit.split('\n');

    const { added, removed, unchanged } = diffLines(lines1, lines2);

    const totalLinesBefore = lines1.filter(l => l.trim()).length;
    const totalLinesAfter = lines2.filter(l => l.trim()).length;
    const totalLines = Math.max(totalLinesBefore, totalLinesAfter);

    const similarity = totalLines > 0 ? unchanged / totalLines : 1;

    // 3. 判断变更级别
    let changeLevel: 'minor' | 'moderate' | 'major';
    if (similarity > 0.8) {
        changeLevel = 'minor';
    } else if (similarity > 0.5) {
        changeLevel = 'moderate';
    } else {
        changeLevel = 'major';
    }

    return {
        similarity,
        changeLevel,
        stats: {
            linesAdded: added,
            linesRemoved: removed,
            linesUnchanged: unchanged,
            totalLinesBefore,
            totalLinesAfter
        },
        quickHash
    };
}

/**
 * AI生成代码与原始代码对比
 * 适用场景: 检测AI生成的代码是否复用了原始代码
 * 
 * @param originalCode 原始代码
 * @param aiGeneratedCode AI生成的代码
 * @returns 多维度的对比结果
 */
export function compareAIGeneratedCode(
    originalCode: string,
    aiGeneratedCode: string
): {
    overallSimilarity: number;    // 整体相似度
    tokenReuse: number;           // Token重叠度(检测代码复用)
    structuralSimilarity: number; // 结构相似度
    lengthRatio: number;          // 长度比例
    isLikelyCopied: boolean;      // 是否可能是复制的
    analysis: {
        verdict: 'original' | 'modified' | 'copied'; // 判定结果
        confidence: number;       // 置信度
    };
} {
    if (!originalCode || !aiGeneratedCode) {
        const isSame = originalCode === aiGeneratedCode;
        return {
            overallSimilarity: isSame ? 1 : 0,
            tokenReuse: isSame ? 1 : 0,
            structuralSimilarity: isSame ? 1 : 0,
            lengthRatio: isSame ? 1 : 0,
            isLikelyCopied: false,
            analysis: {
                verdict: 'original',
                confidence: 1
            }
        };
    }

    // 1. Token重叠度(检测代码复用)
    const tokenReuse = calculateTokenJaccard(originalCode, aiGeneratedCode);

    // 2. 结构相似度(SimHash)
    const structuralSimilarity = calculateSimHashSimilarity(originalCode, aiGeneratedCode);

    // 3. 长度比例
    const len1 = originalCode.length;
    const len2 = aiGeneratedCode.length;
    const lengthRatio = Math.min(len1, len2) / Math.max(len1, len2);

    // 4. 综合相似度
    const overallSimilarity = (tokenReuse * 0.5 + structuralSimilarity * 0.3 + lengthRatio * 0.2);

    // 5. 判断是否可能是复制的
    const isLikelyCopied = tokenReuse > 0.7 && structuralSimilarity > 0.6;

    // 6. 综合分析
    let verdict: 'original' | 'modified' | 'copied';
    let confidence: number;

    if (isLikelyCopied) {
        verdict = 'copied';
        confidence = Math.min(tokenReuse, structuralSimilarity);
    } else if (tokenReuse > 0.4 || structuralSimilarity > 0.5) {
        verdict = 'modified';
        confidence = overallSimilarity;
    } else {
        verdict = 'original';
        confidence = 1 - overallSimilarity;
    }

    return {
        overallSimilarity,
        tokenReuse,
        structuralSimilarity,
        lengthRatio,
        isLikelyCopied,
        analysis: {
            verdict,
            confidence
        }
    };
}

/**
 * 批量文本相似度计算(用于多文件对比)
 * 
 * @param texts 文本数组
 * @param method 使用的算法
 * @returns 相似度矩阵
 */
export function batchCalculateSimilarity(
    texts: string[],
    method: 'simhash' | 'minhash' | 'hybrid' = 'simhash'
): number[][] {
    const n = texts.length;
    const matrix: number[][] = Array(n).fill(null).map(() => Array(n).fill(0));

    for (let i = 0; i < n; i++) {
        matrix[i][i] = 1; // 自己和自己相似度为1

        for (let j = i + 1; j < n; j++) {
            let similarity: number;

            switch (method) {
                case 'simhash':
                    similarity = calculateSimHashSimilarity(texts[i], texts[j]);
                    break;
                case 'minhash':
                    similarity = calculateMinHashSimilarity(texts[i], texts[j]);
                    break;
                case 'hybrid':
                    similarity = calculateHybridSimilarity(texts[i], texts[j]).overall;
                    break;
            }

            matrix[i][j] = similarity;
            matrix[j][i] = similarity; // 对称矩阵
        }
    }

    return matrix;
}
