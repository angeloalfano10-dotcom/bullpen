"use client";

import * as React from "react";
import {
  Database,
  Plus,
  Search,
  KeyRound,
  Table2,
  X,
  HardDrive,
} from "lucide-react";
import type { DbColumn, DbRow, DbTable } from "@/types/polsia";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  Input,
  Modal,
} from "@/components/ui";
import { cx } from "@/components/ui/cx";

interface DbTableBrowserProps {
  tables: DbTable[];
  onAddRow: (tableId: string, row: DbRow) => Promise<boolean>;
}

function formatCellValue(value: DbRow[string], colType: DbColumn["type"]): string {
  if (value === null || value === undefined || value === "") return "—";
  if (colType === "boolean") return value ? "true" : "false";
  if (colType === "date" && typeof value === "string") {
    const parsed = new Date(value);
    if (!Number.isNaN(parsed.getTime())) {
      return parsed.toISOString().slice(0, 16).replace("T", " ");
    }
  }
  return String(value);
}

function buildInitialDraft(columns: DbColumn[]): Record<string, string> {
  const draft: Record<string, string> = {};
  for (const col of columns) {
    if (col.primaryKey) {
      draft[col.name] = "";
    } else if (col.type === "boolean") {
      draft[col.name] = "false";
    } else if (col.type === "date") {
      draft[col.name] = new Date().toISOString().slice(0, 16);
    } else {
      draft[col.name] = "";
    }
  }
  return draft;
}

