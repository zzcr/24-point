/**
 * scripts/check-visual-tokens.mjs 的类型声明（供 vue-tsc 类型检查）。
 * 实现见同名 .mjs；修改导出时同步更新此处。
 */

export declare const ALLOW_COMMENT: string;
export declare const ALLOWLIST_FILES: Set<string>;

export interface AddedLine {
  file: string;
  lineNo: number;
  text: string;
}

export interface StyleViolation {
  file: string;
  line: number;
  text: string;
  reason: string;
}

export declare function isCheckedFile(file: string): boolean;

/** 计算 .vue 文件中 <style> 块的行号区间（1-based，含首尾行）。 */
export declare function styleRanges(source: string): Array<[number, number]>;

/** 检查一条新增行，返回违规原因列表（空数组表示通过）。 */
export declare function checkAddedLine(
  file: string,
  lineNo: number,
  text: string,
  ranges: Array<[number, number]>,
): string[];

/** 检查一组新增行，返回全部违规。 */
export declare function findStyleViolations(
  addedLines: AddedLine[],
  sourceByFile: Record<string, string>,
): StyleViolation[];

/** 解析 unified=0 的 git diff，返回新增行（文件、新增后行号、内容）。 */
export declare function parseUnifiedZeroDiff(diff: string): AddedLine[];
