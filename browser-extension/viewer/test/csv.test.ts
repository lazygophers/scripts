import assert from "node:assert/strict";
import test from "node:test";

import { parseCsv, renderTable } from "../src/csv.ts";
import { page } from "./mock.ts";

/**
 * RFC 4180 的切分规则（<https://www.rfc-editor.org/rfc/rfc4180#section-2>）和
 * 表格渲染。这两块此前没有测试，而它们是打开一个 `.csv` 时唯一跑的代码。
 */

test("普通行按逗号切分", () => {
  assert.deepEqual(parseCsv("a,b,c\n1,2,3"), [["a", "b", "c"], ["1", "2", "3"]]);
});

test("引号里的逗号和换行都是正文", () => {
  assert.deepEqual(parseCsv('name,note\n"Doe, John","第一行\n第二行"'), [
    ["name", "note"],
    ["Doe, John", "第一行\n第二行"],
  ]);
});

test("两个连着的双引号代表一个双引号", () => {
  assert.deepEqual(parseCsv('a\n"她说""好"""'), [["a"], ['她说"好"']]);
});

test("CRLF 算一个换行，不是两个", () => {
  assert.deepEqual(parseCsv("a,b\r\n1,2\r\n"), [["a", "b"], ["1", "2"]]);
});

test("末尾的换行不算新的一行", () => {
  assert.deepEqual(parseCsv("a,b\n1,2\n"), [["a", "b"], ["1", "2"]]);
});

test("空文件切出空表", () => {
  assert.deepEqual(parseCsv(""), []);
});

test("空字段保留位置，不被吃掉", () => {
  assert.deepEqual(parseCsv("a,,c\n,,"), [["a", "", "c"], ["", "", ""]]);
});

test("列数以表头为准：多的截掉、缺的补空并标出来", () => {
  const dom = page("");
  const table = renderTable(dom.window.document, [
    ["a", "b"],
    ["1", "2", "3"],
    ["1"],
  ]);
  const rows = table.querySelectorAll("tbody tr");
  assert.equal(rows.length, 2);
  // 首列是行号，数据格跟在后面。
  assert.equal(rows[0]?.querySelectorAll("td").length, 3, "行号一格 + 截剩的两格");
  assert.equal(rows[0]?.className, "lfv-row-ragged");
  assert.equal(rows[1]?.querySelectorAll("td")[2]?.className, "lfv-cell-missing");
  assert.equal(rows[1]?.querySelectorAll("td")[2]?.textContent, "");
});

test("有数据行时行号列在最前，行号跟着行走", () => {
  const dom = page("");
  const table = renderTable(dom.window.document, [["a"], ["x"], ["y"]]);
  assert.equal(table.querySelector("thead th")?.textContent, "#");
  const numbers = Array.from(table.querySelectorAll("tbody td:first-child"), (td) => td.textContent);
  assert.deepEqual(numbers, ["1", "2"]);
});

test("空表也渲染成一张表，不报错", () => {
  const dom = page("");
  const table = renderTable(dom.window.document, []);
  assert.equal(table.querySelectorAll("th").length, 0);
  assert.equal(table.querySelectorAll("tbody tr").length, 0);
});

test("每个表头带一个排序标签和一个拖宽把手", () => {
  const dom = page("");
  const table = renderTable(dom.window.document, [["a", "b"], ["1", "2"]]);
  const heads = table.querySelectorAll("th");
  assert.equal(heads.length, 3, "行号表头 + 两列数据");
  assert.equal(heads[1]?.dataset["column"], "0");
  assert.equal(heads[2]?.dataset["column"], "1");
  assert.equal(heads[2]?.querySelector(".lfv-grip")?.getAttribute("data-column"), "1");
  assert.equal(heads[2]?.querySelector(".lfv-th-label")?.textContent, "b");
});

/** 点一下表头排序，再点一下反向；读出来的是当前 tbody 的行序（跳过行号列）。 */
function sortBy(table: HTMLElement, column: number, dom: ReturnType<typeof page>): string[] {
  const th = table.querySelector(`th[data-column="${column}"]`) as HTMLElement;
  const label = th.querySelector(".lfv-th-label") as HTMLElement;
  label.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  return Array.from(
    table.querySelectorAll("tbody tr"),
    (tr) => tr.querySelectorAll("td")[column + 1]?.textContent ?? "",
  );
}

test("整列都是数字时按数值排，不是按字符串排", () => {
  const dom = page("");
  const table = renderTable(dom.window.document, [["n"], ["10"], ["9"], ["100"]]);
  assert.deepEqual(sortBy(table, 0, dom), ["9", "10", "100"]);
});

test("再点一次同一列就反向，箭头跟着走", () => {
  const dom = page("");
  const table = renderTable(dom.window.document, [["n"], ["10"], ["9"], ["100"]]);
  sortBy(table, 0, dom);
  assert.deepEqual(sortBy(table, 0, dom), ["100", "10", "9"]);
  assert.equal(table.querySelector('th[data-column="0"]')?.getAttribute("data-sort"), "desc");
});

test("非数字列按文字排，空格子一律排在最后", () => {
  const dom = page("");
  const table = renderTable(dom.window.document, [["s"], ["b"], [""], ["a"]]);
  assert.deepEqual(sortBy(table, 0, dom), ["a", "b", ""]);
});

test("拖把手的那一下不触发排序", () => {
  const dom = page("");
  const table = renderTable(dom.window.document, [["n"], ["10"], ["9"]]);
  const grip = table.querySelector(".lfv-grip") as HTMLElement;
  grip.dispatchEvent(new dom.window.MouseEvent("click", { bubbles: true }));
  const dataCells = (tr: Element) =>
    Array.from(tr.querySelectorAll("td"))
      .filter((td) => !td.classList.contains("lfv-row-no"))
      .map((td) => td.textContent);
  assert.deepEqual(
    Array.from(table.querySelectorAll("tbody tr"), dataCells),
    [["10"], ["9"]],
    "顺序应保持原样",
  );
  assert.equal(table.querySelector('th[data-column="0"]')?.hasAttribute("data-sort"), false);
});