export function DbTableBrowser({ tables, onAddRow }: DbTableBrowserProps) {
  const [selectedTableId, setSelectedTableId] = React.useState<string>(
    tables[0]?.id ?? ""
  );
  const [query, setQuery] = React.useState("");
  const [addModalOpen, setAddModalOpen] = React.useState(false);
  const [draft, setDraft] = React.useState<Record<string, string>>({});
  const [submitting, setSubmitting] = React.useState(false);
  const [formError, setFormError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (!tables.find((t) => t.id === selectedTableId) && tables[0]) {
      setSelectedTableId(tables[0].id);
    }
  }, [tables, selectedTableId]);

  const activeTable = tables.find((t) => t.id === selectedTableId) ?? tables[0];

  const filteredRows = React.useMemo(() => {
    if (!activeTable) return [];
    const q = query.trim().toLowerCase();
    if (!q) return activeTable.rows;
    return activeTable.rows.filter((row) =>
      Object.values(row).some((val) =>
        String(val ?? "").toLowerCase().includes(q)
      )
    );
  }, [activeTable, query]);

  const openAddModal = () => {
    if (!activeTable) return;
    setDraft(buildInitialDraft(activeTable.columns));
    setFormError(null);
    setAddModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTable) return;
    setFormError(null);

    const nextRow: DbRow = {};
    for (const col of activeTable.columns) {
      const raw = (draft[col.name] ?? "").trim();

      if (col.primaryKey && !raw) {
        nextRow[col.name] = `row_${Date.now().toString(36).slice(-5)}`;
        continue;
      }

      if (!raw) {
        if (col.nullable) {
          nextRow[col.name] = null;
          continue;
        }
        if (col.type === "number") {
          nextRow[col.name] = 0;
          continue;
        }
        if (col.type === "boolean") {
          nextRow[col.name] = false;
          continue;
        }
        setFormError(`Field "${col.name}" is required.`);
        return;
      }

      if (col.type === "number") {
        const num = Number(raw);
        if (Number.isNaN(num)) {
          setFormError(`Field "${col.name}" must be a valid number.`);
          return;
        }
        nextRow[col.name] = num;
      } else if (col.type === "boolean") {
        nextRow[col.name] = raw === "true" || raw === "1" || raw === "yes";
      } else if (col.type === "date") {
        const parsed = new Date(raw);
        nextRow[col.name] = Number.isNaN(parsed.getTime())
          ? raw
          : parsed.toISOString();
      } else {
        nextRow[col.name] = raw;
      }
    }

    setSubmitting(true);
    try {
      const ok = await onAddRow(activeTable.id, nextRow);
      if (ok) {
        setAddModalOpen(false);
      } else {
        setFormError("Could not insert row. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (tables.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<Database className="h-5 w-5" />}
          title="No database tables provisioned"
          description="Tables created by your autonomous engineering agent will appear here."
        />
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Table list sidebar */}
      <Card className="overflow-hidden lg:col-span-3">
        <div className="flex items-center justify-between border-b border-zinc-100 px-4 py-3 dark:border-zinc-800/80">
          <div className="flex items-center gap-2">
            <Table2 className="h-4 w-4 text-zinc-500" />
            <span className="text-xs font-semibold tracking-tight text-zinc-950 dark:text-zinc-50">
              Tables
            </span>
          </div>
          <Badge variant="neutral" size="sm">
            {tables.length}
          </Badge>
        </div>
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
          {tables.map((table) => {
            const active = table.id === activeTable?.id;
            return (
              <button
                key={table.id}
                type="button"
                onClick={() => {
                  setSelectedTableId(table.id);
                  setQuery("");
                }}
                className={cx(
                  "flex w-full items-start justify-between gap-2 px-4 py-3 text-left transition-colors cursor-pointer",
                  active
                    ? "bg-zinc-100/90 text-zinc-950 dark:bg-zinc-900 dark:text-zinc-50"
                    : "hover:bg-zinc-50 text-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-900/50"
                )}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-mono text-xs font-semibold">
                      {table.name}
                    </span>
                    {active && (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#F97316]" />
                    )}
                  </div>
                  <p className="mt-0.5 line-clamp-1 text-[11px] text-zinc-500 dark:text-zinc-400">
                    {table.description}
                  </p>
                </div>
                <div className="shrink-0 text-right font-mono text-[10px] text-zinc-400 tabular-nums">
                  <p>{table.rowCount.toLocaleString()} rows</p>
                  <p>{table.sizeKb} KB</p>
                </div>
              </button>
            );
          })}
        </div>
      </Card>

      {/* Active table viewer */}
      <Card className="flex min-w-0 flex-col overflow-hidden lg:col-span-9">
        {activeTable && (
          <>
            <div className="flex flex-col gap-3 border-b border-zinc-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800/80">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-mono text-sm font-semibold text-zinc-950 dark:text-zinc-50">
                    {activeTable.name}
                  </h3>
                  <Badge variant="outline" size="sm">
                    {activeTable.rows.length} loaded / {activeTable.rowCount.toLocaleString()} total
                  </Badge>
                  <span className="inline-flex items-center gap-1 font-mono text-[11px] text-zinc-400">
                    <HardDrive className="h-3 w-3" />
                    {activeTable.sizeKb} KB
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  {activeTable.description}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative w-full sm:w-52">
                  <Input
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter rows..."
                    leftIcon={<Search className="h-3.5 w-3.5" />}
                    rightElement={
                      query ? (
                        <button
                          type="button"
                          onClick={() => setQuery("")}
                          className="text-zinc-400 hover:text-zinc-700 cursor-pointer"
                          aria-label="Clear filter"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      ) : undefined
                    }
                    className="h-8 text-xs"
                  />
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  onClick={openAddModal}
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                >
                  Add row
                </Button>
              </div>
            </div>

            {filteredRows.length === 0 ? (
              <EmptyState
                icon={<Search className="h-5 w-5" />}
                title="No matching rows"
                description={
                  query
                    ? `No records in "${activeTable.name}" matched "${query}".`
                    : `Table "${activeTable.name}" is empty.`
                }
                action={
                  query ? (
                    <Button variant="outline" size="sm" onClick={() => setQuery("")}>
                      Clear search
                    </Button>
                  ) : (
                    <Button variant="primary" size="sm" onClick={openAddModal}>
                      Insert first row
                    </Button>
                  )
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left">
                  <thead>
                    <tr className="border-b border-zinc-200/80 bg-zinc-50/80 dark:border-zinc-800 dark:bg-zinc-900/60">
                      {activeTable.columns.map((col) => (
                        <th
                          key={col.name}
                          className="px-4 py-2.5 text-[11px] font-semibold tracking-tight text-zinc-700 whitespace-nowrap dark:text-zinc-300"
                        >
                          <span className="inline-flex items-center gap-1.5 font-mono">
                            {col.primaryKey && (
                              <KeyRound
                                className="h-3 w-3 text-[#F97316]"
                                aria-label="Primary key"
                              />
                            )}
                            {col.name}
                            <span className="rounded bg-zinc-200/70 px-1 py-0 text-[9px] font-normal text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400">
                              {col.type}
                            </span>
                          </span>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100 text-xs dark:divide-zinc-800/70">
                    {filteredRows.map((row, idx) => {
                      const rowKey = String(row.id ?? idx);
                      return (
                        <tr
                          key={rowKey}
                          className="transition-colors hover:bg-zinc-50/90 dark:hover:bg-zinc-900/40"
                        >
                          {activeTable.columns.map((col) => {
                            const val = row[col.name];
                            const formatted = formatCellValue(val, col.type);
                            return (
                              <td
                                key={col.name}
                                className={cx(
                                  "max-w-[260px] truncate px-4 py-2.5 font-mono whitespace-nowrap",
                                  col.primaryKey
                                    ? "text-zinc-500 dark:text-zinc-400"
                                    : "text-zinc-900 dark:text-zinc-100",
                                  col.type === "number" && "tabular-nums"
                                )}
                                title={formatted}
                              >
                                {col.type === "boolean" && typeof val === "boolean" ? (
                                  <Badge
                                    variant={val ? "success" : "neutral"}
                                    size="sm"
                                  >
                                    {val ? "true" : "false"}
                                  </Badge>
                                ) : (
                                  formatted
                                )}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            {/* Quick Add Row Modal */}
            <Modal
              open={addModalOpen}
              onClose={() => setAddModalOpen(false)}
              title={`Add row to ${activeTable.name}`}
              description="Inserts directly into the persistent workspace store."
              size="md"
              footer={
                <>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setAddModalOpen(false)}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    loading={submitting}
                    onClick={handleSubmit}
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                  >
                    Insert row
                  </Button>
                </>
              }
            >
              <form onSubmit={handleSubmit} className="space-y-3.5">
                {formError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
                    {formError}
                  </div>
                )}
                {activeTable.columns.map((col) => (
                  <div key={col.name}>
                    <div className="mb-1 flex items-center justify-between">
                      <label
                        htmlFor={`db-col-${col.name}`}
                        className="flex items-center gap-1.5 font-mono text-xs font-medium text-zinc-800 dark:text-zinc-200"
                      >
                        {col.name}
                        {col.primaryKey && (
                          <span className="text-[10px] text-zinc-400">
                            (auto if blank)
                          </span>
                        )}
                      </label>
                      <span className="font-mono text-[10px] text-zinc-400">
                        {col.type}
                        {col.nullable ? " · nullable" : ""}
                      </span>
                    </div>

                    {col.type === "boolean" ? (
                      <select
                        id={`db-col-${col.name}`}
                        value={draft[col.name] ?? "false"}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            [col.name]: e.target.value,
                          }))
                        }
                        className="h-9 w-full rounded-lg border border-zinc-200 bg-white px-3 font-mono text-xs text-zinc-900 focus:border-zinc-950 focus:outline-none dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
                      >
                        <option value="false">false</option>
                        <option value="true">true</option>
                      </select>
                    ) : (
                      <Input
                        id={`db-col-${col.name}`}
                        type={
                          col.type === "number"
                            ? "number"
                            : col.type === "date"
                            ? "datetime-local"
                            : "text"
                        }
                        value={draft[col.name] ?? ""}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            [col.name]: e.target.value,
                          }))
                        }
                        placeholder={
                          col.primaryKey
                            ? "Auto-generated ID"
                            : `Enter ${col.name}`
                        }
                        className="font-mono text-xs"
                      />
                    )}
                  </div>
                ))}
              </form>
            </Modal>
          </>
        )}
      </Card>
    </div>
  );
}
